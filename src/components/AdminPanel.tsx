import React, { useEffect, useMemo, useState } from 'react';
import {
  User,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  ArrowLeft,
  Check,
  Copy,
  Database,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import {
  MAX_PRODUCT_SLOTS,
  Order,
  OrderStatus,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  ProductInput,
  ProductStatus,
  SyncStatus,
} from '../types';
import { auth, firebaseConfig, googleProvider, testConnection } from '../lib/firebase';
import { PRESET_VISUAL_OPTIONS } from '../data/assets';
import { formatCurrency, formatDate, formatSlot, isValidImageUrl } from '../lib/format';
import { getNextAvailableSlot } from '../lib/storeService';
import { ProductVisual } from './ProductVisual';

const FIRESTORE_RULES_SNIPPET = `rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    function isSignedIn() {
      return request.auth != null;
    }

    function isValidProduct(data) {
      return data.name is string
        && data.name.size() > 0 && data.name.size() <= 120
        && data.price is number && data.price >= 0
        && data.stock is number && data.stock >= 0
        && data.slotNumber is number && data.slotNumber >= 1 && data.slotNumber <= 10;
    }

    // Storefront connection health check
    match /test/{docId} {
      allow read: if true;
    }

    // 10-product curated catalog: public read, authenticated admin write
    match /products/{productId} {
      allow read: if true;
      allow create, update: if isSignedIn() && isValidProduct(request.resource.data);
      allow delete: if isSignedIn();
    }

    // Customer orders: anyone can create an order, authenticated admin reads/updates
    match /orders/{orderId} {
      allow create: if request.resource.data.items is list
                    && request.resource.data.items.size() > 0
                    && request.resource.data.total is number;
      allow read, update, delete: if isSignedIn();
    }
  }
}`;

interface AdminPanelProps {
  user: User | null;
  authReady: boolean;
  products: Product[];
  orders: Order[];
  syncStatus: SyncStatus;
  onBackToStore: () => void;
  onRefreshData: () => Promise<void>;
  onCreateProduct: (input: ProductInput) => Promise<{
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
  onUpdateProduct: (existing: Product, input: ProductInput) => Promise<{
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
  onDeleteProduct: (productId: string) => Promise<{
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
  onSeedCatalog: () => Promise<{
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
  onUpdateOrderStatus: (orderId: string, status: OrderStatus) => Promise<{
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
}

type AdminTab = 'products' | 'orders' | 'setup';

const EMPTY_FORM: {
  name: string;
  sku: string;
  category: ProductCategory;
  price: string;
  stock: string;
  status: ProductStatus;
  shortDescription: string;
  details: string;
  variantsText: string;
  imageUrl: string;
  featured: boolean;
} = {
  name: '',
  sku: '',
  category: 'Living',
  price: '',
  stock: '10',
  status: 'In Stock',
  shortDescription: '',
  details: '',
  variantsText: 'Standard',
  imageUrl: 'asset:tote',
  featured: false,
};

export const AdminPanel: React.FC<AdminPanelProps> = ({
  user,
  authReady,
  products,
  orders,
  syncStatus,
  onBackToStore,
  onRefreshData,
  onCreateProduct,
  onUpdateProduct,
  onDeleteProduct,
  onSeedCatalog,
  onUpdateOrderStatus,
}) => {
  const [localAccess, setLocalAccess] = useState(false);
  const [activeTab, setActiveTab] = useState<AdminTab>('products');
  const [feedback, setFeedback] = useState<{ kind: 'success' | 'warning' | 'error'; text: string } | null>(null);
  const [busy, setBusy] = useState(false);

  // Auth form state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [authBusy, setAuthBusy] = useState(false);

  // Product editor state
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [formError, setFormError] = useState('');
  const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

  // Orders filter
  const [orderFilter, setOrderFilter] = useState<'All' | OrderStatus>('All');

  // Setup diagnostic state
  const [diagResult, setDiagResult] = useState<{ ok: boolean; message: string; code?: string } | null>(null);
  const [copiedRules, setCopiedRules] = useState(false);

  const isAuthorized = Boolean(user) || localAccess;
  const slotsRemaining = Math.max(0, MAX_PRODUCT_SLOTS - products.length);
  const nextSlot = getNextAvailableSlot(products);

  const lowStockCount = useMemo(
    () => products.filter((p) => p.stock <= 5 || p.status === 'Out of Stock').length,
    [products],
  );
  const grossOrderValue = useMemo(
    () =>
      orders
        .filter((o) => o.status !== 'Cancelled')
        .reduce((sum, o) => sum + o.total, 0),
    [orders],
  );

  const filteredOrders = useMemo(
    () => (orderFilter === 'All' ? orders : orders.filter((o) => o.status === orderFilter)),
    [orders, orderFilter],
  );

  useEffect(() => {
    if (!feedback) return;
    const t = window.setTimeout(() => setFeedback(null), 5000);
    return () => window.clearTimeout(t);
  }, [feedback]);

  const handleGoogleLogin = async () => {
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Google Sign-In is not enabled yet in Firebase Console (saif-fc356 -> Authentication -> Sign-in method). You can enable it there or use Local Workspace mode below.',
        );
      } else if (code === 'auth/unauthorized-domain') {
        setAuthError(
          'This domain is not yet allowlisted in Firebase Authentication -> Settings -> Authorized domains. Add it in Firebase Console or continue in Local Workspace mode.',
        );
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthBusy(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
    } catch (err) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code?: unknown }).code)
          : '';
      if (code === 'auth/operation-not-allowed') {
        setAuthError(
          'Email/Password sign-in is not enabled yet in Firebase Console (saif-fc356). Enable it under Authentication -> Sign-in method, or use Local Workspace mode below.',
        );
      } else if (code === 'auth/invalid-credential' || code === 'auth/user-not-found') {
        setAuthError('Invalid email or password. Create an admin user in Firebase Console -> Authentication -> Users.');
      } else {
        setAuthError(err instanceof Error ? err.message : 'Sign-in failed.');
      }
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    if (user) {
      await signOut(auth);
    }
    setLocalAccess(false);
  };

  const openCreateEditor = () => {
    if (products.length >= MAX_PRODUCT_SLOTS) {
      setFeedback({
        kind: 'warning',
        text: `All ${MAX_PRODUCT_SLOTS} product slots are used. Edit or delete an existing product to add a new one.`,
      });
      return;
    }
    const suggestedSku = `SA-${String(nextSlot ?? products.length + 1).padStart(3, '0')}`;
    setEditingProduct(null);
    setForm({ ...EMPTY_FORM, sku: suggestedSku });
    setFormError('');
    setEditorOpen(true);
  };

  const openEditEditor = (product: Product) => {
    setEditingProduct(product);
    setForm({
      name: product.name,
      sku: product.sku,
      category: product.category,
      price: String(product.price),
      stock: String(product.stock),
      status: product.status,
      shortDescription: product.shortDescription,
      details: product.details,
      variantsText: product.variants.join(', '),
      imageUrl: product.imageUrl,
      featured: Boolean(product.featured),
    });
    setFormError('');
    setEditorOpen(true);
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');

    const parsedPrice = Number(form.price);
    const parsedStock = Number(form.stock);

    if (!form.name.trim()) {
      setFormError('Product name is required.');
      return;
    }
    if (!Number.isFinite(parsedPrice) || parsedPrice < 0) {
      setFormError('Enter a valid non-negative price in BDT.');
      return;
    }
    if (!Number.isFinite(parsedStock) || parsedStock < 0) {
      setFormError('Enter a valid non-negative stock quantity.');
      return;
    }
    if (!isValidImageUrl(form.imageUrl)) {
      setFormError('Choose a preset studio visual or enter a valid http/https image URL.');
      return;
    }

    const input: ProductInput = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      category: form.category,
      price: Math.round(parsedPrice),
      stock: Math.floor(parsedStock),
      status: form.status,
      shortDescription: form.shortDescription.trim(),
      details: form.details.trim(),
      variants: form.variantsText
        .split(',')
        .map((v) => v.trim())
        .filter(Boolean),
      imageUrl: form.imageUrl.trim(),
      featured: form.featured,
    };

    setBusy(true);
    try {
      const result = editingProduct
        ? await onUpdateProduct(editingProduct, input)
        : await onCreateProduct(input);

      setEditorOpen(false);
      setEditingProduct(null);
      if (result.syncedToFirebase) {
        setFeedback({
          kind: 'success',
          text: editingProduct
            ? 'Product updated in Cloud Firestore.'
            : 'Product added to Cloud Firestore.',
        });
      } else {
        setFeedback({
          kind: 'warning',
          text:
            result.errorMessage ||
            'Saved in Local Preview. Configure Firestore rules to sync live.',
        });
      }
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save product.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDelete = async (productId: string) => {
    setBusy(true);
    try {
      const result = await onDeleteProduct(productId);
      setPendingDeleteId(null);
      if (result.syncedToFirebase) {
        setFeedback({ kind: 'success', text: 'Product removed from Cloud Firestore.' });
      } else {
        setFeedback({
          kind: 'warning',
          text: result.errorMessage || 'Product removed locally.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleSeed = async () => {
    setBusy(true);
    try {
      const result = await onSeedCatalog();
      if (result.syncedToFirebase) {
        setFeedback({
          kind: 'success',
          text: 'All 10 curated starter products have been saved to Cloud Firestore.',
        });
      } else {
        setFeedback({
          kind: 'warning',
          text:
            result.errorMessage ||
            'Loaded 10 starter products into Local Preview. Deploy firestore.rules to save to Firebase.',
        });
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRunDiagnostics = async () => {
    setBusy(true);
    try {
      const res = await testConnection();
      setDiagResult(res);
    } finally {
      setBusy(false);
    }
  };

  const handleCopyRules = async () => {
    try {
      await navigator.clipboard.writeText(FIRESTORE_RULES_SNIPPET);
      setCopiedRules(true);
      window.setTimeout(() => setCopiedRules(false), 2000);
    } catch {
      setFeedback({ kind: 'error', text: 'Could not copy automatically. Select and copy the text manually.' });
    }
  };

  // Sign-In Gate
  if (!authReady) {
    return (
      <div className="flex min-h-[70vh] items-center justify-center px-5 py-16">
        <p className="text-sm text-[#5C5C58]">Checking authentication status...</p>
      </div>
    );
  }

  if (!isAuthorized) {
    return (
      <main className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 lg:py-16">
        <button
          type="button"
          onClick={onBackToStore}
          className="inline-flex items-center gap-2 text-xs font-medium text-[#5C5C58] hover:text-[#141414] cursor-pointer"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Back to Storefront</span>
        </button>

        <div className="mx-auto mt-8 max-w-md border border-[#E2E2DC] bg-white p-7 sm:p-9">
          <p className="text-xs font-medium text-[#6A6A64]">
            Saif Atelier · Project <span className="font-mono">{firebaseConfig.projectId}</span>
          </p>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#141414]">
            Admin Sign In
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#5C5C58]">
            Manage up to 10 storefront products, review customer orders, and sync directly with
            Firebase Firestore.
          </p>

          {authError && (
            <div className="mt-5 border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs leading-relaxed text-[#9B2C2C]">
              {authError}
            </div>
          )}

          <button
            type="button"
            disabled={authBusy}
            onClick={handleGoogleLogin}
            className="mt-6 flex h-11 w-full items-center justify-center gap-2.5 bg-[#14453D] px-4 text-sm font-medium text-white transition-colors hover:bg-[#0F352F] disabled:opacity-60 cursor-pointer"
          >
            <span>Continue with Google</span>
          </button>

          <div className="my-5 flex items-center gap-3 text-xs text-[#8A8A83]">
            <div className="h-px flex-1 bg-[#E5E5DF]" />
            <span>or email sign in</span>
            <div className="h-px flex-1 bg-[#E5E5DF]" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-3.5">
            <div>
              <label htmlFor="admin-email" className="block text-xs font-medium text-[#3A3A36]">
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
              />
            </div>
            <div>
              <label htmlFor="admin-pass" className="block text-xs font-medium text-[#3A3A36]">
                Password
              </label>
              <input
                id="admin-pass"
                type="password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={authBusy}
              className="h-10 w-full border border-[#141414] bg-white text-sm font-medium text-[#141414] transition-colors hover:bg-[#141414] hover:text-white disabled:opacity-60 cursor-pointer"
            >
              {authBusy ? 'Signing In...' : 'Sign In with Email'}
            </button>
          </form>

          <div className="mt-6 border-t border-[#ECECE6] pt-5">
            <p className="text-xs leading-relaxed text-[#6A6A64]">
              Testing before enabling Firebase Auth? You can open the local workspace to preview
              the 10-product manager and copy your Firestore rules.
            </p>
            <button
              type="button"
              onClick={() => setLocalAccess(true)}
              className="mt-3 text-xs font-medium text-[#14453D] underline underline-offset-4 hover:text-[#0F352F] cursor-pointer"
            >
              Open Local Preview Workspace
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="mx-auto max-w-[1280px] px-5 py-8 sm:px-8 lg:py-12">
      {/* Top Admin Header */}
      <div className="flex flex-col gap-4 border-b border-[#E2E2DC] pb-6 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <button
            type="button"
            onClick={onBackToStore}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5C58] hover:text-[#141414] cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
            <span>View Storefront</span>
          </button>
          <h1 className="mt-2 font-display text-3xl font-medium text-[#141414]">
            Admin Panel
          </h1>
          <p className="mt-1 text-xs text-[#5C5C58]">
            {user ? `Signed in as ${user.email}` : 'Local Preview Workspace'}
            <span className="mx-1.5" aria-hidden="true">·</span>
            <span>
              {syncStatus.mode === 'firebase'
                ? 'Live Cloud Firestore'
                : 'Local preview storage (Firestore rules pending)'}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              onRefreshData();
              setFeedback({ kind: 'success', text: 'Synced latest catalog and orders.' });
            }}
            className="inline-flex h-9 items-center gap-1.5 border border-[#D5D5CE] bg-white px-3.5 text-xs font-medium text-[#2A2A26] whitespace-nowrap shrink-0 hover:border-[#141414] cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex h-9 items-center gap-1.5 border border-[#D5D5CE] bg-white px-3.5 text-xs font-medium text-[#2A2A26] whitespace-nowrap shrink-0 hover:border-[#9B2C2C] hover:text-[#9B2C2C] cursor-pointer"
          >
            <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{user ? 'Sign Out' : 'Exit Workspace'}</span>
          </button>
        </div>
      </div>

      {/* Sync / Action Notice */}
      {feedback && (
        <div
          className={`mt-5 flex items-center justify-between gap-4 border px-4 py-3 text-xs ${
            feedback.kind === 'success'
              ? 'border-[#BDD8CF] bg-[#F1F7F4] text-[#14453D]'
              : feedback.kind === 'warning'
                ? 'border-[#E6DFC8] bg-[#FAF8F0] text-[#6B5A2E]'
                : 'border-[#E5B8B8] bg-[#FDF2F2] text-[#9B2C2C]'
          }`}
        >
          <span>{feedback.text}</span>
          <button type="button" onClick={() => setFeedback(null)} aria-label="Dismiss notice">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {syncStatus.mode === 'local-preview' && activeTab !== 'setup' && (
        <div className="mt-5 flex flex-col items-start justify-between gap-3 border border-[#E6DFC8] bg-[#FAF8F0] px-4 py-3 text-xs text-[#6B5A2E] sm:flex-row sm:items-center">
          <span>
            Cloud Firestore ({firebaseConfig.projectId}) is not allowing writes yet:{' '}
            {syncStatus.message}
          </span>
          <button
            type="button"
            onClick={() => setActiveTab('setup')}
            className="font-medium underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Setup Guide
          </button>
        </div>
      )}

      {/* 4-column Summary Metrics */}
      <div className="mt-6 grid grid-cols-2 gap-4 md:grid-cols-4">
        <div className="border border-[#E2E2DC] bg-white p-5">
          <p className="text-xs text-[#6A6A64]">Product Slots</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#141414] tabular-nums">
            {products.length} / {MAX_PRODUCT_SLOTS}
          </p>
          <div className="mt-3 h-1.5 w-full bg-[#ECECE6]">
            <div
              className="h-full bg-[#14453D] transition-all duration-300"
              style={{ width: `${Math.min(100, (products.length / MAX_PRODUCT_SLOTS) * 100)}%` }}
            />
          </div>
        </div>
        <div className="border border-[#E2E2DC] bg-white p-5">
          <p className="text-xs text-[#6A6A64]">Open Slots</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#141414] tabular-nums">
            {slotsRemaining}
          </p>
          <p className="mt-2 text-xs text-[#6A6A64]">
            {slotsRemaining === 0 ? 'Catalog at capacity' : 'Ready for new items'}
          </p>
        </div>
        <div className="border border-[#E2E2DC] bg-white p-5">
          <p className="text-xs text-[#6A6A64]">Low / Out of Stock</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#141414] tabular-nums">
            {lowStockCount}
          </p>
          <p className="mt-2 text-xs text-[#6A6A64]">Items with ≤ 5 units</p>
        </div>
        <div className="border border-[#E2E2DC] bg-white p-5">
          <p className="text-xs text-[#6A6A64]">Order Volume</p>
          <p className="mt-2 font-mono text-2xl font-medium text-[#141414] tabular-nums">
            {formatCurrency(grossOrderValue)}
          </p>
          <p className="mt-2 text-xs text-[#6A6A64] tabular-nums">
            {orders.length} total orders
          </p>
        </div>
      </div>

      {/* Tab Navigation */}
      <div className="mt-8 flex flex-wrap items-center gap-1 border-b border-[#E2E2DC]">
        <button
          type="button"
          onClick={() => setActiveTab('products')}
          className={`border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'products'
              ? 'border-[#14453D] text-[#14453D]'
              : 'border-transparent text-[#5C5C58] hover:text-[#141414]'
          }`}
        >
          Products ({products.length}/{MAX_PRODUCT_SLOTS})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('orders')}
          className={`border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'orders'
              ? 'border-[#14453D] text-[#14453D]'
              : 'border-transparent text-[#5C5C58] hover:text-[#141414]'
          }`}
        >
          Orders ({orders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('setup')}
          className={`border-b-2 px-4 py-3 text-sm font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
            activeTab === 'setup'
              ? 'border-[#14453D] text-[#14453D]'
              : 'border-transparent text-[#5C5C58] hover:text-[#141414]'
          }`}
        >
          Firebase & GitHub Setup
        </button>
      </div>

      {/* TAB 1: PRODUCTS (10-SLOT MANAGER) */}
      {activeTab === 'products' && (
        <section className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-[#5C5C58]">
              Manage your 10 storefront slots. Changes appear immediately on the storefront.
            </p>
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={busy}
                onClick={handleSeed}
                className="inline-flex h-10 items-center gap-2 border border-[#D5D5CE] bg-white px-4 text-xs font-medium text-[#141414] whitespace-nowrap shrink-0 hover:border-[#141414] disabled:opacity-50 cursor-pointer"
              >
                <Database className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Load 10 Starter Products</span>
              </button>
              <button
                type="button"
                disabled={busy || products.length >= MAX_PRODUCT_SLOTS}
                onClick={openCreateEditor}
                className="inline-flex h-10 items-center gap-2 bg-[#14453D] px-4 text-xs font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0F352F] disabled:cursor-not-allowed disabled:bg-[#B8B8B0] cursor-pointer"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Add Product</span>
              </button>
            </div>
          </div>

          {products.length === 0 ? (
            <div className="mt-6 border border-[#E2E2DC] bg-white px-6 py-16 text-center">
              <p className="font-display text-xl text-[#141414]">No products in your catalog yet</p>
              <p className="mt-2 text-sm text-[#5C5C58]">
                Click Add Product to create slot 01, or Load 10 Starter Products to populate the full catalog.
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto border border-[#E2E2DC] bg-white">
              <table className="w-full min-w-[720px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E2DC] bg-[#FAFAF8] text-xs font-medium text-[#5C5C58]">
                    <th className="px-4 py-3">Slot</th>
                    <th className="px-4 py-3">Product</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3 text-right">Stock</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECE6]">
                  {products.map((product) => (
                    <tr key={product.id} className="hover:bg-[#FAFAF7]">
                      <td className="px-4 py-3 font-mono text-xs text-[#6A6A64] tabular-nums">
                        {formatSlot(product.slotNumber)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <ProductVisual
                            imageUrl={product.imageUrl}
                            alt={product.name}
                            className="h-11 w-14 shrink-0"
                          />
                          <div className="min-w-0">
                            <p className="truncate font-medium text-[#141414]">{product.name}</p>
                            <p className="font-mono text-xs text-[#6A6A64]">{product.sku}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A4A46]">{product.category}</td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-[#141414] tabular-nums">
                        {formatCurrency(product.price)}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm text-[#141414] tabular-nums">
                        {product.stock}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            product.status === 'Out of Stock' || product.stock <= 0
                              ? 'text-[#9B2C2C] font-medium'
                              : product.status === 'Limited'
                                ? 'text-[#8C5A18] font-medium'
                                : 'text-[#14453D]'
                          }
                        >
                          {product.stock <= 0 ? 'Out of Stock' : product.status}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditEditor(product)}
                            aria-label={`Edit ${product.name}`}
                            className="inline-flex h-8 w-8 items-center justify-center border border-[#DCDCD5] text-[#4A4A46] hover:border-[#141414] hover:text-[#141414] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          {pendingDeleteId === product.id ? (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => handleConfirmDelete(product.id)}
                              className="h-8 bg-[#9B2C2C] px-2.5 text-xs font-medium text-white hover:bg-[#7D2222] cursor-pointer"
                            >
                              Confirm
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => setPendingDeleteId(product.id)}
                              aria-label={`Delete ${product.name}`}
                              className="inline-flex h-8 w-8 items-center justify-center border border-[#DCDCD5] text-[#4A4A46] hover:border-[#9B2C2C] hover:text-[#9B2C2C] cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 2: ORDERS */}
      {activeTab === 'orders' && (
        <section className="mt-6">
          <div className="flex flex-wrap items-center gap-1.5">
            {(['All', 'Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'] as const).map(
              (status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => setOrderFilter(status)}
                  className={`h-8 px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                    orderFilter === status
                      ? 'bg-[#141414] text-white'
                      : 'bg-[#ECECE6] text-[#4A4A46] hover:bg-[#E2E2DA]'
                  }`}
                >
                  {status}
                </button>
              ),
            )}
          </div>

          {filteredOrders.length === 0 ? (
            <div className="mt-6 border border-[#E2E2DC] bg-white px-6 py-16 text-center">
              <p className="font-display text-xl text-[#141414]">No orders found</p>
              <p className="mt-2 text-sm text-[#5C5C58]">
                Orders submitted through the storefront checkout drawer will appear here.
              </p>
            </div>
          ) : (
            <div className="mt-6 overflow-x-auto border border-[#E2E2DC] bg-white">
              <table className="w-full min-w-[780px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-[#E2E2DC] bg-[#FAFAF8] text-xs font-medium text-[#5C5C58]">
                    <th className="px-4 py-3">Order</th>
                    <th className="px-4 py-3">Customer</th>
                    <th className="px-4 py-3">Items</th>
                    <th className="px-4 py-3">Payment</th>
                    <th className="px-4 py-3 text-right">Total</th>
                    <th className="px-4 py-3">Date</th>
                    <th className="px-4 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#ECECE6]">
                  {filteredOrders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#FAFAF7]">
                      <td className="px-4 py-3 font-mono text-xs font-medium text-[#141414]">
                        #{order.orderNumber}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-[#141414]">{order.customer.fullName}</p>
                        <p className="font-mono text-xs text-[#6A6A64]">{order.customer.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A4A46]">
                        {order.items.reduce((sum, item) => sum + item.quantity, 0)} items
                      </td>
                      <td className="px-4 py-3 text-xs text-[#4A4A46]">
                        {order.paymentMethod}
                        {order.paymentRef ? (
                          <span className="block font-mono text-[11px] text-[#6A6A64]">
                            {order.paymentRef}
                          </span>
                        ) : null}
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-sm font-medium text-[#141414] tabular-nums">
                        {formatCurrency(order.total)}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#6A6A64] whitespace-nowrap">
                        {formatDate(order.createdAt)}
                      </td>
                      <td className="px-4 py-3">
                        <select
                          value={order.status}
                          aria-label={`Order status for ${order.orderNumber}`}
                          onChange={async (e) => {
                            const status = e.target.value as OrderStatus;
                            const res = await onUpdateOrderStatus(order.id, status);
                            setFeedback({
                              kind: res.syncedToFirebase ? 'success' : 'warning',
                              text: res.syncedToFirebase
                                ? `Order #${order.orderNumber} updated to ${status}.`
                                : res.errorMessage || `Updated #${order.orderNumber} locally.`,
                            });
                          }}
                          className="h-8 border border-[#DCDCD5] bg-white px-2 text-xs text-[#141414] focus:border-[#14453D] focus:outline-none"
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* TAB 3: FIREBASE & GITHUB SETUP */}
      {activeTab === 'setup' && (
        <section className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-7">
            <div className="border border-[#E2E2DC] bg-white p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-xl font-medium text-[#141414]">
                    1. Firestore Security Rules
                  </h2>
                  <p className="mt-1 text-xs text-[#5C5C58]">
                    Paste these rules into Firebase Console → Build → Firestore Database → Rules
                    for project <span className="font-mono">{firebaseConfig.projectId}</span>.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleCopyRules}
                  className="inline-flex h-9 items-center gap-1.5 border border-[#DCDCD5] px-3.5 text-xs font-medium text-[#141414] hover:border-[#14453D] cursor-pointer"
                >
                  {copiedRules ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-[#14453D]" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Copy Rules</span>
                    </>
                  )}
                </button>
              </div>
              <pre className="mt-4 max-h-80 overflow-auto bg-[#171918] p-4 font-mono text-[11px] leading-relaxed text-[#E6E8E6]">
                {FIRESTORE_RULES_SNIPPET}
              </pre>
            </div>

            <div className="border border-[#E2E2DC] bg-white p-6">
              <h2 className="font-display text-xl font-medium text-[#141414]">
                2. Host on GitHub Pages
              </h2>
              <ol className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#4A4A46]">
                <li>1. Push this project to a new GitHub repository.</li>
                <li>
                  2. In GitHub → Settings → Pages, set Source to <strong>GitHub Actions</strong>.
                  The included <span className="font-mono">.github/workflows/deploy.yml</span>{' '}
                  builds and publishes automatically on every push to <span className="font-mono">main</span>.
                </li>
                <li>
                  3. Add your GitHub Pages domain (e.g. <span className="font-mono">username.github.io</span>)
                  to Firebase Console → Authentication → Settings → Authorized domains so Admin Sign-In works live.
                </li>
              </ol>
            </div>
          </div>

          <div className="space-y-6 lg:col-span-5">
            <div className="border border-[#E2E2DC] bg-white p-6">
              <h2 className="font-display text-xl font-medium text-[#141414]">
                Connection Check
              </h2>
              <p className="mt-2 text-xs leading-relaxed text-[#5C5C58]">
                Verify live Cloud Firestore connectivity using your configured SDK credentials.
              </p>
              <dl className="mt-4 space-y-2 border-y border-[#ECECE6] py-4 text-xs">
                <div className="flex justify-between">
                  <dt className="text-[#6A6A64]">Project ID</dt>
                  <dd className="font-mono text-[#141414]">{firebaseConfig.projectId}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6A6A64]">Auth Domain</dt>
                  <dd className="font-mono text-[#141414]">{firebaseConfig.authDomain}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-[#6A6A64]">Current Mode</dt>
                  <dd className="font-medium text-[#141414]">
                    {syncStatus.mode === 'firebase' ? 'Live Firestore' : 'Local Preview'}
                  </dd>
                </div>
              </dl>

              <button
                type="button"
                disabled={busy}
                onClick={handleRunDiagnostics}
                className="mt-4 h-10 w-full bg-[#14453D] text-xs font-medium text-white hover:bg-[#0F352F] disabled:opacity-60 cursor-pointer"
              >
                {busy ? 'Testing Connection...' : 'Test Firestore Connection'}
              </button>

              {diagResult && (
                <div
                  className={`mt-4 border px-3.5 py-3 text-xs leading-relaxed ${
                    diagResult.ok
                      ? 'border-[#BDD8CF] bg-[#F1F7F4] text-[#14453D]'
                      : 'border-[#E6DFC8] bg-[#FAF8F0] text-[#6B5A2E]'
                  }`}
                >
                  {diagResult.message}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Product Create / Edit Modal */}
      {editorOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-label={editingProduct ? 'Edit product' : 'Add product'}
          onClick={() => setEditorOpen(false)}
        >
          <div
            className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto bg-white p-6 shadow-2xl sm:p-8"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-[#E5E5DF] pb-4">
              <div>
                <h2 className="font-display text-2xl font-medium text-[#141414]">
                  {editingProduct
                    ? `Edit Slot ${formatSlot(editingProduct.slotNumber)}`
                    : `Add Product to Slot ${formatSlot(nextSlot ?? products.length + 1)}`}
                </h2>
                <p className="mt-0.5 text-xs text-[#6A6A64]">
                  {products.length} / {MAX_PRODUCT_SLOTS} catalog slots currently used
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="Close editor"
                className="inline-flex h-9 w-9 items-center justify-center border border-[#E2E2DC] hover:bg-[#141414] hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {formError && (
              <div className="mt-4 border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs text-[#9B2C2C]">
                {formError}
              </div>
            )}

            <div className="mt-6 grid grid-cols-1 gap-8 lg:grid-cols-12">
              <form id="product-editor-form" onSubmit={handleSaveProduct} className="space-y-4 lg:col-span-8">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label htmlFor="prod-name" className="block text-xs font-medium text-[#3A3A36]">
                      Product Name *
                    </label>
                    <input
                      id="prod-name"
                      type="text"
                      required
                      maxLength={120}
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. Minimal Leather Cardholder"
                      className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label htmlFor="prod-sku" className="block text-xs font-medium text-[#3A3A36]">
                      SKU
                    </label>
                    <input
                      id="prod-sku"
                      type="text"
                      maxLength={32}
                      value={form.sku}
                      onChange={(e) => setForm((f) => ({ ...f, sku: e.target.value }))}
                      placeholder="SA-011"
                      className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 font-mono text-sm focus:border-[#14453D] focus:outline-none"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                  <div>
                    <label htmlFor="prod-cat" className="block text-xs font-medium text-[#3A3A36]">
                      Category
                    </label>
                    <select
                      id="prod-cat"
                      value={form.category}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, category: e.target.value as ProductCategory }))
                      }
                      className="mt-1 h-10 w-full border border-[#DCDCD5] bg-white px-2.5 text-sm focus:border-[#14453D] focus:outline-none"
                    >
                      {PRODUCT_CATEGORIES.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-price" className="block text-xs font-medium text-[#3A3A36]">
                      Price (৳) *
                    </label>
                    <input
                      id="prod-price"
                      type="number"
                      min={0}
                      required
                      value={form.price}
                      onChange={(e) => setForm((f) => ({ ...f, price: e.target.value }))}
                      placeholder="2450"
                      className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 font-mono text-sm focus:border-[#14453D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-stock" className="block text-xs font-medium text-[#3A3A36]">
                      Stock *
                    </label>
                    <input
                      id="prod-stock"
                      type="number"
                      min={0}
                      required
                      value={form.stock}
                      onChange={(e) => setForm((f) => ({ ...f, stock: e.target.value }))}
                      className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 font-mono text-sm focus:border-[#14453D] focus:outline-none"
                    />
                  </div>

                  <div>
                    <label htmlFor="prod-status" className="block text-xs font-medium text-[#3A3A36]">
                      Status
                    </label>
                    <select
                      id="prod-status"
                      value={form.status}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, status: e.target.value as ProductStatus }))
                      }
                      className="mt-1 h-10 w-full border border-[#DCDCD5] bg-white px-2.5 text-sm focus:border-[#14453D] focus:outline-none"
                    >
                      <option value="In Stock">In Stock</option>
                      <option value="Limited">Limited</option>
                      <option value="Out of Stock">Out of Stock</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label htmlFor="prod-short" className="block text-xs font-medium text-[#3A3A36]">
                    Short Description
                  </label>
                  <input
                    id="prod-short"
                    type="text"
                    maxLength={220}
                    value={form.shortDescription}
                    onChange={(e) => setForm((f) => ({ ...f, shortDescription: e.target.value }))}
                    placeholder="Concise one-line card summary"
                    className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prod-details" className="block text-xs font-medium text-[#3A3A36]">
                    Full Details
                  </label>
                  <textarea
                    id="prod-details"
                    rows={3}
                    maxLength={1200}
                    value={form.details}
                    onChange={(e) => setForm((f) => ({ ...f, details: e.target.value }))}
                    placeholder="Materials, sizing, and care notes shown in the product detail view"
                    className="mt-1 w-full border border-[#DCDCD5] px-3 py-2 text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>

                <div>
                  <label htmlFor="prod-variants" className="block text-xs font-medium text-[#3A3A36]">
                    Options / Variants (comma-separated)
                  </label>
                  <input
                    id="prod-variants"
                    type="text"
                    value={form.variantsText}
                    onChange={(e) => setForm((f) => ({ ...f, variantsText: e.target.value }))}
                    placeholder="Obsidian, Sand, Olive"
                    className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="prod-preset" className="block text-xs font-medium text-[#3A3A36]">
                      Studio Visual Preset
                    </label>
                    <select
                      id="prod-preset"
                      value={
                        PRESET_VISUAL_OPTIONS.some((o) => o.value === form.imageUrl)
                          ? form.imageUrl
                          : ''
                      }
                      onChange={(e) => {
                        if (e.target.value) setForm((f) => ({ ...f, imageUrl: e.target.value }));
                      }}
                      className="mt-1 h-10 w-full border border-[#DCDCD5] bg-white px-2.5 text-sm focus:border-[#14453D] focus:outline-none"
                    >
                      <option value="">Custom Image URL</option>
                      {PRESET_VISUAL_OPTIONS.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="prod-img" className="block text-xs font-medium text-[#3A3A36]">
                      Image URL or Preset Key
                    </label>
                    <input
                      id="prod-img"
                      type="text"
                      value={form.imageUrl}
                      onChange={(e) => setForm((f) => ({ ...f, imageUrl: e.target.value }))}
                      placeholder="https://... or asset:tote"
                      className="mt-1 h-10 w-full border border-[#DCDCD5] px-3 font-mono text-xs focus:border-[#14453D] focus:outline-none"
                    />
                  </div>
                </div>
              </form>

              {/* Live Storefront Card Preview */}
              <div className="lg:col-span-4">
                <p className="text-xs font-medium text-[#6A6A64]">Live Card Preview</p>
                <div className="mt-2 border border-[#E2E2DC] bg-[#F6F6F3] p-4">
                  <ProductVisual
                    imageUrl={form.imageUrl || 'plate:notebook'}
                    alt={form.name || 'Product preview'}
                    className="aspect-[4/3] w-full"
                  />
                  <p className="mt-3 text-xs text-[#6A6A64]">
                    {form.category} · No.{' '}
                    {formatSlot(editingProduct?.slotNumber ?? nextSlot ?? products.length + 1)}
                  </p>
                  <p className="mt-1 text-base font-semibold text-[#141414]">
                    {form.name || 'Product Title'}
                  </p>
                  <p className="mt-1 line-clamp-2 text-xs text-[#5C5C58]">
                    {form.shortDescription || 'Short description will appear here.'}
                  </p>
                  <p className="mt-3 font-mono text-sm font-medium text-[#141414] tabular-nums">
                    {formatCurrency(Number(form.price) || 0)}
                  </p>
                </div>
              </div>
            </div>

            <div className="mt-8 flex items-center justify-end gap-3 border-t border-[#E5E5DF] pt-5">
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                className="h-10 border border-[#D5D5CE] px-5 text-sm font-medium text-[#2A2A26] hover:border-[#141414] cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="product-editor-form"
                disabled={busy}
                className="h-10 bg-[#14453D] px-6 text-sm font-medium text-white hover:bg-[#0F352F] disabled:opacity-60 cursor-pointer"
              >
                {busy
                  ? 'Saving...'
                  : editingProduct
                    ? 'Save Changes'
                    : 'Add to Catalog'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
};
