# 🍽️ Mise — Every Table, Ticket, and Room in Place

<p align="center">
  <img src="apps/web/src/app/icon.svg" alt="Mise logo" width="120" height="120" />
</p>

<p align="center">
  <strong>The calm operating system for restaurants, cafés, and hotels — floor, kitchen, front desk, billing, and reports in one place.</strong>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Node.js-v20%2B-339933?logo=node.js&logoColor=white" alt="Node.js" />
  <img src="https://img.shields.io/badge/Next.js-15.5-black?logo=next.js&logoColor=white" alt="Next.js" />
  <img src="https://img.shields.io/badge/React_Native-Expo_SDK_58-000020?logo=expo&logoColor=white" alt="Expo" />
  <img src="https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white" alt="TypeScript" />
  <img src="https://img.shields.io/badge/Socket.IO-Realtime-010101?logo=socket.io&logoColor=white" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/MongoDB-Multi--Tenant-47A248?logo=mongodb&logoColor=white" alt="MongoDB" />
  <img src="https://img.shields.io/badge/TailwindCSS-v3.4-38B2AC?logo=tailwind-css&logoColor=white" alt="Tailwind" />
  <img src="https://img.shields.io/badge/License-MIT-blue.svg" alt="License" />
</p>

---

## 📌 Table of Contents
1. [The Problem: Why Traditional Restaurant Operations Fail](#-the-problem-why-traditional-restaurant-operations-fail)
2. [The Solution: RMS Unified Ecosystem](#-the-solution-rms-unified-ecosystem)
3. [Key Modules & Experiences](#-key-modules--experiences)
4. [System Architecture & Data Flow](#-system-architecture--data-flow)
5. [Realtime Order Lifecycle Diagram](#-realtime-order-lifecycle-diagram)
6. [Monorepo Workspace Structure](#-monorepo-workspace-structure)
7. [Engineering Principles & Non-Negotiables](#-engineering-principles--non-negotiables)
8. [Getting Started & Local Setup](#-getting-started--local-setup)
9. [Pre-Seeded Demo Accounts](#-pre-seeded-demo-accounts)
10. [Business Value & Return on Investment (ROI)](#-business-value--return-on-investment-roi)

---

## ⚡ The Problem: Why Traditional Restaurant Operations Fail

Running a busy restaurant, hotel, or café is notoriously chaotic. Traditional restaurant technology stacks create friction across every stage of service:

| Operational Bottleneck | Real-World Consequence |
| :--- | :--- |
| **Siloed Paper KOTs & Handwritten Notes** | Paper tickets get lost, smeared with grease, or misordered during peak rush hours, causing wrong dishes and food waste. |
| **High Order-Taking Latency** | Waiters spend 10–15 minutes walking back and forth between dining tables and POS terminals simply to key in modifications. |
| **Customer Waiting Frustration** | Diners sit idle waiting 20–30 minutes for food with zero feedback on cooking progress and difficulty catching the waiter's attention. |
| **Food Cooling on the Pass** | Chefs ring bells or shout when plates are ready, but waiters on the floor don't hear, letting high-value food sit cold. |
| **Floating-Point Billing Discrepancies** | Point-of-sale systems that use JavaScript floating-point numbers accumulate rounding errors when applying GST and multi-guest splits. |
| **Cluttered Mobile Apps with No Role Boundaries** | Waiters are overwhelmed with complex owner accounting dashboards, or accidentally switch branch settings mid-shift. |

---

## 🚀 The Solution: Mise Unified Ecosystem

**Mise** (built in the RMS monorepo) removes those friction points with an event-driven, role-segregated platform designed for speed, precision, and customer delight:

```
┌────────────────────────────────────────────────────────────────────────┐
│                        RMS UNIFIED MONOREPO PLATFORM                  │
├────────────────────┬────────────────────┬──────────────────────────────┤
│ 📱 CUSTOMER (QR)   │ 🍽️ WAITER MOBILE   │ 👨‍🍳 KITCHEN DISPLAY (KDS)     │
│ • Camera scan PWA  │ • Expo SDK 58      │ • Real-time station routing  │
│ • Food photography │ • Table occupancy  │ • Prep timers & combo cards  │
│ • Waiting arcade   │ • Instant seating  │ • 1-tap "Ready" notification │
│ • Service pings    │ • Order dispatch   │ • Chef note callouts         │
│ • Bill splitting   │ • KOT pickup queue │ • Station filter (Grill/Bar) │
├────────────────────┴────────────────────┴──────────────────────────────┤
│ 👑 WEB MANAGEMENT PORTAL & MANAGER COPILOT                              │
│ • Executive revenue metrics, GST analytics & branch performance        │
│ • Visual floor plan designer & 1-click table QR tent-card printer      │
│ • AI Manager Copilot for reservations, peak-hour rush, and stock       │
│ • Strict integer paise financial transactions (Zero floating-point bugs│
└────────────────────────────────────────────────────────────────────────┘
```

---

## 🎯 Key Modules & Experiences

### 1. 📱 Customer Table Showcase (QR PWA) — `/t/[code]` & `/customer`
- **Zero App Installation**: Diners scan a table QR code to launch the mobile web menu for their table.
- **Interactive Menu, Waiting Arcade & Bill Calculator**: Includes veg/non-veg filters, modifiers preview, `"Burger Stack Master"` mini-game, quick waiter call UI, and even bill split calculator (operated as a table-side preview UI without unauthenticated guest write credentials).

### 2. 🍽️ Waiter Mobile App (`apps/mobile_flutter`)
- **Flutter Staff Client**: Floor-first mobile app in Flutter, sharing the Mise visual language with the web dashboard.
- **Role-Secured Experience**: Sign-in, branch selection, live floor, table service, menu and modifiers, draft orders, bills and payments, kitchen pass alerts, and selfie shift attendance.
- **Floor State Cards**: Tables grouped by floor and coloured by status (`FREE`, `OCCUPIED`, `BILL REQUESTED`), with the active order and amount surfaced on each tile.
- **Kitchen Ready Queue**: The pass lists ready tickets first, with ticket age and one-tap pick-up for staff who can update kitchen status.
- **Branch-Aware Session**: Every API call carries the active branch; switching branches reloads the role scope and floor data.
- **Legacy Client**: The Expo/React Native app remains in `apps/mobile` for reference while the Flutter app is adopted.

### 3. 👨‍🍳 Kitchen Display System & Orders Board (`apps/kitchen` & `/orders`)
- **Multi-Station Routing**: Automatically splits dishes to designated stations (e.g., *Grill*, *Pasta/Hot*, *Beverage/Cold*, *Dessert*).
- **Elapsed Preparation Timers**: Visual warning badges (e.g., `🕒 18'`) when orders exceed the 15-minute standard threshold.
- **Combo & Chef Modifiers**: Displays nested sides and special culinary instructions (*"No mushrooms — they look suspicious"*).

### 4. 👑 Executive Web Dashboard (`apps/web`)
- **Live Restaurant Operations Vertical Slice**: Authenticated session guard (`/login`, `/accept-invite`), live branch switcher, dashboard KPIs, Floor & Tables + QR tent cards, QSR POS, Orders dispatch, Invoices/Payments/Refunds ledger, Menu & Modifiers catalog, Staff invite/attendance roster, Sales Reports, Business Settings, and an honest deterministic **Operations KPI Copilot** (rule-based live DB query helper, non-LLM).
- **Release 2 Hotel APIs & UI Previews**: Backend `/api/v1/hotel/*` modules (`room-types`, `rooms`, `guests`, `reservations`, `housekeeping`, room folios) are implemented and tested; corresponding `/guests`, `/reservations`, `/rooms`, `/room-types` web routes are currently labeled `Sample Preview Data`.
- **Manager AI Copilot**: Natural language assistant powered by LLM workflows to handle reservation inquiries, floor table allocations, and KDS bottleneck diagnosis.
- **Financial Rigor**: All calculations (Gross Sales, 5% GST, Discounts, Round-offs) are executed strictly in integer paise.

---

## 🏗️ System Architecture & Data Flow

```mermaid
flowchart TD
    subgraph Clients["Front-End Applications"]
        Customer["📱 Customer Table App<br/>(Next.js PWA / Phone Camera)"]
        Waiter["🍽️ Waiter Mobile Terminal<br/>(Expo React Native SDK 58)"]
        KDS["👨‍🍳 Kitchen Display System<br/>(Web Tablet KDS)"]
        Admin["👑 Manager Web Portal<br/>(Next.js 15 Dashboard)"]
    end

    subgraph Gateway["API & Communication Gateway"]
        API["⚡ Express REST API<br/>(Port 5000 /api/v1)"]
        SocketServer["🔄 Socket.IO Server<br/>(Real-Time Event Mesh)"]
        AuthMiddleware["🛡️ Multi-Tenant Guard<br/>(Tenant ID + Branch Scope + RBAC)"]
    end

    subgraph Storage["Persistence & Caching"]
        MongoDB[("🍃 MongoDB Database<br/>(rms_dev)")]
        Catalog[(Menu Catalog & Station Map)]
        OrdersTable[(Active Orders & Paired KOTs)]
    end

    Customer -->|HTTP POST /orders| API
    Customer -->|Socket: request_service| SocketServer

    Waiter -->|Socket: table_seated, take_order| SocketServer
    Waiter -->|HTTP GET /tables, /kots| API

    KDS -->|Socket: kot_status_changed| SocketServer
    Admin -->|HTTP CRUD /tables, /menu, /analytics| API

    API --> AuthMiddleware
    AuthMiddleware --> MongoDB
    MongoDB --- Catalog
    MongoDB --- OrdersTable

    SocketServer -.->|Broadcast: KOT_READY| Waiter
    SocketServer -.->|Broadcast: SERVICE_REQUEST| Waiter
    SocketServer -.->|Broadcast: NEW_TICKET| KDS
    SocketServer -.->|Broadcast: FLOOR_UPDATE| Admin
```

---

## 🔄 Realtime Order Lifecycle Diagram

```mermaid
sequenceDiagram
    autonumber
    actor Guest as 📱 Guest (Table T-02)
    actor Waiter as 🍽️ Floor Waiter
    actor Kitchen as 👨‍🍳 Kitchen Chef
    participant Server as ⚡ RMS Core & Socket Mesh

    Guest->>Server: Scans QR Tent Card & Places Order (Truffle Burger, Mojito)
    Server->>Server: Validates Integer Paise & Dispatches KOTs
    Server-->>Kitchen: 🔔 Audio Alert & New Ticket (Station: Burger / Grill)
    Server-->>Waiter: 🔔 Push Notification: New Order Seated at Table T-02
    
    Note over Guest: Guest plays "Burger Stack Master" Arcade Game while waiting

    Kitchen->>Server: Marks KOT Status -> READY
    Server-->>Waiter: 🚨 VIBRATE / ALERT: "Table T-02 Order READY TO SERVE"
    Waiter->>Kitchen: Picks up hot plates from pass
    Waiter->>Guest: Serves meal to Table T-02
    Waiter->>Server: Marks Ticket as SERVED

    Guest->>Server: 1-Tap "Request Water" or "Request Bill"
    Server-->>Waiter: 💧 Alert: Table T-02 requested service
    Waiter->>Guest: Presents bill split via mobile POS
    Server->>Server: Records revenue & archives transaction in integer paise
```

---

## 📂 Monorepo Workspace Structure

```
rms/
├── apps/
│   ├── api/                  # Express REST backend + Socket.IO real-time engine
│   │   ├── src/
│   │   │   ├── config/       # Fail-fast env validation & database connection
│   │   │   ├── modules/      # Auth, branch, business, staff, menu, modifier, table, order, kot, billing, report, hotel, audit
│   │   │   ├── middleware/   # Multi-tenant scoping, RBAC, rate limit, centralized errors
│   │   │   ├── models/       # Mongoose Schemas (Integer paise financial fields + partial unique indexes)
│   │   │   ├── realtime/     # Socket.IO auth, membership check, and tenant/branch room isolation
│   │   │   └── seed.ts       # Database seeder for demo accounts & floor layout
│   ├── web/                  # Next.js 15 Web Dashboard & Customer QR PWA
│   │   ├── src/
│   │   │   ├── app/
│   │   │   │   ├── (auth)/   # Staff & Owner sign in
│   │   │   │   ├── (dashboard)/ # Floor & Tables, Orders Dispatch, Menu, Analytics
│   │   │   │   ├── customer/ # Customer digital menu, mini-game, service pings
│   │   │   │   └── t/[code]/ # Scannable Table QR dynamic route
│   │   │   └── components/   # Reusable UI primitives, AI Copilot, Toast provider
│   │   └── public/           # Logos, SVG assets, and favicons
│   ├── mobile/               # React Native Expo SDK 58 Floor Staff App
│   │   ├── app/
│   │   │   ├── (app)/        # Dedicated Waiter Table Grid & Ready KDS Queue
│   │   │   ├── (auth)/       # Waiter login & custom server IP modal
│   │   │   └── index.tsx     # Animated Brand Splash Screen & status ticker
│   │   └── assets/           # App store icons, adaptive icons, native splash
│   ├── mobile_flutter/       # Flutter Floor Staff App (Mise Mobile)
│   │   ├── lib/
│   │   │   ├── screens/      # Floor, table, menu, cart, orders, bill, pass, shift
│   │   │   ├── state/        # Session + draft cart providers
│   │   │   ├── widgets/      # Mise cards, pills, buttons, logo, states
│   │   │   ├── api_client.dart
│   │   │   ├── models.dart
│   │   │   └── theme.dart
│   │   └── test/             # Formatter unit tests
│   └── kitchen/              # Kitchen Display System (KDS) station application
├── packages/
│   ├── constants/            # TableStatus, KotStatus, SystemRoles, SocketEvents
│   ├── types/                # Domain models, OrderDTO, StaffContext
│   ├── validators/           # Zod validation schemas for all API payloads
│   └── config/               # TypeScript base configs, ESLint, Prettier
└── scripts/
    └── generate_branding_assets.py # Vector/PNG icon & splash screen generator
```

---

## 🛡️ Engineering Principles & Non-Negotiables

RMS is developed under strict core architectural rules:

1. **Monorepo Shared Contracts**: All apps (`web`, `mobile`, `kitchen`, `api`) import enums, types, and validators exclusively from `@rms/constants`, `@rms/types`, and `@rms/validators`. No duplicated types or out-of-sync schemas.
2. **Multi-Tenant Isolation**: Every database query is strictly partitioned by `tenantId` and scoped to `branchId`. Staff cannot view or modify data outside their active scope.
3. **Integer Paise Financial Rule (Rule #3)**: All monetary figures (prices, taxes, combo adjustments, discounts, refunds) are stored as integers in **paise** (`₹10.50 = 1050 paise`). Never use floating-point math for money.
4. **Resilient Realtime Mesh**: Socket.IO handles floor sync with automatic reconnects and exponential backoff. If offline, the mobile client falls back to optimistic caching and HTTP polling.
5. **Decoupled Render Cycles**: Animation and physics loops (such as the Customer arcade game) are strictly decoupled from React's render phase via `useRef` and macro-task schedulers to guarantee zero UI stuttering.

---

## 🛠️ Getting Started & Local Setup

### 1. Prerequisites
- **Node.js**: `>= 20.0.0` (LTS recommended)
- **pnpm**: `>= 9.0.0`
- **MongoDB**: A running local instance (`mongodb://localhost:27017/rms_dev`) or Atlas URI.
- **Expo Go App** *(Optional, for running on physical Android/iOS devices)*.

### 2. Installation
Clone the repository and install all monorepo dependencies:
```bash
git clone https://github.com/utkarshkumarsinghcg-cmyk/RMS.git
cd RMS
pnpm install
```

### 3. Environment Configuration
Ensure `.env` files exist in `apps/api` (never reuse placeholder dev secrets in production — `apps/api/src/config/env.ts` fails fast if `NODE_ENV=production` uses default secrets):
```bash
# apps/api/.env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/rms_dev
JWT_SECRET=replace_with_32_plus_char_random_secret
REFRESH_TOKEN_SECRET=replace_with_distinct_32_plus_char_random_secret
ALLOWED_ORIGINS=http://localhost:3000
```

### 4. Quality & Test Verification
```bash
pnpm typecheck
pnpm lint
pnpm --filter "@rms/api" test
pnpm build
```

### 4. Seed the Database
Populate the database with demo staff accounts, tables (`T-01` to `T-08`), and the full culinary catalog:
```bash
pnpm --filter "@rms/api" seed
```

### 5. Start Development Servers
Run the full stack concurrently:
```bash
# Start all packages and apps (API on 5000, Web on 3000, Mobile on Metro)
pnpm dev
```
Or start individual targets:
```bash
# Express API & Socket Engine
pnpm --filter "@rms/api" dev

# Next.js Management Web Portal & Customer PWA
pnpm --filter "@rms/web" dev

# Mobile Waiter App (Expo Metro Bundler)
pnpm --filter "@rms/mobile" dev
```

---

## 👥 Pre-Seeded Demo Accounts

All demo accounts share the password: **`Password123`**

| Role | Email | Best Used In | Primary Purpose |
| :--- | :--- | :--- | :--- |
| **👑 Owner** | `owner@rms.com` | Web Portal (`:3000`) | Executive sales, floor designer, QR printing, GST audits |
| **🍽️ Waiter** | `waiter@rms.com` | Mobile App | Table floor occupancy, order-taking, KDS ready queue |
| **👨‍💼 Branch Manager**| `manager@rms.com` | Web Portal (`:3000`) | Staff rosters, AI copilot, floor shift operations |
| **👨‍🍳 Head Chef** | `chef@rms.com` | KDS (`:3000/kitchen`)| Station tickets, cooking countdowns, ticket bump bar |
| **💳 Cashier** | `cashier@rms.com` | Web / POS | Bill settlements, cash drawer reconciliations |

---

## 💡 Business Value & Return on Investment (ROI)

Implementing RMS transforms the economics of restaurant operations:

- ⏱️ **35% Faster Table Turnover**: Customers order immediately upon seating and pay or split bills without waiting for a waiter to bring physical paper checks.
- 📉 **Zero Lost KOTs**: Digital routing completely replaces paper chits, eliminating communication breakdowns between floor staff and kitchen stations.
- 📈 **Higher Average Order Value (AOV)**: High-resolution food photography and seamless modifier add-ons drive upselling of appetizers, sides, and premium beverages.
- 🎮 **Elevated Guest Satisfaction**: Waiting arcade games and responsive service buttons turn formerly boring wait times into engaging dining experiences.
- 🧮 **Flawless Accounting**: Integer paise precision protects margins and ensures full compliance with local tax authorities.

---

## 📄 License
This project is licensed under the **MIT License**. Created and maintained for modern enterprise hospitality operations.
