import React, { useMemo, useState } from 'react';
import { ArrowRight, Plus, Search } from 'lucide-react';
import {
  FREE_SHIPPING_THRESHOLD,
  MAX_PRODUCT_SLOTS,
  PRODUCT_CATEGORIES,
  Product,
  ProductCategory,
  SyncStatus,
} from '../types';
import { HERO_IMAGE } from '../data/assets';
import { formatCurrency, formatSlot } from '../lib/format';
import { ProductVisual } from './ProductVisual';

interface StorefrontProps {
  products: Product[];
  loading: boolean;
  syncStatus: SyncStatus;
  onSelectProduct: (product: Product) => void;
  onQuickAdd: (product: Product) => void;
  onOpenAdmin: () => void;
}

type SortOption = 'slot' | 'price-asc' | 'price-desc' | 'name';

export const Storefront: React.FC<StorefrontProps> = ({
  products,
  loading,
  syncStatus,
  onSelectProduct,
  onQuickAdd,
  onOpenAdmin,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<'All' | ProductCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<SortOption>('slot');

  const availableCategories = useMemo(() => {
    const present = new Set(products.map((p) => p.category));
    return PRODUCT_CATEGORIES.filter((cat) => present.has(cat));
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = products.filter((product) => {
      if (selectedCategory !== 'All' && product.category !== selectedCategory) return false;
      if (!q) return true;
      return (
        product.name.toLowerCase().includes(q) ||
        product.category.toLowerCase().includes(q) ||
        product.shortDescription.toLowerCase().includes(q) ||
        product.sku.toLowerCase().includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'price-asc') return a.price - b.price;
      if (sortBy === 'price-desc') return b.price - a.price;
      if (sortBy === 'name') return a.name.localeCompare(b.name);
      return a.slotNumber - b.slotNumber;
    });
  }, [products, selectedCategory, searchQuery, sortBy]);

  const scrollToCatalog = () => {
    const el = document.getElementById('catalog');
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <main className="min-h-screen">
      {/* Section 1: Editorial Hero Split */}
      <section className="mx-auto max-w-[1280px] px-5 pt-8 pb-12 sm:px-8 lg:pt-12 lg:pb-16">
        <div className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
          <div className="flex flex-col justify-center lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.08em] text-[#5C5C58] uppercase">
              Curated Collection · {products.length} of {MAX_PRODUCT_SLOTS} Editions
            </p>
            <h1 className="mt-4 font-display text-[clamp(2.35rem,4.2vw,3.6rem)] font-medium leading-[1.08] tracking-[-0.02em] text-[#141414] text-balance">
              Thoughtful essentials for everyday living.
            </h1>
            <p className="mt-5 max-w-[46ch] text-[15px] leading-relaxed text-[#52524E]">
              A focused ten-piece storefront built for quiet durability—leather carryalls,
              minimal timepieces, stoneware, and daily studio tools delivered nationwide with
              Cash on Delivery.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-5">
              <button
                type="button"
                onClick={scrollToCatalog}
                className="inline-flex h-12 items-center gap-2.5 bg-[#14453D] px-7 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#0F352F] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14453D] focus-visible:ring-offset-2"
              >
                <span>Explore Collection</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={onOpenAdmin}
                className="border-b border-[#141414]/40 pb-1 text-sm font-medium text-[#141414] whitespace-nowrap shrink-0 transition-colors hover:border-[#14453D] hover:text-[#14453D] cursor-pointer"
              >
                Manage Products
              </button>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="h-full min-h-[280px] overflow-hidden bg-[#EAEAE4] sm:min-h-[380px] lg:min-h-[460px]">
              <img
                src={HERO_IMAGE}
                alt="Curated everyday luxury goods arranged on pale limestone in natural light"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover object-center"
              />
            </div>
          </div>
        </div>

        {/* Full-width 4-column store promises strip */}
        <div className="mt-10 grid grid-cols-2 gap-6 border-y border-[#E2E2DC] py-6 md:grid-cols-4 md:gap-8">
          <div>
            <p className="font-mono text-sm font-medium text-[#141414] tabular-nums">
              {products.length} / {MAX_PRODUCT_SLOTS}
            </p>
            <p className="mt-1 text-xs text-[#5C5C58]">Curated catalog slots</p>
          </div>
          <div>
            <p className="text-sm font-medium text-[#141414]">
              Free Delivery Over {formatCurrency(FREE_SHIPPING_THRESHOLD)}
            </p>
            <p className="mt-1 text-xs text-[#5C5C58]">Flat ৳120 standard shipping</p>
          </div>
          <div>
            <p className="text-sm font-medium text-[#141414]">Cash on Delivery</p>
            <p className="mt-1 text-xs text-[#5C5C58]">Pay safely on arrival or bKash</p>
          </div>
          <div>
            <p className="text-sm font-medium text-[#141414]">7-Day Exchange</p>
            <p className="mt-1 text-xs text-[#5C5C58]">Simple return verification</p>
          </div>
        </div>
      </section>

      {/* Section 2: Featured 10-Product Catalog */}
      <section id="catalog" className="mx-auto max-w-[1280px] px-5 py-12 sm:px-8 lg:py-16">
        <div className="flex flex-col gap-6 border-b border-[#E2E2DC] pb-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <h2 className="font-display text-3xl font-medium tracking-tight text-[#141414]">
              The Catalog
            </h2>
            <p className="mt-2 text-sm text-[#5C5C58]">
              Showing <span className="tabular-nums font-medium text-[#141414]">{filteredProducts.length}</span>{' '}
              of <span className="tabular-nums">{products.length}</span> products ·{' '}
              {syncStatus.mode === 'firebase' ? 'Synced with Cloud Firestore' : 'Ready to connect to Firestore'}
            </p>
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
            <div className="relative">
              <Search
                className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-[#73736D]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search products..."
                aria-label="Search products"
                className="h-10 w-full border border-[#DCDCD5] bg-white pl-10 pr-4 text-sm text-[#141414] placeholder:text-[#8A8A83] focus:border-[#14453D] focus:outline-none sm:w-56"
              />
            </div>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              aria-label="Sort products"
              className="h-10 border border-[#DCDCD5] bg-white px-3.5 text-sm text-[#141414] focus:border-[#14453D] focus:outline-none"
            >
              <option value="slot">Sort: Slot Order</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="name">Name: A to Z</option>
            </select>
          </div>
        </div>

        {/* Category Filter Segmented Controls */}
        <div className="mt-6 flex flex-wrap items-center gap-1.5" role="tablist" aria-label="Product categories">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCategory === 'All'}
            onClick={() => setSelectedCategory('All')}
            className={`h-9 px-4 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
              selectedCategory === 'All'
                ? 'bg-[#141414] text-white'
                : 'bg-[#ECECE6] text-[#4A4A46] hover:bg-[#E2E2DA] hover:text-[#141414]'
            }`}
          >
            All ({products.length})
          </button>
          {availableCategories.map((category) => {
            const count = products.filter((p) => p.category === category).length;
            const active = selectedCategory === category;
            return (
              <button
                key={category}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedCategory(category)}
                className={`h-9 px-4 text-xs font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                  active
                    ? 'bg-[#141414] text-white'
                    : 'bg-[#ECECE6] text-[#4A4A46] hover:bg-[#E2E2DA] hover:text-[#141414]'
                }`}
              >
                {category} ({count})
              </button>
            );
          })}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-10 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }).map((_, idx) => (
              <div key={idx} className="animate-pulse">
                <div className="aspect-[4/3] w-full bg-[#E5E5DF]" />
                <div className="mt-4 h-3 w-20 bg-[#E5E5DF]" />
                <div className="mt-2 h-5 w-48 bg-[#E5E5DF]" />
                <div className="mt-3 h-4 w-24 bg-[#E5E5DF]" />
              </div>
            ))}
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="mt-12 border border-[#E2E2DC] bg-white px-6 py-16 text-center">
            <p className="font-display text-xl text-[#141414]">No products match your filter</p>
            <p className="mt-2 text-sm text-[#5C5C58]">
              {products.length === 0
                ? 'Your catalog is empty. Open the Admin Panel to add up to 10 products or seed the starter collection.'
                : 'Try clearing your search term or switching to All categories.'}
            </p>
            <div className="mt-6 flex items-center justify-center gap-4">
              {products.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearchQuery('');
                    setSelectedCategory('All');
                  }}
                  className="bg-[#14453D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F352F] cursor-pointer"
                >
                  Reset Filters
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onOpenAdmin}
                  className="bg-[#14453D] px-5 py-2.5 text-sm font-medium text-white hover:bg-[#0F352F] cursor-pointer"
                >
                  Open Admin Panel
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 gap-x-7 gap-y-11 sm:grid-cols-2 lg:grid-cols-3">
            {filteredProducts.map((product) => {
              const outOfStock = product.stock <= 0 || product.status === 'Out of Stock';
              return (
                <article
                  key={product.id}
                  className="group flex flex-col border-b border-[#E2E2DC] pb-6 transition-transform duration-200 hover:-translate-y-0.5"
                >
                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="block w-full overflow-hidden text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#14453D] cursor-pointer"
                  >
                    <ProductVisual
                      imageUrl={product.imageUrl}
                      alt={product.name}
                      className="aspect-[4/3] w-full"
                    />
                  </button>

                  <div className="mt-4 flex items-center justify-between gap-2 text-xs text-[#6A6A64]">
                    <span className="truncate">
                      {product.category}
                      <span className="mx-1.5" aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">No. {formatSlot(product.slotNumber)}</span>
                    </span>
                    <span
                      className={`shrink-0 ${
                        outOfStock
                          ? 'text-[#9B2C2C] font-medium'
                          : product.status === 'Limited'
                            ? 'text-[#8C5A18] font-medium'
                            : 'text-[#5C5C58]'
                      }`}
                    >
                      {outOfStock ? 'Out of Stock' : product.status === 'Limited' ? 'Limited' : 'In Stock'}
                    </span>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectProduct(product)}
                    className="mt-1.5 text-left font-sans text-base font-semibold leading-snug text-[#141414] transition-colors group-hover:text-[#14453D] cursor-pointer"
                  >
                    {product.name}
                  </button>

                  <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#5C5C58]">
                    {product.shortDescription}
                  </p>

                  <div className="mt-auto flex items-center justify-between gap-3 pt-5">
                    <span className="font-mono text-[15px] font-medium text-[#141414] tabular-nums">
                      {formatCurrency(product.price)}
                    </span>

                    <button
                      type="button"
                      disabled={outOfStock}
                      onClick={() => onQuickAdd(product)}
                      className="inline-flex h-9 items-center gap-1.5 border border-[#141414] bg-transparent px-3.5 text-xs font-medium text-[#141414] whitespace-nowrap shrink-0 transition-colors hover:bg-[#14453D] hover:border-[#14453D] hover:text-white disabled:cursor-not-allowed disabled:border-[#D0D0C9] disabled:text-[#9A9A92] disabled:hover:bg-transparent cursor-pointer"
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{outOfStock ? 'Sold Out' : 'Add to Bag'}</span>
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Section 3: Brand Story & Dynamic Admin Overview */}
      <section id="story" className="border-t border-[#E2E2DC] bg-white">
        <div className="mx-auto grid max-w-[1280px] grid-cols-1 gap-10 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:gap-16 lg:py-20">
          <div className="lg:col-span-5">
            <p className="text-xs font-medium tracking-[0.08em] text-[#5C5C58] uppercase">
              Philosophy
            </p>
            <h2 className="mt-3 font-display text-3xl font-medium leading-tight tracking-tight text-[#141414] text-balance">
              Ten objects, chosen properly.
            </h2>
          </div>

          <div className="lg:col-span-7">
            <p className="max-w-[62ch] text-[15px] leading-[1.7] text-[#4E4E4A]">
              Instead of overwhelming shoppers with hundreds of disposable listings, Saif Atelier
              keeps a tightly edited drop of up to ten core pieces. Each slot is curated, priced
              transparently, and managed in real time through our built-in Admin Panel backed by
              Firebase Firestore.
            </p>
            <div className="mt-8 grid grid-cols-1 gap-6 border-t border-[#E8E8E2] pt-8 sm:grid-cols-3">
              <div>
                <p className="font-mono text-sm font-medium text-[#141414]">01. Direct Stock</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C5C58]">
                  Every item displays live inventory count and clear variant options before checkout.
                </p>
              </div>
              <div>
                <p className="font-mono text-sm font-medium text-[#141414]">02. Live Management</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C5C58]">
                  Add, edit, or replace any of the 10 storefront slots immediately from the Admin Panel.
                </p>
              </div>
              <div>
                <p className="font-mono text-sm font-medium text-[#141414]">03. Reliable Delivery</p>
                <p className="mt-1.5 text-xs leading-relaxed text-[#5C5C58]">
                  Instant order confirmation receipts saved directly to Firestore for fulfillment tracking.
                </p>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Clean Footer */}
      <footer className="border-t border-[#E2E2DC] bg-[#F6F6F3]">
        <div className="mx-auto flex max-w-[1280px] flex-col items-start justify-between gap-6 px-5 py-10 sm:flex-row sm:items-center sm:px-8">
          <div>
            <p className="font-display text-lg font-medium text-[#141414]">Saif Atelier</p>
            <p className="mt-1 text-xs text-[#6A6A64]">
              © {new Date().getFullYear()} Saif Atelier. Powered by Firebase Firestore.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs font-medium text-[#4A4A46]">
            <button
              type="button"
              onClick={scrollToCatalog}
              className="hover:text-[#141414] cursor-pointer"
            >
              Catalog
            </button>
            <a href="#story" className="hover:text-[#141414]">
              Our Story
            </a>
            <button
              type="button"
              onClick={onOpenAdmin}
              className="text-[#14453D] hover:underline cursor-pointer"
            >
              Admin Panel
            </button>
          </div>
        </div>
      </footer>
    </main>
  );
};
