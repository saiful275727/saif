import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Minus, Plus, Trash2, X } from 'lucide-react';
import {
  CartItem,
  FREE_SHIPPING_THRESHOLD,
  Order,
  OrderCustomer,
  PaymentMethod,
  STANDARD_SHIPPING_FEE,
} from '../types';
import { formatCurrency, generateOrderNumber } from '../lib/format';
import { ProductVisual } from './ProductVisual';

interface CartDrawerProps {
  open: boolean;
  items: CartItem[];
  onClose: () => void;
  onUpdateQty: (productId: string, variant: string, delta: number) => void;
  onRemoveItem: (productId: string, variant: string) => void;
  onPlaceOrder: (orderData: Omit<Order, 'id' | 'source'>) => Promise<{
    order: Order;
    syncedToFirebase: boolean;
    errorMessage?: string;
  }>;
}

type DrawerStep = 'bag' | 'checkout' | 'confirmed';

export const CartDrawer: React.FC<CartDrawerProps> = ({
  open,
  items,
  onClose,
  onUpdateQty,
  onRemoveItem,
  onPlaceOrder,
}) => {
  const [step, setStep] = useState<DrawerStep>('bag');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [confirmedOrder, setConfirmedOrder] = useState<{
    order: Order;
    syncedToFirebase: boolean;
    notice?: string;
  } | null>(null);

  const [customer, setCustomer] = useState<OrderCustomer>({
    fullName: '',
    phone: '',
    address: '',
    city: 'Dhaka',
    postalCode: '',
    note: '',
  });
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('Cash on Delivery');
  const [paymentRef, setPaymentRef] = useState('');

  useEffect(() => {
    if (!open) {
      if (step === 'confirmed') {
        window.setTimeout(() => {
          setStep('bag');
          setConfirmedOrder(null);
        }, 250);
      }
      setErrorMsg('');
    }
  }, [open, step]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;

  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const shippingFee = subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const total = subtotal + shippingFee;
  const remainingForFree = Math.max(0, FREE_SHIPPING_THRESHOLD - subtotal);
  const progressPct = Math.min(100, Math.round((subtotal / FREE_SHIPPING_THRESHOLD) * 100));

  const handleCheckoutSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customer.fullName.trim() || !customer.phone.trim() || !customer.address.trim()) {
      setErrorMsg('Please enter your full name, phone number, and delivery address.');
      return;
    }

    if (paymentMethod === 'bKash' && !paymentRef.trim()) {
      setErrorMsg('Please provide your bKash transaction reference ID.');
      return;
    }

    setSubmitting(true);
    try {
      const payload: Omit<Order, 'id' | 'source'> = {
        orderNumber: generateOrderNumber(),
        customer: {
          fullName: customer.fullName.trim(),
          phone: customer.phone.trim(),
          address: customer.address.trim(),
          city: customer.city.trim() || 'Dhaka',
          postalCode: customer.postalCode.trim(),
          note: customer.note?.trim() || '',
        },
        items: items.map((item) => ({ ...item })),
        subtotal,
        shippingFee,
        total,
        paymentMethod,
        paymentRef: paymentMethod === 'bKash' ? paymentRef.trim() : '',
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };

      const result = await onPlaceOrder(payload);
      setConfirmedOrder({
        order: result.order,
        syncedToFirebase: result.syncedToFirebase,
        notice: result.errorMessage,
      });
      setStep('confirmed');
      setCustomer({
        fullName: '',
        phone: '',
        address: '',
        city: 'Dhaka',
        postalCode: '',
        note: '',
      });
      setPaymentRef('');
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-black/45 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping bag"
      onClick={onClose}
    >
      <aside
        className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Drawer Header */}
        <div className="flex items-center justify-between border-b border-[#E5E5DF] px-6 py-4">
          <div className="flex items-center gap-2.5">
            {step === 'checkout' && (
              <button
                type="button"
                onClick={() => {
                  setStep('bag');
                  setErrorMsg('');
                }}
                aria-label="Back to shopping bag"
                className="inline-flex h-8 w-8 items-center justify-center text-[#4A4A46] hover:text-[#141414] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <h2 className="font-display text-xl font-medium text-[#141414]">
              {step === 'bag'
                ? 'Your Bag'
                : step === 'checkout'
                  ? 'Checkout'
                  : 'Order Confirmed'}
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close bag"
            className="inline-flex h-9 w-9 items-center justify-center text-[#4A4A46] hover:bg-[#F2F2ED] hover:text-[#141414] cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Drawer Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5">
          {step === 'bag' && (
            <>
              {items.length === 0 ? (
                <div className="flex h-full flex-col items-center justify-center py-12 text-center">
                  <p className="font-display text-xl text-[#141414]">Your bag is empty</p>
                  <p className="mt-2 max-w-xs text-sm text-[#6A6A64]">
                    Explore our curated 10-piece collection and add items to begin checkout.
                  </p>
                  <button
                    type="button"
                    onClick={onClose}
                    className="mt-6 bg-[#14453D] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#0F352F] cursor-pointer"
                  >
                    Continue Shopping
                  </button>
                </div>
              ) : (
                <div>
                  {/* Free shipping indicator */}
                  <div className="mb-6 border-b border-[#ECECE6] pb-5">
                    <p className="text-xs text-[#4A4A46]">
                      {remainingForFree === 0
                        ? 'You qualify for complimentary nationwide shipping.'
                        : `Add ${formatCurrency(remainingForFree)} more for complimentary shipping.`}
                    </p>
                    <div className="mt-2.5 h-1.5 w-full bg-[#ECECE6]">
                      <div
                        className="h-full bg-[#14453D] transition-all duration-300"
                        style={{ width: `${progressPct}%` }}
                      />
                    </div>
                  </div>

                  <ul className="divide-y divide-[#ECECE6]">
                    {items.map((item) => (
                      <li key={`${item.productId}-${item.variant}`} className="flex gap-4 py-4">
                        <ProductVisual
                          imageUrl={item.imageUrl}
                          alt={item.name}
                          className="h-20 w-24 shrink-0"
                        />
                        <div className="flex flex-1 flex-col justify-between min-w-0">
                          <div>
                            <div className="flex items-start justify-between gap-2">
                              <p className="truncate text-sm font-medium text-[#141414]">
                                {item.name}
                              </p>
                              <button
                                type="button"
                                onClick={() => onRemoveItem(item.productId, item.variant)}
                                aria-label={`Remove ${item.name}`}
                                className="shrink-0 text-[#8A8A83] hover:text-[#9B2C2C] cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                            <p className="mt-0.5 text-xs text-[#6A6A64]">
                              {item.variant}
                              <span className="mx-1.5" aria-hidden="true">·</span>
                              <span className="font-mono">{item.sku}</span>
                            </p>
                          </div>

                          <div className="mt-3 flex items-center justify-between">
                            <div className="inline-flex h-8 items-center border border-[#DCDCD5]">
                              <button
                                type="button"
                                aria-label="Decrease quantity"
                                onClick={() => onUpdateQty(item.productId, item.variant, -1)}
                                className="flex h-full w-7 items-center justify-center hover:bg-[#F2F2ED] cursor-pointer"
                              >
                                <Minus className="h-3 w-3" />
                              </button>
                              <span className="w-7 text-center font-mono text-xs tabular-nums">
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                aria-label="Increase quantity"
                                onClick={() => onUpdateQty(item.productId, item.variant, 1)}
                                className="flex h-full w-7 items-center justify-center hover:bg-[#F2F2ED] cursor-pointer"
                              >
                                <Plus className="h-3 w-3" />
                              </button>
                            </div>
                            <span className="font-mono text-sm font-medium text-[#141414] tabular-nums">
                              {formatCurrency(item.price * item.quantity)}
                            </span>
                          </div>
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </>
          )}

          {step === 'checkout' && (
            <form id="checkout-form" onSubmit={handleCheckoutSubmit} className="space-y-4">
              {errorMsg && (
                <div className="border border-[#E5B8B8] bg-[#FDF2F2] px-4 py-3 text-xs text-[#9B2C2C]">
                  {errorMsg}
                </div>
              )}

              <div>
                <label htmlFor="chk-name" className="block text-xs font-medium text-[#3A3A36]">
                  Full Name *
                </label>
                <input
                  id="chk-name"
                  type="text"
                  required
                  value={customer.fullName}
                  onChange={(e) => setCustomer((c) => ({ ...c, fullName: e.target.value }))}
                  placeholder="Enter your full name"
                  className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="chk-phone" className="block text-xs font-medium text-[#3A3A36]">
                  Phone Number *
                </label>
                <input
                  id="chk-phone"
                  type="tel"
                  required
                  value={customer.phone}
                  onChange={(e) => setCustomer((c) => ({ ...c, phone: e.target.value }))}
                  placeholder="01XXXXXXXXX"
                  className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                />
              </div>

              <div>
                <label htmlFor="chk-address" className="block text-xs font-medium text-[#3A3A36]">
                  Delivery Address *
                </label>
                <textarea
                  id="chk-address"
                  rows={2}
                  required
                  value={customer.address}
                  onChange={(e) => setCustomer((c) => ({ ...c, address: e.target.value }))}
                  placeholder="House, road, area"
                  className="mt-1.5 w-full border border-[#DCDCD5] px-3 py-2 text-sm focus:border-[#14453D] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="chk-city" className="block text-xs font-medium text-[#3A3A36]">
                    City
                  </label>
                  <input
                    id="chk-city"
                    type="text"
                    value={customer.city}
                    onChange={(e) => setCustomer((c) => ({ ...c, city: e.target.value }))}
                    className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="chk-postal" className="block text-xs font-medium text-[#3A3A36]">
                    Postal Code
                  </label>
                  <input
                    id="chk-postal"
                    type="text"
                    value={customer.postalCode}
                    onChange={(e) => setCustomer((c) => ({ ...c, postalCode: e.target.value }))}
                    placeholder="1205"
                    className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="pt-2">
                <p className="text-xs font-medium text-[#3A3A36]">Payment Method</p>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {(['Cash on Delivery', 'bKash'] as PaymentMethod[]).map((method) => (
                    <button
                      key={method}
                      type="button"
                      onClick={() => setPaymentMethod(method)}
                      className={`h-10 border text-xs font-medium transition-colors cursor-pointer ${
                        paymentMethod === method
                          ? 'border-[#14453D] bg-[#14453D] text-white'
                          : 'border-[#DCDCD5] bg-white text-[#2A2A26] hover:border-[#141414]'
                      }`}
                    >
                      {method}
                    </button>
                  ))}
                </div>
              </div>

              {paymentMethod === 'bKash' && (
                <div>
                  <label htmlFor="chk-bkash" className="block text-xs font-medium text-[#3A3A36]">
                    bKash Transaction ID *
                  </label>
                  <input
                    id="chk-bkash"
                    type="text"
                    value={paymentRef}
                    onChange={(e) => setPaymentRef(e.target.value)}
                    placeholder="e.g. BL74H29K91"
                    className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 font-mono text-sm focus:border-[#14453D] focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label htmlFor="chk-note" className="block text-xs font-medium text-[#3A3A36]">
                  Order Note (Optional)
                </label>
                <input
                  id="chk-note"
                  type="text"
                  value={customer.note}
                  onChange={(e) => setCustomer((c) => ({ ...c, note: e.target.value }))}
                  placeholder="Preferred delivery window"
                  className="mt-1.5 h-10 w-full border border-[#DCDCD5] px-3 text-sm focus:border-[#14453D] focus:outline-none"
                />
              </div>
            </form>
          )}

          {step === 'confirmed' && confirmedOrder && (
            <div className="py-6">
              <div className="flex items-center gap-3 text-[#14453D]">
                <CheckCircle2 className="h-7 w-7 shrink-0" aria-hidden="true" />
                <div>
                  <p className="text-xs font-medium text-[#5C5C58]">Receipt Summary</p>
                  <h3 className="font-display text-2xl font-medium text-[#141414]">
                    Order #{confirmedOrder.order.orderNumber} Confirmed
                  </h3>
                </div>
              </div>

              <p className="mt-4 text-sm leading-relaxed text-[#4A4A46]">
                Thank you, <span className="font-medium text-[#141414]">{confirmedOrder.order.customer.fullName}</span>.
                We are preparing your shipment to {confirmedOrder.order.customer.city}.
              </p>

              <div className="mt-6 border-y border-[#E5E5DF] py-4 text-xs">
                <div className="flex justify-between py-1">
                  <span className="text-[#6A6A64]">Storage</span>
                  <span className="font-medium text-[#141414]">
                    {confirmedOrder.syncedToFirebase
                      ? 'Saved to Firebase Firestore'
                      : 'Saved locally (awaiting Firestore rules)'}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#6A6A64]">Payment</span>
                  <span className="font-medium text-[#141414]">
                    {confirmedOrder.order.paymentMethod}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#6A6A64]">Phone</span>
                  <span className="font-mono text-[#141414]">
                    {confirmedOrder.order.customer.phone}
                  </span>
                </div>
                <div className="flex justify-between py-1">
                  <span className="text-[#6A6A64]">Total</span>
                  <span className="font-mono font-medium text-[#141414] tabular-nums">
                    {formatCurrency(confirmedOrder.order.total)}
                  </span>
                </div>
              </div>

              {confirmedOrder.notice && (
                <p className="mt-4 border border-[#E6DFC8] bg-[#FAF8F0] px-3.5 py-2.5 text-xs text-[#6B5A2E]">
                  {confirmedOrder.notice}
                </p>
              )}

              <button
                type="button"
                onClick={onClose}
                className="mt-6 h-11 w-full bg-[#14453D] text-sm font-medium text-white hover:bg-[#0F352F] cursor-pointer"
              >
                Back to Storefront
              </button>
            </div>
          )}
        </div>

        {/* Drawer Footer */}
        {step !== 'confirmed' && items.length > 0 && (
          <div className="border-t border-[#E5E5DF] bg-[#FAFAF8] px-6 py-5">
            <div className="space-y-1.5 text-sm">
              <div className="flex justify-between text-[#5C5C58]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums">{formatCurrency(subtotal)}</span>
              </div>
              <div className="flex justify-between text-[#5C5C58]">
                <span>Delivery</span>
                <span className="font-mono tabular-nums">
                  {shippingFee === 0 ? 'Free' : formatCurrency(shippingFee)}
                </span>
              </div>
              <div className="flex justify-between border-t border-[#E2E2DC] pt-2.5 text-base font-medium text-[#141414]">
                <span>Total</span>
                <span className="font-mono tabular-nums">{formatCurrency(total)}</span>
              </div>
            </div>

            {step === 'bag' ? (
              <button
                type="button"
                onClick={() => setStep('checkout')}
                className="mt-4 h-11 w-full bg-[#14453D] text-sm font-medium text-white transition-colors hover:bg-[#0F352F] cursor-pointer"
              >
                Proceed to Checkout
              </button>
            ) : (
              <button
                type="submit"
                form="checkout-form"
                disabled={submitting}
                className="mt-4 h-11 w-full bg-[#14453D] text-sm font-medium text-white transition-colors hover:bg-[#0F352F] disabled:opacity-60 cursor-pointer"
              >
                {submitting ? 'Confirming Order...' : `Place Order · ${formatCurrency(total)}`}
              </button>
            )}
          </div>
        )}
      </aside>
    </div>
  );
};
