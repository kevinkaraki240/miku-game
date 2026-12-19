# Miku Game

![CI](https://github.com/kevinkaraki240/miku-game/actions/workflows/ci.yml/badge.svg)

A game store web app (Steam, PS4, PS5) built as a personal learning project.
**All payments, prices and game keys are simulated. No real money or keys are involved.**

**Live demo:** https://miku-game-seven.vercel.app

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

## Tech stack

| Area | Tools |
|---|---|
| Framework | Next.js 16 (App Router), React 19 |
| Styling and animation | Tailwind CSS 4, Framer Motion |
| Database | PostgreSQL (Neon) with Prisma 6 |
| Auth | JWT (jose), bcryptjs, httpOnly cookies |
| Validation | Zod |
| Other | qrcode (transfer QR), RAWG API (game data) |
| Testing | Vitest |
| Hosting | Vercel |

## Project structure

```
app/          Pages and API route handlers (app/api/...)
components/   UI components (components/admin for the dashboard)
lib/          Business logic: pricing, orders, payments, cart, auth
prisma/       Schema, migrations, seed
scripts/      Maintenance scripts (create admin, import games from RAWG)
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

### Environment variables

| Name | Purpose |
|---|---|
| `DATABASE_URL` | PostgreSQL connection string (pooled) |
| `DATABASE_URL_UNPOOLED` | Direct connection string, used by Prisma migrations |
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
| `npm run seed` | Fill the database with sample data |
| `npm run import:rawg` | Import games from the RAWG API |
| `npm run create:admin` | Create an admin account |

## Notes

Game data comes from [RAWG](https://rawg.io). Steam and PlayStation names and marks belong to their owners.
This project is not affiliated with Valve, Sony or Crypton.

## Tóm tắt tiếng Việt

Miku Game là sàn thương mại điện tử game (Steam, PS4, PS5) làm để học tập. Mọi giao dịch, giá bán và key game đều là giả lập.
Công nghệ: Next.js, React, Tailwind CSS, Prisma, PostgreSQL (Neon), Zod, Vitest. Cách chạy trên máy nằm ở mục "Getting started".