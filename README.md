# 🍽️ Mise — Every Table, Ticket, and Room in Place

<p align="center">
  <img src="frontend/web/src/app/icon.svg" alt="Mise logo" width="120" height="120" />
</p>

<p align="center">
  <strong>The calm operating system for restaurants, cafés, and hotels — floor, kitchen, front desk, billing, and reports in one place.</strong>
</p>

<p align="center">
  <a href="https://github.com/utkarshkumarsinghcg-cmyk/RMS/actions/workflows/ci.yml">
    <img src="https://github.com/utkarshkumarsinghcg-cmyk/RMS/actions/workflows/ci.yml/badge.svg?branch=main" alt="CI" />
  </a>
  <a href="https://github.com/utkarshkumarsinghcg-cmyk/RMS/actions/workflows/build-mobile-apk.yml">
    <img src="https://github.com/utkarshkumarsinghcg-cmyk/RMS/actions/workflows/build-mobile-apk.yml/badge.svg?branch=main" alt="Build Android Staff APK" />
  </a>
  <img src="https://img.shields.io/badge/Node.js-v22%2B-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Next.js-15.5-black?logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/Flutter-Staff_Mobile-02569B?logo=flutter&logoColor=white" alt="Flutter" />
  <img src="https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socket.io&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/MongoDB-Multi--Tenant-47A248?logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/Docker-Compose_Ready-2496ED?logo=docker&logoColor=white" alt="Docker" />
  <a href="LICENSE">
    <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License" />
  </a>
</p>

---

## 🌐 Live Deployed URLs (Production)

| Service | Platform | Live Link |
| :--- | :--- | :--- |
| **👑 Owner / Manager / KDS Web** | Vercel (`frontend/web`) | [https://rms-web-delta.vercel.app](https://rms-web-delta.vercel.app) |
| **📱 Customer QR Menu** | Vercel (`frontend/customer-qr`) | [https://rms-customer-qr.vercel.app](https://rms-customer-qr.vercel.app) |
| **⚡ Backend API & Socket.IO (Primary)** | Render (`backend/Dockerfile`) | [https://rms-api-cmlv.onrender.com](https://rms-api-cmlv.onrender.com) |
| **🩺 API Health Check** | Render + MongoDB Atlas | [https://rms-api-cmlv.onrender.com/health](https://rms-api-cmlv.onrender.com/health) |
| **⚡ Backend REST API (Serverless Mirror)** | Vercel (`backend`) | [https://rms-api-eight.vercel.app](https://rms-api-eight.vercel.app) |

> **Demo Sign-In:** Visit [https://rms-web-delta.vercel.app/login](https://rms-web-delta.vercel.app/login) and sign in with `owner@rms.com` / `Password123` (or switch seats to `manager@rms.com`, `chef@rms.com`, `waiter@rms.com`, or `cashier@rms.com`).

---

## 📌 Table of Contents
1. [Live Deployed URLs (Production)](#-live-deployed-urls-production)
2. [The Problem: Why Traditional Restaurant Operations Fail](#-the-problem-why-traditional-restaurant-operations-fail)
3. [The Solution: Mise Unified Ecosystem](#-the-solution-mise-unified-ecosystem)
4. [Key Modules & Experiences](#-key-modules--experiences)
5. [System Architecture & Data Flow](#-system-architecture--data-flow)
6. [Realtime Order Lifecycle Diagram](#-realtime-order-lifecycle-diagram)
7. [Workspace Structure](#-workspace-structure)
8. [Engineering Principles & Non-Negotiables](#-engineering-principles--non-negotiables)
9. [Run with Docker Desktop](#-run-with-docker-desktop)
10. [Getting Started & Local Setup](#️-getting-started--local-setup)
11. [Pre-Seeded Demo Accounts](#-pre-seeded-demo-accounts)
12. [License](#-license)

---

## ⚡ The Problem: Why Traditional Restaurant Operations Fail

Running a busy restaurant, hotel, or café creates friction across every stage of service:

| Operational Bottleneck | Real-World Consequence |
| :--- | :--- |
| **Siloed Paper KOTs & Handwritten Notes** | Paper tickets get lost, smeared, or misordered during peak rush hours, causing wrong dishes and waste. |
| **High Order-Taking Latency** | Waiters spend 10–15 minutes walking between tables and POS terminals just to enter dish modifications. |
| **Guest Waiting Frustration** | Diners wait without live order progress updates or an easy way to call for water, cutlery, or the check. |
| **Food Cooling on the Pass** | Kitchen calls aren't synchronized with floor staff, leaving plated dishes waiting on the pass. |
| **Floating-Point Billing Discrepancies** | Point-of-sale tools using floating-point currency math accumulate rounding drift across taxes, discounts, and refunds. |
| **Uncoordinated Hotel + Dining Operations** | Front desk, housekeeping, room folios, and table dining often live in separate tools. |

---

## 🚀 The Solution: Mise Unified Ecosystem

**Mise** eliminates those bottlenecks with a multi-tenant, role-segregated platform across web, QR dining, kitchen display, and Flutter mobile:

```
┌────────────────────────────────────────────────────────────────────────┐
│                       MISE / RMS UNIFIED PLATFORM                      │
├────────────────────┬────────────────────┬──────────────────────────────┤
│ 📱 CUSTOMER (QR)   │ 🍽️ WAITER MOBILE   │ 👨‍🍳 KITCHEN DISPLAY (KDS)     │
│ • Direct menu PWA  │ • Flutter 3 Client │ • Real-time station routing  │
│ • Veg/Non-Veg tabs │ • Floor status map │ • Ticket age & bump actions  │
│ • Modifiers & cart │ • Draft POS orders │ • Station filters (Grill/Bar)│
│ • Call server/bill │ • Ready pass queue │ • 8s polling + Socket push   │
├────────────────────┴────────────────────┴──────────────────────────────┤
│ 👑 EXECUTIVE WEB DASHBOARD (Next.js 15)                                │
│ • Branch-scoped KPIs, Floor & Tables, Counter QSR, Orders, Invoices   │
│ • Hotel PMS: Room Types, Rooms, Guests, Reservations & Housekeeping    │
│ • Printable QR Tent Cards, Staff Invites/Attendance & Sales Reports    │
│ • Strict integer-paise financial ledger (Zero floating-point drift)    │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🎯 Key Modules & Experiences

### 1. 📱 Customer Table QR App (`frontend/customer-qr` + `/t/[code]`)
- **Zero App Installation**: Guests scan a table QR tent card or open [https://rms-customer-qr.vercel.app](https://rms-customer-qr.vercel.app) directly to browse the live venue menu.
- **Modifiers, Cart & Live Tracking**: Veg/non-veg filters, server-validated modifier groups, persisted cart & live order status tracker, and 1-tap server calls (`Water`, `Cutlery`, `Call waiter`, `Request bill`).
- **Multi-Tenant Safe**: Supports unique table IDs as well as an automatic restaurant picker when short table codes (like `T-02`) exist across multiple venues.

### 2. 🍽️ Waiter Mobile App (`frontend/mobile_flutter`)
- **Flutter Floor Staff Client**: Built in Flutter (`frontend/mobile_flutter`) matching the Mise design system.
- **Role-Secured Operations**: Sign-in, branch selector, live floor board (`FREE`, `OCCUPIED`, `BILL REQUESTED`), table ordering with modifiers, bill settlement, kitchen pass alerts, and shift attendance.
- **Configurable Server URL**: Connect to local Docker/LAN (`http://<LAN-IP>:5000`) or the deployed HTTPS API (`https://rms-api-eight.vercel.app`).

### 3. 👨‍🍳 Kitchen Display System & Orders Board (`/kitchen` & `/orders`)
- **Station Routing**: Automatically splits order lines into station-routed KOT tickets (`Kitchen`, `Bar & Drinks`, `Grill`, `Bakery / Dessert`).
- **Dark KDS Pass**: Designed for high visibility in commercial kitchens with elapsed prep age, sound alerts, and 1-tap ticket status transitions (`new` → `preparing` → `ready` → `served`).

### 4. 👑 Owner, Manager & Hotel PMS Portal (`frontend/web`)
- **Restaurant Vertical Slice**: Authenticated session guard (`/login`, `/register`, `/accept-invite`), live branch switcher, overview KPIs, Floor & Tables, QSR Counter POS, Orders (with discounts & status transitions), Invoices (split payments, capped refunds, print receipts), Menu & Modifiers, Staff Invites & Attendance, Sales Reports (CSV export + payment breakdown), Business Settings (presets, branding, taxes, stations), and QR Hub (`/qr`).
- **Hotel PMS**: Room Types, Rooms status board & guest folios, Guests directory, Reservations (`availability`, `check-in`, `check-out`, `cancel`), and Housekeeping tasks.

---

## 🏗️ System Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Clients["Front-End Applications"]
        Customer["📱 Customer QR App<br/>(Next.js 15 / Vercel)"]
        Waiter["🍽️ Waiter Mobile App<br/>(Flutter 3)"]
        KDS["👨‍🍳 Kitchen Display System<br/>(Next.js /kitchen)"]
        Admin["👑 Owner / Manager Portal<br/>(Next.js 15 / Vercel)"]
    end

    subgraph Gateway["Backend Gateway (backend/)"]
        API["⚡ Express REST API<br/>(Vercel Functions / Docker / Render)"]
        SocketServer["🔄 Socket.IO Server<br/>(Tenant & Branch Rooms)"]
        AuthMiddleware["🛡️ Auth & Tenant Guard<br/>(JWT + Cookie + RBAC)"]
    end

    subgraph Storage["Persistence"]
        MongoDB[("🍃 MongoDB Atlas / MongoDB 7<br/>(Multi-Tenant Collections)")]
    end

    Customer -->|"/api/v1/public/*"| API
    Admin -->|"/api/v1/* (Next.js First-Party Proxy)"| API
    KDS -->|"/api/v1/kitchen/tickets"| API
    Waiter -->|"Bearer JWT + X-Branch-Id"| API

    API --> AuthMiddleware
    AuthMiddleware --> MongoDB
    API --> SocketServer
```

---

## 🔄 Realtime Order Lifecycle Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Guest as 📱 Guest (Table T-02)
    actor Waiter as 🍽️ Floor Waiter
    actor Kitchen as 👨‍🍳 Kitchen Chef
    participant Server as ⚡ RMS Core API

    Guest->>Server: Scans Table QR & Places Order
    Server->>Server: Recomputes Integer Paise & Generates Station KOTs
    Server-->>Kitchen: New KOT Ticket appears on KDS (/kitchen)
    Server-->>Waiter: Floor Table moves to OCCUPIED

    Kitchen->>Server: Marks KOT Status -> READY
    Server-->>Waiter: Ready Queue Alert for Table T-02
    Waiter->>Guest: Serves Meal

    Guest->>Server: 1-Tap "Request Water" or "Request Bill"
    Server-->>Waiter: Saved Guest Request Notification

    Waiter->>Server: Checkout Order -> Record Cash/Card/UPI Payment
    Server->>Server: Settles Immutable Invoice & Frees Table
```

---

## 📂 Workspace Structure

```
RMS/
├── backend/                  # Express REST API, Socket.IO engine & shared packages
│   ├── packages/
│   │   ├── config/           # Shared TypeScript & Prettier configuration
│   │   ├── constants/        # Roles, permissions, statuses, socket events & presets
│   │   ├── types/            # Shared API & domain TypeScript interfaces
│   │   └── validators/       # Zod validation schemas for routes & forms
│   ├── src/
│   │   ├── config/           # Fail-fast env validation & MongoDB connection
│   │   ├── middleware/       # Multi-tenant auth, RBAC, rate limit, error handler
│   │   ├── models/           # Mongoose schemas (integer paise + compound indexes)
│   │   ├── modules/          # Auth, branch, business, staff, menu, modifier, table, order, kot, billing, report, hotel, audit, public, health
│   │   ├── realtime/         # Socket.IO JWT + active membership + room isolation
│   │   ├── app.ts            # Express factory + Vercel serverless handler export
│   │   ├── server.ts         # Node HTTP + Socket.IO entrypoint (Docker / Render / Local)
│   │   └── seed.ts           # Demo tenant, branches, staff, tables & menu seeder
│   ├── tests/                # Vitest unit, integration & security regression suites
│   ├── Dockerfile            # Production multi-stage backend image
│   └── vercel.json           # Vercel Express deployment configuration
├── frontend/
│   ├── web/                  # Next.js 15 Owner, Manager, Hotel & KDS Portal (@rms/web)
│   ├── customer-qr/          # Standalone Next.js 15 Guest QR Menu UI (@rms/customer-qr)
│   └── mobile_flutter/       # Flutter Staff & Waiter App (Mise Mobile)
├── docker-compose.yml        # Full-stack Docker Desktop stack (mongo + api + web + customer-qr)
└── render.yaml               # Render Docker Blueprint for backend + Socket.IO hosting
```

---

## 🛡️ Engineering Principles & Non-Negotiables

1. **Monorepo Shared Contracts**: Backend and Next.js frontends import enums, permissions, types, and Zod validators from `@rms/constants`, `@rms/types`, and `@rms/validators`.
2. **Multi-Tenant & Branch Isolation**: Every query and Socket.IO room is scoped by `businessId` and `branchId` derived from the verified `Membership` record—never client headers alone.
3. **Integer Paise Financial Ledger**: All money fields (prices, modifiers, taxes, discounts, payments, refunds) are stored and calculated in integer paise (`₹10.50 = 1050`).
4. **Atomic Money & Idempotency**: Order creation, invoice checkout, split payments, and cumulative-capped refunds enforce state machines and idempotency keys.
5. **No Default Production Secrets**: `NODE_ENV=production` fails fast if `JWT_SECRET`, `REFRESH_TOKEN_SECRET`, `MONGODB_URI`, or `ALLOWED_ORIGINS` are missing or weak.

---

## 🐳 Run with Docker Desktop

Run the entire stack (`rms-mongo`, `rms-api`, `rms-web`, `rms-customer-qr`) with one command:

```bash
docker compose up -d --build
docker compose exec -T api node dist/seed.js
```

Once started, all containers appear grouped under **`mise-rms`** in **Docker Desktop → Containers**:
- **Manager / Owner / Kitchen Web:** `http://localhost:3000`
- **Standalone Customer QR Menu:** `http://localhost:3001`
- **Backend API & Health Check:** `http://localhost:5000/health`

To stop the containers:
```bash
docker compose down
```

---

## 🛠️ Getting Started & Local Setup

### 1. Prerequisites
- **Node.js**: `>= 20.0.0` (Node 22 LTS recommended)
- **pnpm**: `11.6.0` (`corepack enable`)
- **MongoDB**: Local MongoDB (`mongodb://localhost:27017/rms_dev`) or MongoDB Atlas URI
- **Flutter SDK** *(optional, only for building/running `frontend/mobile_flutter`)*

### 2. Installation
```bash
git clone https://github.com/utkarshkumarsinghcg-cmyk/RMS.git
cd RMS
pnpm install --frozen-lockfile
pnpm run build:packages
```

### 3. Environment Configuration
Copy `backend/.env.example` to `backend/.env` and configure your values (never commit `.env`):
```env
PORT=5000
NODE_ENV=development
MONGODB_URI=mongodb://localhost:27017/rms_dev
JWT_SECRET=replace_with_32_plus_char_random_secret
REFRESH_TOKEN_SECRET=replace_with_distinct_32_plus_char_random_secret
ALLOWED_ORIGINS=http://localhost:3000,http://localhost:3001
```

### 4. Verify & Seed
```bash
pnpm typecheck
pnpm lint
pnpm --filter @rms/api test
pnpm build
pnpm --filter @rms/api seed
```

### 5. Run Local Apps
```bash
# Backend API & Socket.IO (port 5000)
pnpm --filter @rms/api dev

# Owner / Manager / Kitchen Display Web App (port 3000)
pnpm --filter @rms/web dev

# Standalone Customer QR Menu App (port 3001)
pnpm --filter @rms/customer-qr dev
```

For the Flutter mobile app (or build a standalone Android APK for your phone):
```bash
cd frontend/mobile_flutter
flutter pub get

# Run connected directly to production Render HTTPS API
flutter run --dart-define=API_BASE_URL=https://rms-api-cmlv.onrender.com

# Or build an installable Android APK file (pre-configured for Render production)
flutter build apk --release --dart-define=API_BASE_URL=https://rms-api-cmlv.onrender.com
```

*(Production REST + persistent Socket.IO WebSockets run on Render via `render.yaml` / `backend/Dockerfile`, with a Vercel Serverless REST mirror also deployed.)*

---

## 📱 Use on Your Phone (Scan QR Codes or Install Home-Screen Apps)

Scan any QR code below with your phone camera:

| Android Staff App (APK Download) | Customer Live QR Menu | Owner / Manager / KDS Web |
| :---: | :---: | :---: |
| <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=https%3A%2F%2Fgithub.com%2Futkarshkumarsinghcg-cmyk%2FRMS%2Freleases%2Flatest%2Fdownload%2Fmise-staff-android.apk" width="140" alt="Download Mise Staff APK QR" /> | <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=https%3A%2F%2Frms-customer-qr.vercel.app" width="140" alt="Customer QR Menu QR" /> | <img src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=https%3A%2F%2Frms-web-delta.vercel.app%2Flogin" width="140" alt="Owner and KDS Web QR" /> |
| [**Download APK**](https://github.com/utkarshkumarsinghcg-cmyk/RMS/releases/latest/download/mise-staff-android.apk) | [**Open Guest Menu**](https://rms-customer-qr.vercel.app) | [**Open Owner Portal**](https://rms-web-delta.vercel.app/login) |

### Option 1: Install the Native Flutter Android Staff App (`Mise Staff`)
1. Scan the **Android Staff App** QR code above (or open [GitHub Releases](https://github.com/utkarshkumarsinghcg-cmyk/RMS/releases/latest)) to download `mise-staff-android.apk` onto your Android phone and install it.
2. Launch **Mise Staff** — release builds automatically connect to `https://rms-api-cmlv.onrender.com` (tap the server icon in the top-right to switch to a local LAN IP if needed) and sign in with `waiter@rms.com` / `Password123`.

### Option 2: Install on Android or iPhone Home Screen (No APK / App Store Needed)
Both Next.js web apps include web app manifests (`manifest.webmanifest`) so you can install them straight from Chrome (Android) or Safari (iOS):
- **Owner / Manager / KDS App:** Open [`https://rms-web-delta.vercel.app`](https://rms-web-delta.vercel.app) → **Add to Home Screen / Install app**
- **Customer QR Menu App:** Open [`https://rms-customer-qr.vercel.app`](https://rms-customer-qr.vercel.app) → **Add to Home Screen / Install app**

---

## 👥 Pre-Seeded Demo Accounts

All demo accounts share the password: **`Password123`**

| Role | Email | Best Used In | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **👑 Owner** | `owner@rms.com` | [Web Portal](https://rms-web-delta.vercel.app/login) | Executive KPIs, branches, floor plan, QR printing, GST reports |
| **👨‍💼 Branch Manager** | `manager@rms.com` | [Web Portal](https://rms-web-delta.vercel.app/login) | Staff rosters, attendance, floor shifts, reservations |
| **👨‍🍳 Head Chef** | `chef@rms.com` | [KDS](https://rms-web-delta.vercel.app/kitchen) | Station tickets, prep timers, ready pass |
| **🍽️ Waiter** | `waiter@rms.com` | Flutter Mobile App | Table floor occupancy, order-taking, ready queue |
| **💳 Cashier** | `cashier@rms.com` | Web / QSR POS | Checkouts, Cash/Card/UPI settlements, refunds |

---

## 📄 License
This project is licensed under the **MIT License**.
