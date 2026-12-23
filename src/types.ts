export const MAX_PRODUCT_SLOTS = 10;
export const FREE_SHIPPING_THRESHOLD = 2500;
export const STANDARD_SHIPPING_FEE = 120;

export type ProductCategory = 'Bags' | 'Timepieces' | 'Audio' | 'Living' | 'Apparel' | 'Desk';

export const PRODUCT_CATEGORIES: ProductCategory[] = [
  'Bags',
  'Timepieces',
  'Audio',
  'Living',
  'Apparel',
  'Desk',
];

export type ProductStatus = 'In Stock' | 'Limited' | 'Out of Stock';

export type OrderStatus = 'Pending' | 'Confirmed' | 'Shipped' | 'Delivered' | 'Cancelled';

export type PaymentMethod = 'Cash on Delivery' | 'bKash';

export interface Product {
  id: string;
  slotNumber: number; // 1 to 10
  sku: string;
  name: string;
  category: ProductCategory;
  price: number; // in BDT
  stock: number;
  status: ProductStatus;
  shortDescription: string;
  details: string;
  variants: string[];
  imageUrl: string; // URL, bundled data ref via asset:<key>, or plate:<key>
  featured?: boolean;
  createdAt: string;
  updatedAt: string;
}

export type ProductInput = Omit<Product, 'id' | 'createdAt' | 'updatedAt' | 'slotNumber'> & {
  slotNumber?: number;
};

export interface CartItem {
  productId: string;
  name: string;
  sku: string;
  category: ProductCategory;
  price: number;
  imageUrl: string;
  variant: string;
  quantity: number;
}

export interface OrderCustomer {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  note?: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  customer: OrderCustomer;
  items: CartItem[];
  subtotal: number;
  shippingFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentRef?: string;
  status: OrderStatus;
  createdAt: string;
  source?: 'firebase' | 'local';
}

export type BackendMode = 'connecting' | 'firebase' | 'local-preview';

export interface SyncStatus {
  mode: BackendMode;
  message: string;
  code?: string;
  lastCheckedAt?: string;
}

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}
