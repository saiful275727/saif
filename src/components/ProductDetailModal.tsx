import React, { useEffect, useState } from 'react';
import { Check, Minus, Plus, X } from 'lucide-react';
import { Product } from '../types';
import { formatCurrency, formatSlot } from '../lib/format';
import { ProductVisual } from './ProductVisual';

interface ProductDetailModalProps {
  product: Product | null;
  onClose: () => void;
  onAddToCart: (product: Product, variant: string, quantity: number) => void;
}

export const ProductDetailModal: React.FC<ProductDetailModalProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [selectedVariant, setSelectedVariant] = useState('');
  const [quantity, setQuantity] = useState(1);
  const [addedFeedback, setAddedFeedback] = useState(false);

  useEffect(() => {
    if (product) {
      setSelectedVariant(product.variants[0] ?? 'Standard');
      setQuantity(1);
      setAddedFeedback(false);
    }
  }, [product]);

  useEffect(() => {
    if (!product) return;
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [product, onClose]);

  if (!product) return null;

  const outOfStock = product.stock <= 0 || product.status === 'Out of Stock';
  const maxQty = Math.max(1, product.stock);

  const handleAdd = () => {
    if (outOfStock) return;
    onAddToCart(product, selectedVariant || 'Standard', quantity);
    setAddedFeedback(true);
    window.setTimeout(() => setAddedFeedback(false), 1600);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px] sm:p-6"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdp-title"
      onClick={onClose}
    >
      <div
        className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          type="button"
          onClick={onClose}
          aria-label="Close product details"
          className="absolute top-4 right-4 z-10 inline-flex h-10 w-10 items-center justify-center border border-[#E2E2DC] bg-white/95 text-[#141414] transition-colors hover:bg-[#141414] hover:text-white cursor-pointer"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="grid grid-cols-1 md:grid-cols-12">
          {/* Left: Product Image */}
          <div className="bg-[#ECECE7] md:col-span-6">
            <ProductVisual
              imageUrl={product.imageUrl}
              alt={product.name}
              className="aspect-[4/3] h-full w-full md:aspect-auto md:min-h-[460px]"
            />
          </div>

          {/* Right: Contiguous Purchase Module */}
          <div className="flex flex-col justify-between p-6 sm:p-8 md:col-span-6">
            <div>
              <p className="text-xs text-[#6A6A64]">
                {product.category}
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">Slot {formatSlot(product.slotNumber)}</span>
                <span className="mx-1.5" aria-hidden="true">·</span>
                <span className="font-mono">{product.sku}</span>
              </p>

              <h2
                id="pdp-title"
                className="mt-2 font-display text-2xl font-medium leading-tight text-[#141414] sm:text-3xl"
              >
                {product.name}
              </h2>

              <div className="mt-4 flex items-baseline justify-between border-b border-[#ECECE6] pb-4">
                <span className="font-mono text-2xl font-medium text-[#141414] tabular-nums">
                  {formatCurrency(product.price)}
                </span>
                <span
                  className={`text-xs font-medium ${
                    outOfStock
                      ? 'text-[#9B2C2C]'
                      : product.status === 'Limited'
                        ? 'text-[#8C5A18]'
                        : 'text-[#14453D]'
                  }`}
                >
                  {outOfStock ? 'Out of stock' : `${product.stock} available`}
                </span>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#4A4A46]">
                {product.details || product.shortDescription}
              </p>

              {/* Variant Selector */}
              <div className="mt-6">
                <p className="text-xs font-medium text-[#5C5C58]">Option</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {(product.variants.length > 0 ? product.variants : ['Standard']).map((variant) => {
                    const active = selectedVariant === variant;
                    return (
                      <button
                        key={variant}
                        type="button"
                        onClick={() => setSelectedVariant(variant)}
                        className={`h-9 border px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                          active
                            ? 'border-[#141414] bg-[#141414] text-white'
                            : 'border-[#D5D5CE] bg-white text-[#2A2A26] hover:border-[#141414]'
                        }`}
                      >
                        {variant}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Quantity & Add to Bag */}
            <div className="mt-8 border-t border-[#ECECE6] pt-5">
              <div className="flex items-center gap-3">
                <div className="inline-flex h-11 items-center border border-[#D5D5CE]">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    disabled={quantity <= 1 || outOfStock}
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                    className="flex h-full w-10 items-center justify-center text-[#141414] hover:bg-[#F2F2ED] disabled:opacity-40 cursor-pointer"
                  >
                    <Minus className="h-3.5 w-3.5" />
                  </button>
                  <span className="w-10 text-center font-mono text-sm tabular-nums">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    disabled={quantity >= maxQty || outOfStock}
                    onClick={() => setQuantity((q) => Math.min(maxQty, q + 1))}
                    className="flex h-full w-10 items-center justify-center text-[#141414] hover:bg-[#F2F2ED] disabled:opacity-40 cursor-pointer"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>

                <button
                  type="button"
                  disabled={outOfStock}
                  onClick={handleAdd}
                  className="inline-flex h-11 flex-1 items-center justify-center gap-2 bg-[#14453D] px-6 text-sm font-medium text-white transition-colors hover:bg-[#0F352F] disabled:cursor-not-allowed disabled:bg-[#C8C8C0] cursor-pointer"
                >
                  {addedFeedback ? (
                    <>
                      <Check className="h-4 w-4" aria-hidden="true" />
                      <span>Added to Bag</span>
                    </>
                  ) : outOfStock ? (
                    <span>Out of Stock</span>
                  ) : (
                    <span className="tabular-nums">
                      Add to Bag · {formatCurrency(product.price * quantity)}
                    </span>
                  )}
                </button>
              </div>
              <p className="mt-3 text-xs text-[#6A6A64]">
                Cash on Delivery and bKash accepted. Free shipping over ৳2,500.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
