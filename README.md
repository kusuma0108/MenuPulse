# 🍽️ MenuPulse
### Restaurant Ordering, POS & Kitchen Management System

MenuPulse is a full-stack restaurant management application built to make everyday restaurant operations a little easier.

The idea behind this project was to bring customer ordering, restaurant staff operations, and kitchen management into one place instead of having them work as separate systems.

Customers can scan a QR code to browse the menu and place orders, staff can manage orders through a POS dashboard, and kitchen employees can track incoming orders through a dedicated Kitchen Display System.

The application is built using React, TypeScript, Node.js and SQLite, with real-time updates shared across different parts of the system.

---

## ✨ What can you do with MenuPulse?

MenuPulse has three main interfaces, each designed for a different purpose.

### 1. Customer Menu

Customers don't need to download an app or ask for a physical menu. They can simply scan the QR code on their table and start ordering.

Some of the things they can do:

- Browse the restaurant's digital menu.
- Check which dishes are currently available.
- Customise dishes and choose additional toppings or add-ons.
- Explore suggested food combinations.
- Add items to their cart and place orders.
- Choose between simulated UPI checkout, counter ordering or WhatsApp ordering.
- Make table reservations.
- Track their orders.
- View and print their bills.

### 2. POS & Restaurant Dashboard

The dashboard gives restaurant staff a place to manage their daily work.

It includes:

- A POS terminal for handling orders.
- Order management.
- Menu and category management.
- Controls for updating dish availability.
- Food combo and recommendation management.
- QR code generation for 15 dining tables.
- Reservation management.
- Customer review management.
- Bill generation and thermal-style bill printing.

### 3. Kitchen Display System (KDS)

Kitchen staff get their own interface to keep track of incoming orders without having to go through the entire restaurant dashboard.

They can:

- View incoming kitchen orders.
- Follow the Kitchen Order Ticket (KOT) workflow.
- Update order statuses.
- Manage menu availability.

### 4. Owner Dashboard

There are also features specifically for restaurant owners.

Owners can access:

- Revenue overview.
- Sales reports.
- Table QR settings.
- Dashboard settings.
- Other management features.

Access to these sections is restricted based on staff roles.

---

## 🔄 How the application works

All three interfaces communicate with the same backend and SQLite database.

For example, when a customer places an order through the digital menu, it becomes available in the restaurant's order management system. Kitchen staff can then view the order and update its status.

MenuPulse uses Server-Sent Events (SSE) to share updates across the application without requiring users to manually refresh the page.

The main application routes are:

| Page | Route | Description |
|---|---|---|
| Landing Page | `/` | Introduces MenuPulse and provides staff sign-in |
| Customer Menu | `/menu?table=N` | Digital menu and customer ordering |
| Dashboard | `/dashboard` | POS, kitchen, menu and restaurant management |

---

## 📸 Screenshots

Here are some screenshots of the application.

*Add your actual screenshots to the `screenshots` folder and update the image paths below.*

### Landing Page
![Landing Page](screenshots/landing-page.png)

### Customer Digital Menu
![Customer Menu](screenshots/customer-menu.png)

### Food Customisation
![Food Customisation](screenshots/food-customisation.png)

### Checkout
![Checkout](screenshots/checkout.png)

### POS Dashboard
![POS Dashboard](screenshots/pos-dashboard.png)

### Kitchen Display System
![Kitchen Display](screenshots/kitchen-display.png)

### Revenue Dashboard
![Revenue Dashboard](screenshots/revenue-dashboard.png)

---

## 🛠️ Technologies Used

Here's a breakdown of the technologies used to build the project.

**Frontend**
- React 19
- TypeScript
- Tailwind CSS v4
- Framer Motion
- Recharts
- Lucide Icons
- QRCode

**Backend & Database**
- Node.js
- Native Node.js HTTP server
- SQLite (`node:sqlite`)
- REST API
- Server-Sent Events (SSE)

**Development Tools**
- Vite 6
- npm

---

## 💻 Running the Project Locally

Want to explore the application or run it on your own machine? Follow these steps.

### Requirements

Make sure you have:

- Node.js `v22.5` or later.
- npm.

The project has been tested with Node.js `v24.11.0`.

### Step 1: Clone the repository

```bash
git clone https://github.com/kusuma0108/MenuPulse.git
```

### Step 2: Open the project folder

```bash
cd MenuPulse
```

### Step 3: Install dependencies

```bash
npm install
```

### Step 4: Start the application

```bash
npm run dev
```

This starts both the backend server and the frontend development server.

Once everything is running, open:

- **Frontend:** http://localhost:5173
- **Backend API:** http://127.0.0.1:3001

On the first run, MenuPulse automatically creates an SQLite database at `server/menupulse.db`.

It also adds some initial data so you can explore the application straight away, including:

- 15 dining tables.
- Menu categories and sample dishes.
- Food combos.
- Recommendation rules.
- Demo staff accounts.

The database starts with no orders and ₹0 revenue, so you can test the ordering workflow from scratch.

---

## 🔐 Demo Login Credentials

MenuPulse has role-based access control, which means different employees get access to different parts of the dashboard.

You can use the following accounts to explore the different roles.

| Role | Email | Password | Access |
|---|---|---|---|
| Owner | `owner@thegreentable.in` | `2026` | Full dashboard access |
| Manager | `manager@thegreentable.in` | `2026` | POS, Kitchen, Menu, Combos, Reservations and Reviews |
| Cashier | `cashier@thegreentable.in` | `2026` | POS, Orders, Billing, Payments and Reservations |
| Kitchen Staff | `kitchen@thegreentable.in` | `2026` | Kitchen Display and Menu Availability |

The Owner account has access to revenue reports and administrative settings, while other accounts have more limited permissions.

These are demonstration credentials. They should be replaced with proper production credentials before deploying the application for real-world use.

---

## 📱 Testing QR Codes on Your Phone

You can also test the table QR codes using your mobile phone.

Here's how:

1. Start MenuPulse on your computer.
2. Open the dashboard.
3. Go to **Table QRs & Settings**.
4. Generate a QR code for any table.
5. Scan it using your phone.

The application automatically detects your computer's local Wi-Fi IPv4 address instead of using `localhost`. This allows other devices on the same network to access the customer menu.

A few things to keep in mind:

- Your phone and computer must be connected to the same Wi-Fi network.
- You may need to allow Node.js and port `5173` through Windows Firewall.
- To test using mobile data or another network, configure a public tunnel or deployed domain URL in the Mobile QR Base URL field.

---

## ⚙️ Environment Variables

The application supports the following environment variables:

| Variable | Default Value | Purpose |
|---|---|---|
| `MENUPULSE_API_PORT` | `3001` | Backend API and SSE server port |
| `MENUPULSE_FRONTEND_PORT` | `5173` | Frontend port used for LAN QR URLs |
| `MENUPULSE_TOKEN_SECRET` | Auto-generated | Secret used for signing authentication tokens |

The authentication secret is automatically generated and stored in `server/.token-secret` if one isn't provided.

Keep secrets, database credentials and `.env` files out of your public repository.

---

## 🧪 Useful Commands

Here are the commands available in the project:

| Command | What it does |
|---|---|
| `npm run dev` | Starts both frontend and backend |
| `npm run server` | Starts only the backend |
| `npm run dev:client` | Starts only the frontend |
| `npm run build` | Runs the production build and type-check |
| `node scripts/test-e2e.mjs` | Runs automated end-to-end tests |

The automated tests cover API functionality, security, role-based access and POS/KDS workflows.

---

## 📂 Project Structure

A quick look at how the project files are organised:

```text
MenuPulse/
│
├── public/
│   ├── images/              # Restaurant and food images
│   ├── robots.txt
│   └── sitemap.xml
│
├── scripts/
│   ├── dev.mjs              # Starts frontend and backend
│   └── test-e2e.mjs         # End-to-end tests
│
├── server/
│   ├── db.mjs               # SQLite database and initial data
│   └── index.mjs            # Backend API, authentication and SSE
│
├── src/
│   ├── components/
│   │   ├── customer/        # Customer menu and ordering
│   │   ├── dashboard/       # POS, KDS and management components
│   │   ├── landing/         # Landing page and sign-in
│   │   └── shared/          # Reusable components
│   │
│   ├── data/                # Application fallback data
│   ├── pages/               # Main application pages
│   ├── services/            # API, authentication and payment helpers
│   ├── store/               # Application state and real-time sync
│   └── types/               # TypeScript types
│
├── index.html
├── package.json
├── vite.config.ts
└── README.md
```

The SQLite database and authentication secret are generated locally when the application runs. They should not be committed to GitHub.

---

## 💳 External Integrations

### UPI Payments

The current payment implementation uses a simulated test flow.

It generates transaction references in the format:

`TEST-UPI-...`

This is only for demonstration purposes. No actual money is transferred.

A real payment gateway, such as Razorpay or PhonePe, would need to be integrated before using this feature in a live restaurant.

Relevant files:
- `src/services/paymentService.ts`
- `server/index.mjs`

### WhatsApp Ordering

Customers can also choose WhatsApp ordering.

The application creates an itemised order message and opens a WhatsApp conversation using a `wa.me` link.

Relevant file:
- `src/services/whatsappService.ts`

---

## 🔮 Things I'd Like to Improve

There are still plenty of ways this project could grow.

Some features I'd like to explore in future versions:

- Actual payment gateway integration.
- More detailed sales and revenue analytics.
- AI-powered food recommendations.
- Support for multiple restaurants.
- Inventory management.
- Customer loyalty and reward programmes.
- Automated order notifications.
- Cloud database and deployment support.

---

## 👩‍💻 About

Built by **Kusuma** as a full-stack development project.

GitHub: [@kusuma0108](https://github.com/kusuma0108)

---

<p align="center">
  Made with ☕ and a lot of coding.
</p>
