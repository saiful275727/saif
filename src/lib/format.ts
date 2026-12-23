import { OrderStatus, ProductStatus } from '../types';

export function formatCurrency(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  return `৳${safe.toLocaleString('en-US', { maximumFractionDigits: 0 })}`;
}

export function formatDate(iso: string): string {
  try {
    const date = new Date(iso);
    if (Number.isNaN(date.getTime())) return iso;
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  } catch {
    return iso;
  }
}

export function formatSlot(slot: number): string {
  return String(Math.max(1, Math.min(10, slot))).padStart(2, '0');
}

export function generateOrderNumber(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `SA-${num}`;
}

export function sanitizeProductStatus(status: unknown, stock: number): ProductStatus {
  if (stock <= 0) return 'Out of Stock';
  if (status === 'Limited') return 'Limited';
  if (status === 'Out of Stock') return 'Out of Stock';
  return 'In Stock';
}

export function sanitizeOrderStatus(status: unknown): OrderStatus {
  const valid: OrderStatus[] = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled'];
  return valid.includes(status as OrderStatus) ? (status as OrderStatus) : 'Pending';
}

export function isValidImageUrl(url: string): boolean {
  const trimmed = url.trim();
  if (!trimmed) return false;
  if (trimmed.startsWith('asset:') || trimmed.startsWith('plate:')) return true;
  if (trimmed.startsWith('/') || trimmed.startsWith('./')) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}
