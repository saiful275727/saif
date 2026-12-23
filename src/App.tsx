import React, { useCallback, useEffect, useState } from 'react';
import { User, onAuthStateChanged } from 'firebase/auth';
import { auth } from './lib/firebase';
import {
  createProduct,
  loadOrders,
  loadProducts,
  placeOrder,
  removeProduct,
  seedStarterCatalog,
  updateOrderStatus,
  updateProduct,
} from './lib/storeService';
import {
  CartItem,
  Order,
  OrderStatus,
  Product,
  ProductInput,
  SyncStatus,
} from './types';
import { ActiveRoute, Header } from './components/Header';
import { Storefront } from './components/Storefront';
import { ProductDetailModal } from './components/ProductDetailModal';
import { CartDrawer } from './components/CartDrawer';
import { AdminPanel } from './components/AdminPanel';
import { ErrorBoundary } from './components/ErrorBoundary';

const CART_STORAGE_KEY = 'saif_atelier_cart_v1';

function readRouteFromHash(): ActiveRoute {
  if (typeof window === 'undefined') return 'store';
  return window.location.hash.startsWith('#/admin') ? 'admin' : 'store';
}

function readInitialCart(): CartItem[] {
  try {
    const raw = window.localStorage.getItem(CART_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export default function App() {
  const [route, setRoute] = useState<ActiveRoute>(readRouteFromHash);
  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    mode: 'connecting',
    message: 'Connecting to Cloud Firestore...',
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);
  const [cart, setCart] = useState<CartItem[]>(readInitialCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  // Hash-based routing for zero-404 GitHub Pages hosting
  useEffect(() => {
    const handleHashChange = () => {
      setRoute(readRouteFromHash());
    };
    window.addEventListener('hashchange', handleHashChange);
    return () => window.removeEventListener('hashchange', handleHashChange);
  }, []);

  // Auth listener
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (nextUser) => {
      setUser(nextUser);
      setAuthReady(true);
    });
    return unsubscribe;
  }, []);

  // Persist cart locally
  useEffect(() => {
    try {
      window.localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
    } catch {
      // ignore quota failures
    }
  }, [cart]);

  const refreshData = useCallback(async () => {
    setLoading(true);
    const catalogResult = await loadProducts();
    setProducts(catalogResult.products);
    setSyncStatus(catalogResult.status);

    const preferFirebase = catalogResult.status.mode === 'firebase';
    const orderResult = await loadOrders(preferFirebase);
    setOrders(orderResult.orders);
    setLoading(false);
  }, []);

  useEffect(() => {
    refreshData();
  }, [refreshData]);

  // Re-fetch orders once user signs in to admin
  useEffect(() => {
    if (!authReady || !user) return;
    if (syncStatus.mode === 'firebase') {
      loadOrders(true).then((res) => setOrders(res.orders));
    }
  }, [authReady, user, syncStatus.mode]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    window.setTimeout(() => {
      setToast((current) => (current === message ? null : current));
    }, 2400);
  }, []);

  const navigate = useCallback((nextRoute: ActiveRoute, sectionId?: string) => {
    setRoute(nextRoute);
    window.location.hash = nextRoute === 'admin' ? '#/admin' : '#/';
    if (nextRoute === 'store' && sectionId) {
      window.setTimeout(() => {
        const el = document.getElementById(sectionId);
        el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
    } else {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const handleAddToCart = useCallback(
    (product: Product, variant: string, quantity: number) => {
      setCart((prev) => {
        const idx = prev.findIndex(
          (item) => item.productId === product.id && item.variant === variant,
        );
        if (idx >= 0) {
          const next = [...prev];
          next[idx] = {
            ...next[idx],
            quantity: Math.min(Math.max(1, product.stock), next[idx].quantity + quantity),
          };
          return next;
        }
        return [
          ...prev,
          {
            productId: product.id,
            name: product.name,
            sku: product.sku,
            category: product.category,
            price: product.price,
            imageUrl: product.imageUrl,
            variant,
            quantity,
          },
        ];
      });
      showToast(`Added ${product.name} to bag`);
    },
    [showToast],
  );

  const handleQuickAdd = useCallback(
    (product: Product) => {
      const variant = product.variants[0] ?? 'Standard';
      handleAddToCart(product, variant, 1);
    },
    [handleAddToCart],
  );

  const handleUpdateQty = useCallback((productId: string, variant: string, delta: number) => {
    setCart((prev) =>
      prev
        .map((item) =>
          item.productId === productId && item.variant === variant
            ? { ...item, quantity: item.quantity + delta }
            : item,
        )
        .filter((item) => item.quantity > 0),
    );
  }, []);

  const handleRemoveItem = useCallback((productId: string, variant: string) => {
    setCart((prev) =>
      prev.filter((item) => !(item.productId === productId && item.variant === variant)),
    );
  }, []);

  const handlePlaceOrder = useCallback(
    async (orderData: Omit<Order, 'id' | 'source'>) => {
      const preferFirebase = syncStatus.mode === 'firebase';
      const result = await placeOrder(orderData, preferFirebase);
      setOrders((prev) => [result.order, ...prev]);
      setCart([]);
      return result;
    },
    [syncStatus.mode],
  );

  const handleCreateProduct = useCallback(
    async (input: ProductInput) => {
      const preferFirebase = syncStatus.mode === 'firebase' && Boolean(user);
      const result = await createProduct(input, products, preferFirebase);
      setProducts((prev) =>
        [...prev, result.product].sort((a, b) => a.slotNumber - b.slotNumber),
      );
      return result;
    },
    [products, syncStatus.mode, user],
  );

  const handleUpdateProduct = useCallback(
    async (existing: Product, input: ProductInput) => {
      const preferFirebase = syncStatus.mode === 'firebase' && Boolean(user);
      const result = await updateProduct(existing, input, products, preferFirebase);
      setProducts((prev) =>
        prev
          .map((p) => (p.id === existing.id ? result.product : p))
          .sort((a, b) => a.slotNumber - b.slotNumber),
      );
      return result;
    },
    [products, syncStatus.mode, user],
  );

  const handleDeleteProduct = useCallback(
    async (productId: string) => {
      const preferFirebase = syncStatus.mode === 'firebase' && Boolean(user);
      const result = await removeProduct(productId, products, preferFirebase);
      setProducts((prev) => prev.filter((p) => p.id !== productId));
      return result;
    },
    [products, syncStatus.mode, user],
  );

  const handleSeedCatalog = useCallback(async () => {
    const preferFirebase = syncStatus.mode === 'firebase' && Boolean(user);
    const result = await seedStarterCatalog(preferFirebase);
    setProducts(result.products);
    return result;
  }, [syncStatus.mode, user]);

  const handleUpdateOrderStatus = useCallback(
    async (orderId: string, status: OrderStatus) => {
      const preferFirebase = syncStatus.mode === 'firebase' && Boolean(user);
      const result = await updateOrderStatus(orderId, status, orders, preferFirebase);
      setOrders((prev) => prev.map((o) => (o.id === orderId ? { ...o, status } : o)));
      return result;
    },
    [orders, syncStatus.mode, user],
  );

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <ErrorBoundary>
      <div className="min-h-screen bg-[#F6F6F3] text-[#141414]">
        <Header
          route={route}
          cartCount={cartCount}
          onNavigate={navigate}
          onOpenCart={() => setCartOpen(true)}
        />

        {route === 'store' ? (
          <Storefront
            products={products}
            loading={loading}
            syncStatus={syncStatus}
            onSelectProduct={setSelectedProduct}
            onQuickAdd={handleQuickAdd}
            onOpenAdmin={() => navigate('admin')}
          />
        ) : (
          <AdminPanel
            user={user}
            authReady={authReady}
            products={products}
            orders={orders}
            syncStatus={syncStatus}
            onBackToStore={() => navigate('store')}
            onRefreshData={refreshData}
            onCreateProduct={handleCreateProduct}
            onUpdateProduct={handleUpdateProduct}
            onDeleteProduct={handleDeleteProduct}
            onSeedCatalog={handleSeedCatalog}
            onUpdateOrderStatus={handleUpdateOrderStatus}
          />
        )}

        <ProductDetailModal
          product={selectedProduct}
          onClose={() => setSelectedProduct(null)}
          onAddToCart={handleAddToCart}
        />

        <CartDrawer
          open={cartOpen}
          items={cart}
          onClose={() => setCartOpen(false)}
          onUpdateQty={handleUpdateQty}
          onRemoveItem={handleRemoveItem}
          onPlaceOrder={handlePlaceOrder}
        />

        {toast && (
          <div
            role="status"
            aria-live="polite"
            className="fixed bottom-6 left-1/2 z-50 -translate-x-1/2 bg-[#141414] px-5 py-3 text-xs font-medium text-white shadow-lg"
          >
            {toast}
          </div>
        )}
      </div>
    </ErrorBoundary>
  );
}
