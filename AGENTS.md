# AGENTS.md

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Project Overview: QR Instant Purchase Web Service (`qr-shop`)

- **Goal**: Sellers register products (image, title, price, stock) to auto-generate a QR code (`/buy/[productId]`), and buyers scan it on mobile to pay immediately without login via Toss Payments.
- **Tech Stack**: Next.js (App Router, TypeScript), Tailwind CSS, Supabase (Auth, PostgreSQL, Storage), `qrcode.react`, `@tosspayments/tosspayments-sdk` (Toss Payments V2).

## Commands

- `npm run dev`: Start development server
- `npm run build`: Production build (run before finishing major tasks to verify types and Suspense boundaries)
- `npm run lint`: Run ESLint

## Architecture & Directory Rules

- Use `@/*` import alias for cross-folder imports (`@/components/...`, `@/lib/...`).
- Keep buyer pages (`src/app/buy/**`) strictly mobile-first (`max-w-md mx-auto`) and publicly accessible without authentication.
- Protect seller routes (`src/app/dashboard/**`) using Supabase Auth session checks.
- Store product images in the Supabase public bucket named `product-images` using the path `${user.id}/${crypto.randomUUID()}` to satisfy Storage RLS policies.

## Critical Security & Business Logic Rules (DO NOT VIOLATE)

1. **Secret Key Isolation**:
   - NEVER import or expose `SUPABASE_SERVICE_ROLE_KEY` or `TOSS_SECRET_KEY` in Client Components (`'use client'`) or `NEXT_PUBLIC_*` variables.
   - Use them ONLY inside server-side route handlers (`src/app/api/**`).
2. **Toss Payments V2 Integration Flow**:
   - Client side (`src/app/buy/[productId]/page.tsx`): Initialize `@tosspayments/tosspayments-sdk` with `NEXT_PUBLIC_TOSS_CLIENT_KEY` and `ANONYMOUS` customerKey, redirecting to `/buy/success` and `/buy/fail`.
   - Callback page (`src/app/buy/success/page.tsx`): Wrap `useSearchParams()` inside `<Suspense>` to avoid Next.js production build errors, then POST `paymentKey`, `orderId`, `amount`, `productId`, and `quantity` to `/api/payment/complete`.
   - Server API (`src/app/api/payment/complete/route.ts`): Verify `amount === product.price * quantity` from DB, call Toss Payments confirm API (`https://api.tosspayments.com/v1/payments/confirm`) with Basic Auth (`base64(TOSS_SECRET_KEY + ':')`), and verify `tossData.status === 'DONE'` and `tossData.totalAmount === expectedAmount`.
3. **Atomic Stock Decrement & Auto-Cancel**:
   - NEVER update `products.stock` via standard client/server `UPDATE` queries. Always call the PostgreSQL RPC `decrement_stock(p_id, qty)` inside `/api/payment/complete`.
   - If `decrement_stock` returns `false` after Toss Payments confirms payment (race condition sold-out), immediately call Toss Payments cancel API (`https://api.tosspayments.com/v1/payments/${paymentKey}/cancel`) to refund the buyer.
4. **Idempotency**:
   - Check `orders.payment_id` (which stores Toss `orderId`, `UNIQUE`) before calling the Toss confirm API or decrementing stock so duplicate redirects/reloads do not double-charge or double-decrement.
5. **Client Hydration Safety**:
   - Generate `buyUrl` with `window.location.origin` inside `useEffect` in `src/components/ProductQR.tsx` to prevent SSR hydration mismatches.

## Database Schema Reference

- `products`: `id` (UUID), `seller_id` (UUID), `title` (TEXT), `price` (INT >= 0), `stock` (INT >= 0), `image_url` (TEXT), `created_at` (TIMESTAMPTZ)
- `orders`: `id` (UUID), `product_id` (UUID), `quantity` (INT > 0), `total_price` (INT), `payment_id` (TEXT UNIQUE, stores Toss `orderId`), `status` (TEXT), `created_at` (TIMESTAMPTZ)
- RPC: `decrement_stock(p_id UUID, qty INTEGER) RETURNS BOOLEAN`

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
