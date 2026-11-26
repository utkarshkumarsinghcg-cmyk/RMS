# RMS – Restaurant · Hotel · Café Management System

RMS is a unified, multi-tenant operations platform with a web management dashboard, an Android-first mobile app, and a real-time kitchen display system (KDS).

---

## Architecture & Monorepo Structure

```
├── apps/
│   ├── api/          # Express REST & Socket.IO backend
│   ├── web/          # Next.js web dashboard
│   ├── kitchen/      # Kitchen Display System (protected web route)
│   └── mobile/       # Expo / React Native waiter app
├── packages/
│   ├── config/       # Shared TypeScript, ESLint, Prettier presets
│   ├── constants/    # Status enums, permission keys, socket events
│   ├── types/        # Shared domain and DTO TypeScript interfaces
│   └── validators/   # Shared Zod validation schemas
└── docs/             # PRD, PDD, Architecture Decisions, UI Direction
```

---

## Prerequisites

- **Node.js**: `>= 20.0.0` (Recommended: v20 or v22 LTS)
- **pnpm**: `>= 9.0.0`
- **MongoDB**: Local MongoDB instance or MongoDB Atlas connection URI

---

## Getting Started

### 1. Install Dependencies
```bash
pnpm install
```

### 2. Configure Environment
Copy `.env.example` to `.env` in the root and in `apps/api`:
```bash
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

### 3. Run Common Scripts

- **Typecheck all packages & apps:**
  ```bash
  pnpm typecheck
  ```
- **Lint all packages & apps:**
  ```bash
  pnpm lint
  ```
- **Run tests:**
  ```bash
  pnpm test
  ```
- **Build all packages & apps:**
  ```bash
  pnpm build
  ```
- **Start development server:**
  ```bash
  pnpm dev
  ```

---

## Technical Playbook & Rules

Consult:
- `CLAUDE.md` – Core engineering rules & non-negotiables.
- `docs/prd.md` – Product Requirements Document.
- `docs/pdd.md` – Product Design Document.
- `docs/decisions.md` – Architecture Decision Records.
- `docs/ui-direction.md` – Visual styles and spacing tokens.
