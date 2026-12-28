# Miku Game

![CI](https://github.com/kevinkaraki240/miku-game/actions/workflows/ci.yml/badge.svg)

A game store web app (Steam, PS4, PS5) built as a personal learning project.
**All payments, prices and game keys are simulated. No real money or keys are involved.**

**Live demo:** https://miku-game-seven.vercel.app

<p align="center">
  <img src="docs/home.jpg" alt="Home page with hero banner, flash sale and upcoming games" width="49%">
  <img src="docs/game.jpg" alt="Game detail page with editions, price and buy panel" width="49%">
</p>
<p align="center">
  <img src="docs/admin.png" alt="Admin dashboard with revenue, orders and best sellers" width="98%">
</p>

## Features

**Storefront**
- Dynamic home page: banner, flash sale with countdown, 3D-tilt game cards
- Catalog with filters (platform, genre, price), search suggestions and pagination
- Game detail page with per-platform price comparison and image gallery

**Accounts and cart**
- Sign up and log in (JWT stored in an httpOnly cookie)
- Cart, discount codes, wishlist

**Checkout (simulated)**
- Payment methods: bank-transfer QR with admin approval, MoMo, ZaloPay, VNPay, card, PayPal, internal wallet
- Keys are held for 15 minutes, double-selling is prevented, keys are delivered automatically, refunds are supported

**Admin dashboard**
- Revenue, orders (approve, reject, refund), key inventory, prices and flash sales

**Live updates**
- Order status and the admin dashboard update in real time without reloading (Server-Sent Events)

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Styling and animation | Tailwind CSS 4, Framer Motion |
| Database | PostgreSQL (Neon) with Prisma 6 |
| Auth | JWT (jose), bcryptjs, httpOnly cookies |
| Validation | Zod |
| Other | qrcode (transfer QR), RAWG API (game data) |
| Testing and CI | Vitest, ESLint, GitHub Actions |
| Hosting | Vercel |

## Real-time order updates

Order status changes appear without reloading the page: a customer on the checkout page sees the order flip to *Paid* as soon as an admin approves it, and the admin orders list and dashboard refresh when a new order arrives.

```mermaid
sequenceDiagram
  participant B as Browser (EventSource)
  participant S as Stream route
  participant D as Postgres
  B->>S: open stream (auth cookie)
  loop every 2s, up to 25s
    S->>D: read order status / counts
    D-->>S: current value
    S-->>B: event init / change (only when the value changed)
  end
  S-->>B: event bye (connection closes)
  B->>S: EventSource reconnects automatically
```

- `GET /api/orders/[id]/stream`: owner or admin only (404 otherwise, so other people's order IDs are not revealed).
- `GET /api/admin/orders/stream`: admin only.
- The stream only signals *that* something changed; the client then calls the existing JSON API, so no API shape changed. Code: `lib/sse.js`, `lib/useEventStream.js`.

**Why SSE with a short DB check instead of WebSockets?** Vercel runs short-lived serverless functions that don't share memory, so WebSockets and an in-memory event bus are not an option, and Postgres `LISTEN/NOTIFY` doesn't fit pooled serverless connections. The trade-off is about 2 s of latency and one small query every 2 s per open stream. To scale further, only the `read` function passed to `changeStream` would be swapped for a pub/sub subscription (e.g. Redis); the hook and components stay the same.

## Key design decisions

- **No overselling of keys.** Checkout runs in one database transaction: it picks available keys and marks them `RESERVED` with an update guarded by `status: 'AVAILABLE'`. If another buyer took a key in between, the update count doesn't match and the order fails with 409 instead of selling the same key twice.
- **Time-limited holds.** Pending orders expire after a configurable TTL and their keys return to stock (expired orders are swept when new orders are created). Orders waiting for admin approval don't expire.
- **Money in whole VND.** Amounts are stored as integers (`*Vnd` columns), so there is no floating-point rounding.
- **Payments are simulated.** There is a mock gateway and a bank-transfer QR flow with manual admin approval; no real money moves.

## Security

- Passwords are hashed with bcrypt. Sessions are signed JWTs (`jose`) in `httpOnly`, `sameSite=lax` cookies (`secure` in production).
- Roles are checked on the server (`requireAdmin`); admin API routes return 403 to normal users.
- Private pages (`/cart`, `/account`, `/wishlist`, `/checkout/*`, `/admin`) redirect guests to `/login` on the server (`lib/guard.js`), and `/admin` also redirects non-admin users. These routes are marked `noindex`. The API routes stay the source of truth for authorization.
- Security headers (`X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`) are set in `next.config.mjs`.
- Games with a future release date cannot be added to a cart or ordered: the cart API rejects them and checkout checks again.
- Request bodies are validated with Zod.
- `safeNext` blocks open redirects after login (`//evil.com`, absolute URLs, backslashes).
- Sensitive endpoints can use a rate limiter (`lib/rateLimit.js`). It is in-memory, so on serverless it is per instance and best-effort; strict limits would need a shared store such as Redis.
- No secrets in the repository: `.env` is git-ignored and `.env.example` contains placeholders only.

## Testing and CI

- 114 unit tests with Vitest, covering pricing and coupons, order creation and key reservation (including the race-condition and not-enough-keys paths), stale-order expiry, the rate limiter, `safeNext`, the SSE stream, the server-side route guard, the unreleased-game rule, the memo cache, the admin approve/reject/refund flows (state checks, key status changes, points and wallet), the hidden-game rules (excluded from lists, search, sitemap and checkout), the daily maintenance job (flash sale renewal, cron authorization), and the SEO routes (robots, sitemap, security headers). Prisma is mocked, so the suite runs in under a second and needs no database.
- GitHub Actions runs `prisma validate`, ESLint and the tests on every push and pull request. Changes land through pull requests.

```bash
npm test
npm run lint
```

## Performance

- Serverless functions run in the same region as the database: `vercel.json` pins `sin1` and the Neon database is in Singapore. Measured with `curl` from Vietnam, this took the home page from about 2.2 s to about 0.3 to 0.6 s, and `/api/games` from about 4.4 s to about 0.2 to 0.6 s.
- Server response time of the dynamic pages is about 110 to 125 ms at the median (time to first byte after the TLS handshake), against about 40 ms for a static file.
- The home page data and the genre list are cached in memory for 60 s and 10 min (`lib/memo.js`, production only). The cache is per serverless instance, so it mainly reduces database load rather than latency.

## Project structure

```
app/          Pages and API route handlers (app/api/...)
components/   UI components (components/admin for the dashboard)
lib/          Business logic: pricing, orders, payments, cart, auth
prisma/       Schema, migrations, seed
scripts/      Maintenance scripts (create admin, import games from RAWG, flash sale, cleanup)
tests/        Unit tests
```

## Getting started

Requirements: Node.js 20+ and a PostgreSQL database (a free Neon project works).

```bash
npm install
cp .env.example .env     # on Windows PowerShell: Copy-Item .env.example .env
# fill in the values in .env (see the table below)
npx prisma migrate dev
npm run seed
npm run import:rawg      # optional: import real game data
npm run dev
```

Open http://localhost:3000.

> **Note:** `npm run seed` creates sample games (developer "Studio Mẫu") with random release dates. Run it on an empty development database only, never on one that holds real data. To remove those samples later: `node scripts/remove-samples.js`.

### Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (pooled) |
| `DATABASE_URL_UNPOOLED` | Direct connection string, used by Prisma migrations |
| `CRON_SECRET` | Protects `/api/cron/maintenance`. Vercel Cron sends it as a bearer token; without it the route always answers 401 |
| `JWT_SECRET` | Long random string used to sign login tokens |
| `WEBHOOK_SECRET` | Secret used to verify calls from the simulated payment gateway |
| `RAWG_API_KEY` | API key from https://rawg.io/apidocs |

Generate a secret with:

```bash
node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"
```

### Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Start the dev server |
| `npm run build` / `npm start` | Production build and server |
| `npm test` | Run the unit tests |
| `npm run lint` | Run ESLint |
| `npm run seed` | Fill the database with sample data |
| `npm run import:rawg` | Import games from the RAWG API |
| `npm run create:admin` | Create an admin account |
| `node scripts/set-flash-sale.js` | Preview a 7-day flash sale on the 8 top-rated games. Add `--apply` to save it or `--clear` to remove all discounts |
| `node scripts/import-upcoming.js` | Preview real upcoming games from RAWG. Add `--apply` to import up to 4 |
| `node scripts/remove-samples.js` | Delete sample games (developer "Studio Mẫu") that are not part of any order |
| `node scripts/hide-game.js <id-or-slug> [--apply] [--show]` | Hide (or un-hide) a game without deleting it, so old orders stay intact; dry run unless `--apply` |

## Notes

Game data comes from [RAWG](https://rawg.io). Steam and PlayStation names and marks belong to their owners.
This project is not affiliated with Valve, Sony or Crypton.

The Flash Sale section on the home page is driven by data, not code: it shows games whose discount has not expired, so it hides itself after 7 days until `node scripts/set-flash-sale.js --apply` is run again. In production the home page data is cached in memory for 60 seconds, so a change can take up to a minute to show up.

## Tóm tắt tiếng Việt

Miku Game là sàn thương mại điện tử game (Steam, PS4, PS5) làm để học tập. Mọi giao dịch, giá bán và key game đều là giả lập.
Công nghệ: Next.js, React, Tailwind CSS, Prisma, PostgreSQL (Neon), Zod, Vitest. Cách chạy trên máy nằm ở mục "Getting started".

Lưu ý: `npm run seed` chỉ nên chạy trên database trống dùng để thử, vì nó tạo game mẫu. Mục Flash Sale ở trang chủ là dữ liệu và tự hết hạn sau 7 ngày.