import {
  collection,
  deleteDoc,
  doc,
  getDocs,
  limit,
  orderBy,
  query,
  setDoc,
  updateDoc,
  writeBatch,
} from 'firebase/firestore';
import { db, buildFirestoreErrorInfo } from './firebase';
import {
  MAX_PRODUCT_SLOTS,
  OperationType,
  Order,
  OrderStatus,
  Product,
  ProductCategory,
  ProductInput,
  SyncStatus,
} from '../types';
import { STARTER_PRODUCTS } from '../data/starterProducts';
import { sanitizeOrderStatus, sanitizeProductStatus } from './format';

const PRODUCTS_COLLECTION = 'products';
const ORDERS_COLLECTION = 'orders';
const LOCAL_PRODUCTS_KEY = 'saif_atelier_products_v1';
const LOCAL_ORDERS_KEY = 'saif_atelier_orders_v1';

function readLocalProducts(): Product[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_PRODUCTS_KEY);
    if (!raw) return [...STARTER_PRODUCTS];
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      return parsed.slice(0, MAX_PRODUCT_SLOTS);
    }
    return [...STARTER_PRODUCTS];
  } catch {
    return [...STARTER_PRODUCTS];
  }
}

function saveLocalProducts(products: Product[]): void {
  try {
    window.localStorage.setItem(
      LOCAL_PRODUCTS_KEY,
      JSON.stringify(products.slice(0, MAX_PRODUCT_SLOTS)),
    );
  } catch {
    // ignore storage quota failures
  }
}

function readLocalOrders(): Order[] {
  try {
    const raw = window.localStorage.getItem(LOCAL_ORDERS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function saveLocalOrders(orders: Order[]): void {
  try {
    window.localStorage.setItem(LOCAL_ORDERS_KEY, JSON.stringify(orders.slice(0, 100)));
  } catch {
    // ignore storage quota failures
  }
}

function getErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null && 'code' in error) {
    return String((error as { code?: unknown }).code);
  }
  return undefined;
}

function getFriendlyError(error: unknown): string {
  const code = getErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);
  if (code === 'permission-denied') {
    return 'Firestore security rules blocked this request. Update rules in Firebase Console (saif-fc356) to enable live sync.';
  }
  if (code === 'unavailable' || message.toLowerCase().includes('offline')) {
    return 'Cloud Firestore is offline or not yet initialized in project saif-fc356.';
  }
  return message;
}

function mapProductDoc(id: string, data: Record<string, unknown>, fallbackSlot: number): Product {
  const stock = Math.max(0, Math.floor(Number(data.stock ?? 0)));
  const slotNum = Math.min(
    MAX_PRODUCT_SLOTS,
    Math.max(1, Math.floor(Number(data.slotNumber ?? fallbackSlot))),
  );
  const variants = Array.isArray(data.variants)
    ? data.variants.map((v) => String(v).trim()).filter(Boolean)
    : ['Standard'];

  return {
    id,
    slotNumber: slotNum,
    sku: String(data.sku ?? `SA-${String(slotNum).padStart(3, '0')}`).slice(0, 32),
    name: String(data.name ?? 'Untitled Product').slice(0, 120),
    category: (String(data.category ?? 'Living') as ProductCategory),
    price: Math.max(0, Math.round(Number(data.price ?? 0))),
    stock,
    status: sanitizeProductStatus(data.status, stock),
    shortDescription: String(data.shortDescription ?? '').slice(0, 260),
    details: String(data.details ?? '').slice(0, 1200),
    variants: variants.length > 0 ? variants.slice(0, 8) : ['Standard'],
    imageUrl: String(data.imageUrl ?? 'plate:notebook').slice(0, 1000),
    featured: Boolean(data.featured ?? false),
    createdAt: String(data.createdAt ?? new Date().toISOString()),
    updatedAt: String(data.updatedAt ?? new Date().toISOString()),
  };
}

export function getNextAvailableSlot(products: Product[]): number | null {
  const used = new Set(products.map((p) => p.slotNumber));
  for (let slot = 1; slot <= MAX_PRODUCT_SLOTS; slot += 1) {
    if (!used.has(slot)) return slot;
  }
  return null;
}

export interface LoadProductsResult {
  products: Product[];
  status: SyncStatus;
}

export async function loadProducts(): Promise<LoadProductsResult> {
  try {
    const q = query(
      collection(db, PRODUCTS_COLLECTION),
      orderBy('slotNumber', 'asc'),
      limit(MAX_PRODUCT_SLOTS),
    );
    const snapshot = await getDocs(q);

    const items: Product[] = snapshot.docs.map((docSnap, idx) =>
      mapProductDoc(docSnap.id, docSnap.data() as Record<string, unknown>, idx + 1),
    );

    items.sort((a, b) => a.slotNumber - b.slotNumber);
    saveLocalProducts(items);

    return {
      products: items,
      status: {
        mode: 'firebase',
        message: 'Live Cloud Firestore connected (saif-fc356).',
        lastCheckedAt: new Date().toISOString(),
      },
    };
  } catch (error) {
    const info = buildFirestoreErrorInfo(error, OperationType.LIST, PRODUCTS_COLLECTION);
    console.warn('Firestore loadProducts fallback:', JSON.stringify(info));
    return {
      products: readLocalProducts().sort((a, b) => a.slotNumber - b.slotNumber),
      status: {
        mode: 'local-preview',
        code: getErrorCode(error),
        message: getFriendlyError(error),
        lastCheckedAt: new Date().toISOString(),
      },
    };
  }
}

export interface SaveProductResult {
  product: Product;
  syncedToFirebase: boolean;
  errorMessage?: string;
}

export async function createProduct(
  input: ProductInput,
  currentProducts: Product[],
  preferFirebase: boolean,
): Promise<SaveProductResult> {
  if (currentProducts.length >= MAX_PRODUCT_SLOTS) {
    throw new Error(
      `Maximum capacity reached (${MAX_PRODUCT_SLOTS}/${MAX_PRODUCT_SLOTS} product slots used). Delete an existing product to add a new one.`,
    );
  }

  const slotNumber =
    input.slotNumber &&
    input.slotNumber >= 1 &&
    input.slotNumber <= MAX_PRODUCT_SLOTS &&
    !currentProducts.some((p) => p.slotNumber === input.slotNumber)
      ? input.slotNumber
      : getNextAvailableSlot(currentProducts);

  if (!slotNumber) {
    throw new Error(`All ${MAX_PRODUCT_SLOTS} product slots are currently occupied.`);
  }

  const now = new Date().toISOString();
  const id = `prod-${String(slotNumber).padStart(2, '0')}-${Date.now().toString(36)}`;
  const stock = Math.max(0, Math.floor(input.stock));
  const product: Product = {
    id,
    slotNumber,
    sku: (input.sku.trim() || `SA-${String(slotNumber).padStart(3, '0')}`).slice(0, 32),
    name: input.name.trim().slice(0, 120),
    category: input.category,
    price: Math.max(0, Math.round(input.price)),
    stock,
    status: sanitizeProductStatus(input.status, stock),
    shortDescription: input.shortDescription.trim().slice(0, 260),
    details: input.details.trim().slice(0, 1200),
    variants: input.variants.filter(Boolean).slice(0, 8),
    imageUrl: input.imageUrl.trim() || 'plate:notebook',
    featured: Boolean(input.featured),
    createdAt: now,
    updatedAt: now,
  };

  if (product.variants.length === 0) product.variants = ['Standard'];

  if (preferFirebase) {
    try {
      await setDoc(doc(db, PRODUCTS_COLLECTION, id), product);
      const next = [...currentProducts, product].sort((a, b) => a.slotNumber - b.slotNumber);
      saveLocalProducts(next);
      return { product, syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(error, OperationType.CREATE, `${PRODUCTS_COLLECTION}/${id}`);
      console.error('Firestore createProduct error:', JSON.stringify(info));
      const next = [...currentProducts, product].sort((a, b) => a.slotNumber - b.slotNumber);
      saveLocalProducts(next);
      return {
        product,
        syncedToFirebase: false,
        errorMessage: getFriendlyError(error),
      };
    }
  }

  const next = [...currentProducts, product].sort((a, b) => a.slotNumber - b.slotNumber);
  saveLocalProducts(next);
  return { product, syncedToFirebase: false };
}

export async function updateProduct(
  existing: Product,
  input: ProductInput,
  currentProducts: Product[],
  preferFirebase: boolean,
): Promise<SaveProductResult> {
  const stock = Math.max(0, Math.floor(input.stock));
  const updated: Product = {
    ...existing,
    sku: (input.sku.trim() || existing.sku).slice(0, 32),
    name: input.name.trim().slice(0, 120),
    category: input.category,
    price: Math.max(0, Math.round(input.price)),
    stock,
    status: sanitizeProductStatus(input.status, stock),
    shortDescription: input.shortDescription.trim().slice(0, 260),
    details: input.details.trim().slice(0, 1200),
    variants: input.variants.filter(Boolean).slice(0, 8),
    imageUrl: input.imageUrl.trim() || existing.imageUrl,
    featured: Boolean(input.featured),
    updatedAt: new Date().toISOString(),
  };

  if (updated.variants.length === 0) updated.variants = ['Standard'];

  const next = currentProducts
    .map((p) => (p.id === existing.id ? updated : p))
    .sort((a, b) => a.slotNumber - b.slotNumber);

  if (preferFirebase) {
    try {
      await setDoc(doc(db, PRODUCTS_COLLECTION, existing.id), updated);
      saveLocalProducts(next);
      return { product: updated, syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(
        error,
        OperationType.UPDATE,
        `${PRODUCTS_COLLECTION}/${existing.id}`,
      );
      console.error('Firestore updateProduct error:', JSON.stringify(info));
      saveLocalProducts(next);
      return {
        product: updated,
        syncedToFirebase: false,
        errorMessage: getFriendlyError(error),
      };
    }
  }

  saveLocalProducts(next);
  return { product: updated, syncedToFirebase: false };
}

export async function removeProduct(
  productId: string,
  currentProducts: Product[],
  preferFirebase: boolean,
): Promise<{ syncedToFirebase: boolean; errorMessage?: string }> {
  const next = currentProducts.filter((p) => p.id !== productId);

  if (preferFirebase) {
    try {
      await deleteDoc(doc(db, PRODUCTS_COLLECTION, productId));
      saveLocalProducts(next);
      return { syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(
        error,
        OperationType.DELETE,
        `${PRODUCTS_COLLECTION}/${productId}`,
      );
      console.error('Firestore removeProduct error:', JSON.stringify(info));
      saveLocalProducts(next);
      return {
        syncedToFirebase: false,
        errorMessage: getFriendlyError(error),
      };
    }
  }

  saveLocalProducts(next);
  return { syncedToFirebase: false };
}

export async function seedStarterCatalog(
  preferFirebase: boolean,
): Promise<{ products: Product[]; syncedToFirebase: boolean; errorMessage?: string }> {
  const now = new Date().toISOString();
  const seeded = STARTER_PRODUCTS.map((p) => ({
    ...p,
    createdAt: now,
    updatedAt: now,
  }));

  if (preferFirebase) {
    try {
      const batch = writeBatch(db);
      seeded.forEach((product) => {
        batch.set(doc(db, PRODUCTS_COLLECTION, product.id), product);
      });
      await batch.commit();
      saveLocalProducts(seeded);
      return { products: seeded, syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(error, OperationType.WRITE, PRODUCTS_COLLECTION);
      console.error('Firestore seedStarterCatalog error:', JSON.stringify(info));
      saveLocalProducts(seeded);
      return {
        products: seeded,
        syncedToFirebase: false,
        errorMessage: getFriendlyError(error),
      };
    }
  }

  saveLocalProducts(seeded);
  return { products: seeded, syncedToFirebase: false };
}

export async function loadOrders(
  preferFirebase: boolean,
): Promise<{ orders: Order[]; syncedToFirebase: boolean; errorMessage?: string }> {
  if (!preferFirebase) {
    return { orders: readLocalOrders(), syncedToFirebase: false };
  }

  try {
    const q = query(
      collection(db, ORDERS_COLLECTION),
      orderBy('createdAt', 'desc'),
      limit(100),
    );
    const snapshot = await getDocs(q);
    const orders: Order[] = snapshot.docs.map((docSnap) => {
      const d = docSnap.data() as Record<string, unknown>;
      return {
        id: docSnap.id,
        orderNumber: String(d.orderNumber ?? docSnap.id.slice(0, 7)),
        customer: d.customer as Order['customer'],
        items: Array.isArray(d.items) ? (d.items as Order['items']) : [],
        subtotal: Number(d.subtotal ?? 0),
        shippingFee: Number(d.shippingFee ?? 0),
        total: Number(d.total ?? 0),
        paymentMethod: d.paymentMethod === 'bKash' ? 'bKash' : 'Cash on Delivery',
        paymentRef: d.paymentRef ? String(d.paymentRef) : undefined,
        status: sanitizeOrderStatus(d.status),
        createdAt: String(d.createdAt ?? new Date().toISOString()),
        source: 'firebase',
      };
    });
    saveLocalOrders(orders);
    return { orders, syncedToFirebase: true };
  } catch (error) {
    const info = buildFirestoreErrorInfo(error, OperationType.LIST, ORDERS_COLLECTION);
    console.warn('Firestore loadOrders fallback:', JSON.stringify(info));
    return {
      orders: readLocalOrders(),
      syncedToFirebase: false,
      errorMessage: getFriendlyError(error),
    };
  }
}

export async function placeOrder(
  orderData: Omit<Order, 'id' | 'source'>,
  preferFirebase: boolean,
): Promise<{ order: Order; syncedToFirebase: boolean; errorMessage?: string }> {
  const id = `ord-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const order: Order = {
    ...orderData,
    id,
    source: preferFirebase ? 'firebase' : 'local',
  };

  if (preferFirebase) {
    try {
      await setDoc(doc(db, ORDERS_COLLECTION, id), {
        orderNumber: order.orderNumber,
        customer: order.customer,
        items: order.items,
        subtotal: order.subtotal,
        shippingFee: order.shippingFee,
        total: order.total,
        paymentMethod: order.paymentMethod,
        paymentRef: order.paymentRef ?? '',
        status: order.status,
        createdAt: order.createdAt,
      });
      const existing = readLocalOrders();
      saveLocalOrders([order, ...existing]);
      return { order, syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(error, OperationType.CREATE, `${ORDERS_COLLECTION}/${id}`);
      console.error('Firestore placeOrder error:', JSON.stringify(info));
      const localOrder: Order = { ...order, source: 'local' };
      const existing = readLocalOrders();
      saveLocalOrders([localOrder, ...existing]);
      return {
        order: localOrder,
        syncedToFirebase: false,
        errorMessage: getFriendlyError(error),
      };
    }
  }

  const localOrder: Order = { ...order, source: 'local' };
  const existing = readLocalOrders();
  saveLocalOrders([localOrder, ...existing]);
  return { order: localOrder, syncedToFirebase: false };
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  currentOrders: Order[],
  preferFirebase: boolean,
): Promise<{ syncedToFirebase: boolean; errorMessage?: string }> {
  const next = currentOrders.map((o) => (o.id === orderId ? { ...o, status } : o));

  if (preferFirebase) {
    try {
      await updateDoc(doc(db, ORDERS_COLLECTION, orderId), { status });
      saveLocalOrders(next);
      return { syncedToFirebase: true };
    } catch (error) {
      const info = buildFirestoreErrorInfo(
        error,
        OperationType.UPDATE,
        `${ORDERS_COLLECTION}/${orderId}`,
      );
      console.error('Firestore updateOrderStatus error:', JSON.stringify(info));
      saveLocalOrders(next);
      return { syncedToFirebase: false, errorMessage: getFriendlyError(error) };
    }
  }

  saveLocalOrders(next);
  return { syncedToFirebase: false };
}
