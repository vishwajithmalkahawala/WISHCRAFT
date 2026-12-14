# Wishcraft — Sri Lanka Online Retail Platform

A modern, responsive e-commerce storefront and no-code Admin Dashboard built for **Wishcraft (Sri Lanka)** using Next.js, TypeScript, Tailwind CSS, SQLite (`node:sqlite`), and Sharp image optimization.

## Key Features

- **Luxury Minimalist Design**: Obsidian black, warm ivory, and champagne gold aesthetic tailored for desktop, tablet, and mobile shoppers.
- **LKR Pricing & Sri Lankan Localization**: All prices formatted in Sri Lankan Rupees (`LKR`), with support for all 25 Sri Lankan districts at checkout.
- **Direct WhatsApp Ordering**:
  - Shopping Cart with automatic LKR subtotal and delivery calculation.
  - One-click WhatsApp checkout generating an itemized message (product names, colors/variations, quantities, LKR prices, customer name, delivery address, and total).
  - Express "Order via WhatsApp" button directly on Product Details pages.
- **Full Admin Dashboard (`/admin`)**:
  - First-time owner account creation + secure `HttpOnly` signed cookie authentication.
  - Add, edit, and delete products with multiple WebP-optimized image uploads, colors, variations, LKR pricing, and stock availability (`In Stock`, `Limited Stock`, `Out of Stock`).
  - Manage categories, special offers, customer orders, and all store/contact/social settings without editing code.

## Running Locally

```powershell
# Development server
npm.cmd run dev

# Production build & start
npm.cmd run build
npm.cmd run start
```

Open `http://localhost:3000` for the storefront and `http://localhost:3000/admin` for the owner dashboard.

## Database & Uploads

- SQLite database is stored locally at `data/wishcraft.db`.
- Uploaded product and offer images are automatically optimized to WebP and stored in `data/uploads/`.
