export type StockStatus = 'in_stock' | 'low_stock' | 'out_of_stock';

export type OrderStatus = 'pending' | 'confirmed' | 'dispatched' | 'delivered' | 'cancelled';

export interface ProductColor {
  name: string;
  hex: string;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  description: string;
  sortOrder: number;
  productCount?: number;
  createdAt: string;
}

export interface Product {
  id: number;
  name: string;
  slug: string;
  categoryId: number | null;
  categoryName: string;
  categorySlug: string;
  priceLkr: number;
  compareAtPriceLkr: number | null;
  description: string;
  images: string[];
  colors: ProductColor[];
  variations: string[];
  stockStatus: StockStatus;
  stockQuantity: number;
  isFeatured: boolean;
  isNewArrival: boolean;
  isBestSeller: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface SpecialOffer {
  id: number;
  title: string;
  subtitle: string;
  badgeText: string;
  discountLabel: string;
  promoCode: string;
  ctaLabel: string;
  ctaLink: string;
  bannerImage: string;
  productId: number | null;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  createdAt: string;
}

export interface OrderItem {
  productId: number;
  name: string;
  slug?: string;
  priceLkr: number;
  quantity: number;
  color?: string;
  variation?: string;
  image?: string;
}

export interface Order {
  id: number;
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  district: string;
  notes: string;
  items: OrderItem[];
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  status: OrderStatus;
  whatsappMessage: string;
  createdAt: string;
}

export interface StoreSettings {
  businessName: string;
  tagline: string;
  welcomeTitle: string;
  welcomeMessage: string;
  heroBadge: string;
  heroTitle: string;
  heroSubtitle: string;
  whatsappNumber: string;
  whatsappDisplay: string;
  email: string;
  address: string;
  businessHours: string;
  deliveryInfo: string;
  deliveryFeeLkr: number;
  facebookUrl: string;
  tiktokUrl: string;
  instagramUrl: string;
  announcementBar: string;
}

export interface CartItem {
  key: string;
  productId: number;
  slug: string;
  name: string;
  priceLkr: number;
  quantity: number;
  color?: string;
  variation?: string;
  image?: string;
  stockStatus: StockStatus;
}
