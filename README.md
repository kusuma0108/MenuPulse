# MenuPulse — Smart Restaurant Ordering, POS & Kitchen Management Platform

**MenuPulse** is a full-stack hospitality SaaS, contactless QR ordering, Point of Sale (POS), and Kitchen Display System (KDS) built for cafes, restaurants, bakeries, and cloud kitchens.

It connects three synchronized experiences over a persistent **SQLite** database (`node:sqlite`) and **Server-Sent Events (SSE)**:

1. **Public SaaS Landing Page (`/`)** — Product overview, interactive smart pairing spotlight, and staff/owner sign-in.
2. **Customer QR Digital Menu (`/menu?table=N`)** — Mobile-first ordering with table detection, live availability, dish customisations, contextual meal combos, UPI (simulated test mode) / Counter / WhatsApp checkout, table reservations, order tracking, and printable/viewable guest bills.
3. **Protected Staff & Owner Workspace (`/dashboard`)** — Role-based access control across POS Terminal, Kitchen Display (KOT workflow), Menu Management, Smart Recommendations & Combos, Table QR Code Generator (`Tables 01–15`), Owner-only Revenue Overview & Sales Reports, and classic thermal-style bill printing.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Tailwind CSS v4, Framer Motion, Recharts, Lucide Icons, `qrcode`
- **Backend & Database:** Node.js HTTP server (`server/index.mjs`), SQLite via built-in `node:sqlite` (`server/db.mjs`), Server-Sent Events (`/api/events`)
- **Build & Tooling:** Vite 6

---

## Prerequisites

- **Node.js `v22.5+`** (verified on **Node `v24.11.0`**; required for built-in `node:sqlite`)
- **npm**

---

## Quick Setup & Run

1. **Clone the repository**

   ```bash
   git clone https://github.com/kusuma0108/MenuPulse.git
   cd MenuPulse
   ```

2. **Install dependencies**

   ```bash
   npm install
   ```

3. **Start the full-stack application (API + Frontend)**

   ```bash
   npm run dev
   ```

   This runs `scripts/dev.mjs`, starting:
   - **SQLite API + SSE Server:** `http://127.0.0.1:3001`
   - **Vite Frontend (with `/api` proxy):** `http://localhost:5173/` (and your local Wi-Fi LAN IP, e.g., `http://10.x.x.x:5173/`)

> On first boot, `server/db.mjs` automatically creates `server/menupulse.db` with 15 dining tables, menu categories, dishes, combos, recommendation rules, and staff accounts—starting cleanly with **0 orders and ₹0 revenue**.

---

## Application Routes & Staff Accounts

- **Landing Page:** `http://localhost:5173/`
- **Customer QR Menu (Table 4 example):** `http://localhost:5173/menu?table=4`
- **Staff / Owner POS & Dashboard:** `http://localhost:5173/dashboard`

### Demo Staff Credentials (RBAC)

| Role | Email | Passcode | Access Scope |
| :--- | :--- | :--- | :--- |
| **Owner** | `owner@thegreentable.in` | `2026` | Full access including Revenue Overview, Sales & Revenue, Table QRs & Settings |
| **Manager** | `manager@thegreentable.in` | `2026` | POS Terminal, Kitchen Display, Menu, Categories, Combos, Recommendations, Reservations, Reviews |
| **Cashier** | `cashier@thegreentable.in` | `2026` | POS Terminal, All Orders, Billing & Payments, Reservations |
| **Kitchen Staff** | `kitchen@thegreentable.in` | `2026` | Kitchen Display System (KOT status updates) & Menu Availability |

*(Customer `/menu` routes contain no links or access to `/dashboard`.)*

---

## Testing Table QR Codes from a Mobile Phone

- The QR generator under **Table QRs & Settings** automatically resolves your PC's Wi-Fi IPv4 address (via `getLanOrigin` in `server/index.mjs`) instead of `localhost`, so mobile phones on the same Wi-Fi can open `/menu?table=N`.
- Make sure your **phone and PC are on the same Wi-Fi network**, and allow Node.js / port `5173` on Private networks in Windows Firewall if prompted.
- To test outside your local Wi-Fi (e.g., over cellular data), paste your public tunnel/domain URL into the **Mobile QR Base URL** field inside **Table QRs & Settings**.

---

## Environment Variables (Optional)

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `MENUPULSE_API_PORT` | `3001` | Port for the Node SQLite API & SSE server |
| `MENUPULSE_FRONTEND_PORT` | `5173` | Frontend port used when auto-building LAN QR URLs |
| `MENUPULSE_TOKEN_SECRET` | Auto-generated in `server/.token-secret` | HMAC-SHA256 secret for signing staff auth tokens |

---

## Scripts & Testing

- **Start API + Vite together:**
  ```bash
  npm run dev
  ```
- **Start backend only:**
  ```bash
  npm run server
  ```
- **Start Vite frontend only:**
  ```bash
  npm run dev:client
  ```
- **Type-check & build production bundle:**
  ```bash
  npm run build
  ```
- **Run automated E2E API, security & POS/KDS workflow tests:**
  ```bash
  node scripts/test-e2e.mjs
  ```

---

## Project Structure

```text
MenuPlus/
├── public/
│   ├── images/              # Optimized restaurant & dish photography
│   ├── robots.txt
│   └── sitemap.xml
├── scripts/
│   ├── dev.mjs              # Launches Node API + Vite dev server together
│   └── test-e2e.mjs         # End-to-end API, RBAC, security & POS/KDS tests
├── server/
│   ├── db.mjs               # SQLite schema, indexes, scrypt hashing & seed catalog
│   └── index.mjs            # REST API, RBAC auth, rate limiter, SSE broadcast
├── src/
│   ├── components/
│   │   ├── customer/        # Customisation modal, cart/UPI/WhatsApp drawer, reservations, orders, feedback
│   │   ├── dashboard/       # POS terminal, KDS, revenue overview, menu/combo/rec editors, QR settings
│   │   ├── landing/         # Spotlight pairing widget, analytics preview, sign-in modal
│   │   └── shared/          # Classic printable bill modal, pulse logo, confirm dialog, toasts
│   ├── data/                # Empty-zero fallback state structure
│   ├── pages/               # LandingPage, CustomerMenuPage, OwnerDashboardPage
│   ├── services/            # API client, auth helper, QR builder, simulated UPI & WhatsApp formatters
│   ├── store/               # MenuPulseContext (API hydration + SSE real-time sync)
│   └── types/               # TypeScript domain models
├── index.html
├── package.json
└── vite.config.ts
```

---

## Notes on External Integrations

- **UPI Payments:** Uses a clearly labeled **Simulated Test Flow** (`TEST-UPI-...`) for demonstration; integrate a live merchant gateway (e.g., Razorpay, PhonePe, Stripe) in `src/services/paymentService.ts` and `server/index.mjs` before accepting real transactions.
- **WhatsApp Ordering:** Formats itemized table orders into a `wa.me` deep link via `src/services/whatsappService.ts`.
