import type { OrderItem } from './types';

export function formatLkr(amount: number): string {
  const safe = Number.isFinite(amount) ? amount : 0;
  const isWhole = Math.abs(safe - Math.round(safe)) < 0.001;
  const formatted = new Intl.NumberFormat('en-US', {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: isWhole ? 0 : 2,
  }).format(isWhole ? Math.round(safe) : safe);
  return `LKR ${formatted}`;
}

export function slugify(input: string): string {
  return input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

/**
 * Normalizes Sri Lankan phone numbers for wa.me links.
 * Converts 07XXXXXXXX -> 947XXXXXXXX and strips non-digits.
 */
export function sanitizeWhatsAppNumber(raw: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('0') && digits.length === 10) {
    return `94${digits.slice(1)}`;
  }
  if (digits.startsWith('7') && digits.length === 9) {
    return `94${digits}`;
  }
  return digits;
}

export function buildWhatsAppUrl(phone: string, message: string): string {
  const normalized = sanitizeWhatsAppNumber(phone);
  const encoded = encodeURIComponent(message);
  if (!normalized) {
    return `https://wa.me/?text=${encoded}`;
  }
  return `https://wa.me/${normalized}?text=${encoded}`;
}

export interface WhatsAppOrderPayload {
  orderCode?: string;
  businessName?: string;
  items: OrderItem[];
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  city?: string;
  district?: string;
  notes?: string;
}

export function buildWhatsAppOrderMessage(payload: WhatsAppOrderPayload): string {
  const lines: string[] = [];
  const storeName = payload.businessName || 'Wishcraft';

  lines.push(`*NEW ORDER — ${storeName.toUpperCase()}*`);
  if (payload.orderCode) {
    lines.push(`Order Ref: *${payload.orderCode}*`);
  }
  lines.push('');
  lines.push('*Order Items:*');

  payload.items.forEach((item, index) => {
    const variantParts = [item.color, item.variation].filter(Boolean);
    const variantSuffix = variantParts.length > 0 ? ` (${variantParts.join(' • ')})` : '';
    const lineTotal = item.priceLkr * item.quantity;
    lines.push(
      `${index + 1}. ${item.name}${variantSuffix} × ${item.quantity} — ${formatLkr(lineTotal)} (${formatLkr(item.priceLkr)} each)`
    );
  });

  lines.push('');
  lines.push(`Subtotal: ${formatLkr(payload.subtotalLkr)}`);
  lines.push(
    payload.deliveryFeeLkr > 0
      ? `Delivery: ${formatLkr(payload.deliveryFeeLkr)}`
      : 'Delivery: Free / To be confirmed'
  );
  lines.push(`*Total Amount: ${formatLkr(payload.totalLkr)}*`);
  lines.push('');
  lines.push('*Customer & Delivery Details:*');
  lines.push(`Name: ${payload.customerName}`);
  lines.push(`Phone: ${payload.customerPhone}`);

  const fullAddress = [payload.deliveryAddress, payload.city, payload.district]
    .filter((v) => v && v.trim().length > 0)
    .join(', ');
  lines.push(`Delivery Address: ${fullAddress}`);

  if (payload.notes && payload.notes.trim()) {
    lines.push(`Notes: ${payload.notes.trim()}`);
  }

  lines.push('');
  lines.push('Please confirm my order. Thank you!');

  return lines.join('\n');
}

export const SRI_LANKA_DISTRICTS = [
  'Colombo',
  'Gampaha',
  'Kalutara',
  'Kandy',
  'Matale',
  'Nuwara Eliya',
  'Galle',
  'Matara',
  'Hambantota',
  'Jaffna',
  'Kilinochchi',
  'Mannar',
  'Vavuniya',
  'Mullaitivu',
  'Batticaloa',
  'Ampara',
  'Trincomalee',
  'Kurunegala',
  'Puttalam',
  'Anuradhapura',
  'Polonnaruwa',
  'Badulla',
  'Moneragala',
  'Ratnapura',
  'Kegalle',
] as const;

export const STOCK_STATUS_LABELS: Record<string, string> = {
  in_stock: 'In Stock',
  low_stock: 'Limited Stock',
  out_of_stock: 'Out of Stock',
};

export const ORDER_STATUS_LABELS: Record<string, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  dispatched: 'Dispatched',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
};
