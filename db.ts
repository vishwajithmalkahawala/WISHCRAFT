import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { slugify } from './format';
import type {
  Category,
  Order,
  OrderItem,
  OrderStatus,
  Product,
  ProductColor,
  SpecialOffer,
  StockStatus,
  StoreSettings,
} from './types';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'wishcraft.db');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

declare global {
  var __wishcraftDb: DatabaseSync | undefined;
  var __wishcraftDbInit: boolean | undefined;
}

const DEFAULT_SETTINGS: Record<string, string> = {
  businessName: 'Wishcraft',
  tagline: 'Curated Modern Essentials for Sri Lanka',
  welcomeTitle: 'Crafted for Elevated Living in Sri Lanka',
  welcomeMessage:
    'Welcome to Wishcraft — your destination for thoughtfully curated lifestyle pieces, modern essentials, and timeless gifts. Every item is transparently priced in LKR and ordered effortlessly through our dedicated WhatsApp concierge.',
  heroBadge: "SRI LANKA'S CURATED LIFESTYLE BOUTIQUE",
  heroTitle: 'Refined Design. Everyday Luxury.',
  heroSubtitle:
    'Discover modern essentials crafted with timeless black, ivory, and champagne gold aesthetics — delivered island-wide across Sri Lanka.',
  whatsappNumber: '94758338804',
  whatsappDisplay: '075 833 8804',
  email: 'hello@wishcraft.lk',
  address: 'Colombo, Sri Lanka',
  businessHours: 'Mon – Sat: 9:00 AM – 8:00 PM',
  deliveryInfo:
    'Island-wide delivery across Sri Lanka. Express dispatch within Colombo & suburbs (1–2 working days) and island-wide courier (2–4 working days).',
  deliveryFeeLkr: '0',
  facebookUrl: 'https://web.facebook.com/profile.php?id=61590772169810',
  tiktokUrl: 'https://tiktok.com',
  instagramUrl: 'https://www.instagram.com/wishcraft_____/',
  announcementBar: 'Island-Wide Delivery Across Sri Lanka  •  Direct Ordering via WhatsApp  •  Prices in LKR',
};

function ensureDirectories() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

export function getDb(): DatabaseSync {
  ensureDirectories();
  if (!globalThis.__wishcraftDb) {
    globalThis.__wishcraftDb = new DatabaseSync(DB_PATH);
  }
  if (!globalThis.__wishcraftDbInit) {
    initSchema(globalThis.__wishcraftDb);
    globalThis.__wishcraftDbInit = true;
  }
  return globalThis.__wishcraftDb;
}

function initSchema(db: DatabaseSync) {
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;

    CREATE TABLE IF NOT EXISTS categories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL UNIQUE,
      slug TEXT NOT NULL UNIQUE,
      description TEXT NOT NULL DEFAULT '',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS products (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      slug TEXT NOT NULL UNIQUE,
      category_id INTEGER REFERENCES categories(id) ON DELETE SET NULL,
      price_lkr REAL NOT NULL,
      compare_at_price_lkr REAL,
      description TEXT NOT NULL DEFAULT '',
      images_json TEXT NOT NULL DEFAULT '[]',
      colors_json TEXT NOT NULL DEFAULT '[]',
      variations_json TEXT NOT NULL DEFAULT '[]',
      stock_status TEXT NOT NULL DEFAULT 'in_stock',
      stock_quantity INTEGER NOT NULL DEFAULT 10,
      is_featured INTEGER NOT NULL DEFAULT 0,
      is_new_arrival INTEGER NOT NULL DEFAULT 0,
      is_best_seller INTEGER NOT NULL DEFAULT 0,
      is_active INTEGER NOT NULL DEFAULT 1,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      updated_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS special_offers (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      subtitle TEXT NOT NULL DEFAULT '',
      badge_text TEXT NOT NULL DEFAULT '',
      discount_label TEXT NOT NULL DEFAULT '',
      promo_code TEXT NOT NULL DEFAULT '',
      cta_label TEXT NOT NULL DEFAULT 'Shop Offer',
      cta_link TEXT NOT NULL DEFAULT '/shop',
      banner_image TEXT NOT NULL DEFAULT '',
      product_id INTEGER REFERENCES products(id) ON DELETE SET NULL,
      is_active INTEGER NOT NULL DEFAULT 1,
      starts_at TEXT NOT NULL DEFAULT '',
      ends_at TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS orders (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      order_code TEXT NOT NULL UNIQUE,
      customer_name TEXT NOT NULL,
      customer_phone TEXT NOT NULL,
      delivery_address TEXT NOT NULL,
      city TEXT NOT NULL DEFAULT '',
      district TEXT NOT NULL DEFAULT '',
      notes TEXT NOT NULL DEFAULT '',
      items_json TEXT NOT NULL DEFAULT '[]',
      subtotal_lkr REAL NOT NULL,
      delivery_fee_lkr REAL NOT NULL DEFAULT 0,
      total_lkr REAL NOT NULL,
      status TEXT NOT NULL DEFAULT 'pending',
      whatsapp_message TEXT NOT NULL,
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS store_settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS admin_users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      role TEXT NOT NULL DEFAULT 'owner',
      created_at TEXT NOT NULL DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS app_secrets (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_products_active ON products(is_active);
    CREATE INDEX IF NOT EXISTS idx_orders_created ON orders(created_at DESC);
  `);

  const insertSetting = db.prepare(
    'INSERT OR IGNORE INTO store_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    insertSetting.run(key, value);
  }

  // Ensure a persistent signing secret exists for admin sessions
  const existingSecret = db
    .prepare('SELECT value FROM app_secrets WHERE key = ?')
    .get('session_secret') as { value: string } | undefined;
  if (!existingSecret) {
    const generated = crypto.randomBytes(32).toString('hex');
    db.prepare('INSERT INTO app_secrets (key, value) VALUES (?, ?)').run(
      'session_secret',
      generated
    );
  }
}

export function getSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16) {
    return process.env.SESSION_SECRET;
  }
  const db = getDb();
  const row = db
    .prepare('SELECT value FROM app_secrets WHERE key = ?')
    .get('session_secret') as { value: string } | undefined;
  return row?.value || 'wishcraft-fallback-secret';
}

function safeJsonParse<T>(raw: string | null | undefined, fallback: T): T {
  if (!raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mapProductRow(row: Record<string, unknown>): Product {
  return {
    id: Number(row.id),
    name: String(row.name || ''),
    slug: String(row.slug || ''),
    categoryId: row.category_id !== null && row.category_id !== undefined ? Number(row.category_id) : null,
    categoryName: String(row.category_name || 'Uncategorized'),
    categorySlug: String(row.category_slug || ''),
    priceLkr: Number(row.price_lkr || 0),
    compareAtPriceLkr:
      row.compare_at_price_lkr !== null && row.compare_at_price_lkr !== undefined
        ? Number(row.compare_at_price_lkr)
        : null,
    description: String(row.description || ''),
    images: safeJsonParse<string[]>(row.images_json as string, []),
    colors: safeJsonParse<ProductColor[]>(row.colors_json as string, []),
    variations: safeJsonParse<string[]>(row.variations_json as string, []),
    stockStatus: (row.stock_status as StockStatus) || 'in_stock',
    stockQuantity: Number(row.stock_quantity ?? 0),
    isFeatured: Boolean(row.is_featured),
    isNewArrival: Boolean(row.is_new_arrival),
    isBestSeller: Boolean(row.is_best_seller),
    isActive: Boolean(row.is_active),
    createdAt: String(row.created_at || ''),
    updatedAt: String(row.updated_at || ''),
  };
}

// ==================== CATEGORIES ====================

export function listCategories(): Category[] {
  const db = getDb();
  const rows = db
    .prepare(
      `SELECT c.*, COUNT(p.id) as product_count
       FROM categories c
       LEFT JOIN products p ON p.category_id = c.id AND p.is_active = 1
       GROUP BY c.id
       ORDER BY c.sort_order ASC, c.name ASC`
    )
    .all() as Array<Record<string, unknown>>;

  return rows.map((row) => ({
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    sortOrder: Number(row.sort_order || 0),
    productCount: Number(row.product_count || 0),
    createdAt: String(row.created_at || ''),
  }));
}

export function createCategory(input: {
  name: string;
  description?: string;
  sortOrder?: number;
}): Category {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Category name is required.');
  const baseSlug = slugify(name) || `cat-${Date.now()}`;
  let slug = baseSlug;
  let counter = 1;
  while (db.prepare('SELECT id FROM categories WHERE slug = ?').get(slug)) {
    slug = `${baseSlug}-${counter++}`;
  }

  const res = db
    .prepare(
      'INSERT INTO categories (name, slug, description, sort_order) VALUES (?, ?, ?, ?)'
    )
    .run(name, slug, (input.description || '').trim(), input.sortOrder ?? 0);

  const row = db
    .prepare('SELECT * FROM categories WHERE id = ?')
    .get(Number(res.lastInsertRowid)) as Record<string, unknown>;

  return {
    id: Number(row.id),
    name: String(row.name),
    slug: String(row.slug),
    description: String(row.description || ''),
    sortOrder: Number(row.sort_order || 0),
    productCount: 0,
    createdAt: String(row.created_at || ''),
  };
}

export function updateCategory(
  id: number,
  input: { name?: string; description?: string; sortOrder?: number }
): Category | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM categories WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const name = input.name !== undefined ? input.name.trim() : String(existing.name);
  if (!name) throw new Error('Category name cannot be empty.');
  const description =
    input.description !== undefined ? input.description.trim() : String(existing.description || '');
  const sortOrder =
    input.sortOrder !== undefined ? input.sortOrder : Number(existing.sort_order || 0);

  let slug = String(existing.slug);
  if (input.name !== undefined && name !== existing.name) {
    const baseSlug = slugify(name) || `cat-${id}`;
    slug = baseSlug;
    let counter = 1;
    while (
      db.prepare('SELECT id FROM categories WHERE slug = ? AND id != ?').get(slug, id)
    ) {
      slug = `${baseSlug}-${counter++}`;
    }
  }

  db.prepare(
    'UPDATE categories SET name = ?, slug = ?, description = ?, sort_order = ? WHERE id = ?'
  ).run(name, slug, description, sortOrder, id);

  const updated = db
    .prepare('SELECT * FROM categories WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return {
    id: Number(updated.id),
    name: String(updated.name),
    slug: String(updated.slug),
    description: String(updated.description || ''),
    sortOrder: Number(updated.sort_order || 0),
    createdAt: String(updated.created_at || ''),
  };
}

export function deleteCategory(id: number): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM categories WHERE id = ?').run(id);
  return res.changes > 0;
}

// ==================== PRODUCTS ====================

export interface ListProductsOptions {
  includeInactive?: boolean;
  categorySlug?: string;
  categoryId?: number;
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  featuredOnly?: boolean;
  newArrivalsOnly?: boolean;
  bestSellersOnly?: boolean;
  inStockOnly?: boolean;
  sort?: 'newest' | 'price_asc' | 'price_desc';
  limit?: number;
}

export function listProducts(options: ListProductsOptions = {}): Product[] {
  const db = getDb();
  const conditions: string[] = [];
  const params: Array<string | number> = [];

  if (!options.includeInactive) {
    conditions.push('p.is_active = 1');
  }
  if (options.categorySlug && options.categorySlug !== 'all') {
    conditions.push('c.slug = ?');
    params.push(options.categorySlug);
  }
  if (options.categoryId) {
    conditions.push('p.category_id = ?');
    params.push(options.categoryId);
  }
  if (options.search && options.search.trim()) {
    const term = `%${options.search.trim()}%`;
    conditions.push('(p.name LIKE ? OR p.description LIKE ? OR c.name LIKE ?)');
    params.push(term, term, term);
  }
  if (options.minPrice !== undefined && Number.isFinite(options.minPrice)) {
    conditions.push('p.price_lkr >= ?');
    params.push(options.minPrice);
  }
  if (options.maxPrice !== undefined && Number.isFinite(options.maxPrice)) {
    conditions.push('p.price_lkr <= ?');
    params.push(options.maxPrice);
  }
  if (options.featuredOnly) {
    conditions.push('p.is_featured = 1');
  }
  if (options.newArrivalsOnly) {
    conditions.push('p.is_new_arrival = 1');
  }
  if (options.bestSellersOnly) {
    conditions.push('p.is_best_seller = 1');
  }
  if (options.inStockOnly) {
    conditions.push("p.stock_status != 'out_of_stock'");
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  let orderClause = 'ORDER BY p.created_at DESC, p.id DESC';
  if (options.sort === 'price_asc') {
    orderClause = 'ORDER BY p.price_lkr ASC, p.id DESC';
  } else if (options.sort === 'price_desc') {
    orderClause = 'ORDER BY p.price_lkr DESC, p.id DESC';
  }

  const limitClause = options.limit ? `LIMIT ${Math.max(1, Math.min(200, options.limit))}` : '';

  const sql = `
    SELECT p.*, c.name as category_name, c.slug as category_slug
    FROM products p
    LEFT JOIN categories c ON c.id = p.category_id
    ${whereClause}
    ${orderClause}
    ${limitClause}
  `;

  const rows = db.prepare(sql).all(...params) as Array<Record<string, unknown>>;
  return rows.map(mapProductRow);
}

export function getProductById(id: number): Product | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ?`
    )
    .get(id) as Record<string, unknown> | undefined;
  return row ? mapProductRow(row) : null;
}

export function getProductBySlug(slug: string): Product | null {
  const db = getDb();
  const row = db
    .prepare(
      `SELECT p.*, c.name as category_name, c.slug as category_slug
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.slug = ?`
    )
    .get(slug) as Record<string, unknown> | undefined;
  return row ? mapProductRow(row) : null;
}

export interface ProductInput {
  name: string;
  categoryId?: number | null;
  priceLkr: number;
  compareAtPriceLkr?: number | null;
  description?: string;
  images?: string[];
  colors?: ProductColor[];
  variations?: string[];
  stockStatus?: StockStatus;
  stockQuantity?: number;
  isFeatured?: boolean;
  isNewArrival?: boolean;
  isBestSeller?: boolean;
  isActive?: boolean;
}

export function createProduct(input: ProductInput): Product {
  const db = getDb();
  const name = input.name.trim();
  if (!name) throw new Error('Product name is required.');
  if (!Number.isFinite(input.priceLkr) || input.priceLkr < 0) {
    throw new Error('Valid LKR price is required.');
  }

  const baseSlug = slugify(name) || `product-${Date.now()}`;
  let slug = baseSlug;
  let counter = 1;
  while (db.prepare('SELECT id FROM products WHERE slug = ?').get(slug)) {
    slug = `${baseSlug}-${counter++}`;
  }

  const res = db
    .prepare(
      `INSERT INTO products (
        name, slug, category_id, price_lkr, compare_at_price_lkr, description,
        images_json, colors_json, variations_json, stock_status, stock_quantity,
        is_featured, is_new_arrival, is_best_seller, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      name,
      slug,
      input.categoryId ?? null,
      input.priceLkr,
      input.compareAtPriceLkr ?? null,
      (input.description || '').trim(),
      JSON.stringify(input.images || []),
      JSON.stringify(input.colors || []),
      JSON.stringify(input.variations || []),
      input.stockStatus || 'in_stock',
      input.stockQuantity ?? 10,
      input.isFeatured ? 1 : 0,
      input.isNewArrival ? 1 : 0,
      input.isBestSeller ? 1 : 0,
      input.isActive !== false ? 1 : 0
    );

  return getProductById(Number(res.lastInsertRowid))!;
}

export function updateProduct(id: number, input: Partial<ProductInput>): Product | null {
  const db = getDb();
  const existing = getProductById(id);
  if (!existing) return null;

  const name = input.name !== undefined ? input.name.trim() : existing.name;
  if (!name) throw new Error('Product name cannot be empty.');

  let slug = existing.slug;
  if (input.name !== undefined && name !== existing.name) {
    const baseSlug = slugify(name) || `product-${id}`;
    slug = baseSlug;
    let counter = 1;
    while (
      db.prepare('SELECT id FROM products WHERE slug = ? AND id != ?').get(slug, id)
    ) {
      slug = `${baseSlug}-${counter++}`;
    }
  }

  const priceLkr =
    input.priceLkr !== undefined ? Number(input.priceLkr) : existing.priceLkr;
  const compareAtPriceLkr =
    input.compareAtPriceLkr !== undefined
      ? input.compareAtPriceLkr
      : existing.compareAtPriceLkr;

  db.prepare(
    `UPDATE products SET
      name = ?,
      slug = ?,
      category_id = ?,
      price_lkr = ?,
      compare_at_price_lkr = ?,
      description = ?,
      images_json = ?,
      colors_json = ?,
      variations_json = ?,
      stock_status = ?,
      stock_quantity = ?,
      is_featured = ?,
      is_new_arrival = ?,
      is_best_seller = ?,
      is_active = ?,
      updated_at = datetime('now')
    WHERE id = ?`
  ).run(
    name,
    slug,
    input.categoryId !== undefined ? input.categoryId : existing.categoryId,
    priceLkr,
    compareAtPriceLkr,
    input.description !== undefined ? input.description.trim() : existing.description,
    JSON.stringify(input.images !== undefined ? input.images : existing.images),
    JSON.stringify(input.colors !== undefined ? input.colors : existing.colors),
    JSON.stringify(
      input.variations !== undefined ? input.variations : existing.variations
    ),
    input.stockStatus !== undefined ? input.stockStatus : existing.stockStatus,
    input.stockQuantity !== undefined ? input.stockQuantity : existing.stockQuantity,
    (input.isFeatured !== undefined ? input.isFeatured : existing.isFeatured) ? 1 : 0,
    (input.isNewArrival !== undefined ? input.isNewArrival : existing.isNewArrival)
      ? 1
      : 0,
    (input.isBestSeller !== undefined ? input.isBestSeller : existing.isBestSeller)
      ? 1
      : 0,
    (input.isActive !== undefined ? input.isActive : existing.isActive) ? 1 : 0,
    id
  );

  return getProductById(id);
}

export function deleteProduct(id: number): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM products WHERE id = ?').run(id);
  return res.changes > 0;
}

// ==================== SPECIAL OFFERS ====================

function mapOfferRow(row: Record<string, unknown>): SpecialOffer {
  return {
    id: Number(row.id),
    title: String(row.title || ''),
    subtitle: String(row.subtitle || ''),
    badgeText: String(row.badge_text || ''),
    discountLabel: String(row.discount_label || ''),
    promoCode: String(row.promo_code || ''),
    ctaLabel: String(row.cta_label || 'Shop Offer'),
    ctaLink: String(row.cta_link || '/shop'),
    bannerImage: String(row.banner_image || ''),
    productId:
      row.product_id !== null && row.product_id !== undefined
        ? Number(row.product_id)
        : null,
    isActive: Boolean(row.is_active),
    startsAt: String(row.starts_at || ''),
    endsAt: String(row.ends_at || ''),
    createdAt: String(row.created_at || ''),
  };
}

export function listSpecialOffers(includeInactive = false): SpecialOffer[] {
  const db = getDb();
  const where = includeInactive ? '' : 'WHERE is_active = 1';
  const rows = db
    .prepare(`SELECT * FROM special_offers ${where} ORDER BY created_at DESC, id DESC`)
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapOfferRow);
}

export interface SpecialOfferInput {
  title: string;
  subtitle?: string;
  badgeText?: string;
  discountLabel?: string;
  promoCode?: string;
  ctaLabel?: string;
  ctaLink?: string;
  bannerImage?: string;
  productId?: number | null;
  isActive?: boolean;
  startsAt?: string;
  endsAt?: string;
}

export function createSpecialOffer(input: SpecialOfferInput): SpecialOffer {
  const db = getDb();
  const title = input.title.trim();
  if (!title) throw new Error('Offer title is required.');

  const res = db
    .prepare(
      `INSERT INTO special_offers (
        title, subtitle, badge_text, discount_label, promo_code,
        cta_label, cta_link, banner_image, product_id, is_active, starts_at, ends_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
    )
    .run(
      title,
      (input.subtitle || '').trim(),
      (input.badgeText || '').trim(),
      (input.discountLabel || '').trim(),
      (input.promoCode || '').trim(),
      (input.ctaLabel || 'Shop Offer').trim(),
      (input.ctaLink || '/shop').trim(),
      (input.bannerImage || '').trim(),
      input.productId ?? null,
      input.isActive !== false ? 1 : 0,
      (input.startsAt || '').trim(),
      (input.endsAt || '').trim()
    );

  const row = db
    .prepare('SELECT * FROM special_offers WHERE id = ?')
    .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
  return mapOfferRow(row);
}

export function updateSpecialOffer(
  id: number,
  input: Partial<SpecialOfferInput>
): SpecialOffer | null {
  const db = getDb();
  const existing = db
    .prepare('SELECT * FROM special_offers WHERE id = ?')
    .get(id) as Record<string, unknown> | undefined;
  if (!existing) return null;

  const current = mapOfferRow(existing);
  const title = input.title !== undefined ? input.title.trim() : current.title;
  if (!title) throw new Error('Offer title cannot be empty.');

  db.prepare(
    `UPDATE special_offers SET
      title = ?,
      subtitle = ?,
      badge_text = ?,
      discount_label = ?,
      promo_code = ?,
      cta_label = ?,
      cta_link = ?,
      banner_image = ?,
      product_id = ?,
      is_active = ?,
      starts_at = ?,
      ends_at = ?
    WHERE id = ?`
  ).run(
    title,
    input.subtitle !== undefined ? input.subtitle.trim() : current.subtitle,
    input.badgeText !== undefined ? input.badgeText.trim() : current.badgeText,
    input.discountLabel !== undefined
      ? input.discountLabel.trim()
      : current.discountLabel,
    input.promoCode !== undefined ? input.promoCode.trim() : current.promoCode,
    input.ctaLabel !== undefined ? input.ctaLabel.trim() : current.ctaLabel,
    input.ctaLink !== undefined ? input.ctaLink.trim() : current.ctaLink,
    input.bannerImage !== undefined ? input.bannerImage.trim() : current.bannerImage,
    input.productId !== undefined ? input.productId : current.productId,
    (input.isActive !== undefined ? input.isActive : current.isActive) ? 1 : 0,
    input.startsAt !== undefined ? input.startsAt.trim() : current.startsAt,
    input.endsAt !== undefined ? input.endsAt.trim() : current.endsAt,
    id
  );

  const row = db
    .prepare('SELECT * FROM special_offers WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapOfferRow(row);
}

export function deleteSpecialOffer(id: number): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM special_offers WHERE id = ?').run(id);
  return res.changes > 0;
}

// ==================== ORDERS ====================

function mapOrderRow(row: Record<string, unknown>): Order {
  return {
    id: Number(row.id),
    orderCode: String(row.order_code || ''),
    customerName: String(row.customer_name || ''),
    customerPhone: String(row.customer_phone || ''),
    deliveryAddress: String(row.delivery_address || ''),
    city: String(row.city || ''),
    district: String(row.district || ''),
    notes: String(row.notes || ''),
    items: safeJsonParse<OrderItem[]>(row.items_json as string, []),
    subtotalLkr: Number(row.subtotal_lkr || 0),
    deliveryFeeLkr: Number(row.delivery_fee_lkr || 0),
    totalLkr: Number(row.total_lkr || 0),
    status: (row.status as OrderStatus) || 'pending',
    whatsappMessage: String(row.whatsapp_message || ''),
    createdAt: String(row.created_at || ''),
  };
}

export function listOrders(): Order[] {
  const db = getDb();
  const rows = db
    .prepare('SELECT * FROM orders ORDER BY created_at DESC, id DESC')
    .all() as Array<Record<string, unknown>>;
  return rows.map(mapOrderRow);
}

export interface CreateOrderInput {
  orderCode: string;
  customerName: string;
  customerPhone: string;
  deliveryAddress: string;
  city?: string;
  district?: string;
  notes?: string;
  items: OrderItem[];
  subtotalLkr: number;
  deliveryFeeLkr: number;
  totalLkr: number;
  whatsappMessage: string;
}

export function createOrder(input: CreateOrderInput): Order {
  const db = getDb();
  const res = db
    .prepare(
      `INSERT INTO orders (
        order_code, customer_name, customer_phone, delivery_address,
        city, district, notes, items_json, subtotal_lkr, delivery_fee_lkr,
        total_lkr, status, whatsapp_message
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?)`
    )
    .run(
      input.orderCode,
      input.customerName.trim(),
      input.customerPhone.trim(),
      input.deliveryAddress.trim(),
      (input.city || '').trim(),
      (input.district || '').trim(),
      (input.notes || '').trim(),
      JSON.stringify(input.items),
      input.subtotalLkr,
      input.deliveryFeeLkr,
      input.totalLkr,
      input.whatsappMessage
    );

  const row = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(Number(res.lastInsertRowid)) as Record<string, unknown>;
  return mapOrderRow(row);
}

export function updateOrderStatus(id: number, status: OrderStatus): Order | null {
  const db = getDb();
  const res = db.prepare('UPDATE orders SET status = ? WHERE id = ?').run(status, id);
  if (res.changes === 0) return null;
  const row = db
    .prepare('SELECT * FROM orders WHERE id = ?')
    .get(id) as Record<string, unknown>;
  return mapOrderRow(row);
}

export function deleteOrder(id: number): boolean {
  const db = getDb();
  const res = db.prepare('DELETE FROM orders WHERE id = ?').run(id);
  return res.changes > 0;
}

// ==================== STORE SETTINGS ====================

export function getStoreSettings(): StoreSettings {
  const db = getDb();
  const rows = db
    .prepare('SELECT key, value FROM store_settings')
    .all() as Array<{ key: string; value: string }>;

  const map: Record<string, string> = { ...DEFAULT_SETTINGS };
  for (const row of rows) {
    map[row.key] = row.value;
  }

  return {
    businessName: map.businessName,
    tagline: map.tagline,
    welcomeTitle: map.welcomeTitle,
    welcomeMessage: map.welcomeMessage,
    heroBadge: map.heroBadge,
    heroTitle: map.heroTitle,
    heroSubtitle: map.heroSubtitle,
    whatsappNumber: map.whatsappNumber,
    whatsappDisplay: map.whatsappDisplay,
    email: map.email,
    address: map.address,
    businessHours: map.businessHours,
    deliveryInfo: map.deliveryInfo,
    deliveryFeeLkr: Number(map.deliveryFeeLkr || 0) || 0,
    facebookUrl: map.facebookUrl,
    tiktokUrl: map.tiktokUrl,
    instagramUrl: map.instagramUrl,
    announcementBar: map.announcementBar,
  };
}

export function updateStoreSettings(patch: Partial<StoreSettings>): StoreSettings {
  const db = getDb();
  const stmt = db.prepare(
    'INSERT OR REPLACE INTO store_settings (key, value) VALUES (?, ?)'
  );
  for (const [key, val] of Object.entries(patch)) {
    if (val !== undefined && key in DEFAULT_SETTINGS) {
      stmt.run(key, String(val));
    }
  }
  return getStoreSettings();
}
