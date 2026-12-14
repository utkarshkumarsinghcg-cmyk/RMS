# UI/UX, Responsive & WCAG 2.1 AA Accessibility Audit (Agent 7)

## Environment Note (Browser Automation Blocker)
Live Playwright/Chrome visual driving via the `browser` subagent failed to attach (`chrome-devtools-mcp` error: `Could not find DevToolsActivePort for Chrome` at `C:\Users\utkarsh kumar singh\AppData\Local\Google\Chrome\User Data\DevToolsActivePort`). Therefore, UI/UX & WCAG findings below were audited via comprehensive TSX/CSS source inspection and verified cleanly via `tsc --noEmit`, ESLint (`jsx-a11y`/React rules), and `next build`. No unexecuted runtime browser claims are made.

---

## 1. Accessibility (WCAG 2.1 AA) Remediations

| Component / File | Finding | Remediation Applied |
| :--- | :--- | :--- |
| `apps/web/src/components/ui/Modal.tsx` | Missing focus trap, no focus restoration, missing `aria-labelledby` / `aria-describedby`, unlabeled X button | Added `useId()` IDs for `aria-labelledby`/`aria-describedby`, `aria-label="Close modal"`, `Tab`/`Shift+Tab` focus trap, auto-focus on open, focus restore on unmount |
| `apps/web/src/components/ui/Toast.tsx` | No `aria-live` region or status/alert roles; dismiss button unlabeled | Added `aria-live="polite" aria-atomic="true"`, `role="alert"` (`error`) / `role="status"`, `aria-label="Dismiss notification"` |
| `apps/web/src/components/ui/Input.tsx` | Static lowercase ID collision risk; errors/helpers not linked via `aria-describedby` | Added `useId()` fallback, `aria-invalid`, `aria-describedby` pointing to error/helper `<span>` + `role="alert"` |
| `TopBar.tsx`, `Sidebar.tsx`, `ManagerAICopilot.tsx` | Icon-only buttons (`<X>`, `<Menu>`, `<Maximize2>`, `<Bell>`) lacked accessible names | Added explicit `aria-label` attributes, `aria-expanded`, `aria-haspopup="listbox"`, `role="listbox"`/`option` |

---

## 2. Visual Tokens, Layout & Operational UX Fixes
1. **Undefined Tailwind Classes (`primary-*`)**: `TablesClient.tsx` and `menu/page.tsx` used `primary-50/500/600/700` while Tailwind config defines `brand-*`. **Fixed** all occurrences to `brand-*` so buttons, focus rings, and QR borders render with proper color contrast.
2. **Duplicate Floating AI Trigger**: `dashboard/page.tsx` rendered a second dead button at `fixed bottom-6 right-6 z-50` directly over `AppShell`'s live `ManagerAICopilot`. **Removed** duplicate trigger.
3. **KDS Critical Delay Contrast & Touch Targets (`kitchen/page.tsx`)**: Replaced amber overdue state with `bg-red-600 text-white` (`>= 10m` urgent badge) and enforced `min-h-[64px]` bump buttons for gloved/wet kitchen use.
4. **Customer PWA Overlap & Catalog Keying (`customer/page.tsx`)**: Fixed duplicate `'m-3'`/`'m-4'` item keys and removed collision between `CALL STAFF` (`bottom-16`) and Floating Cart Bar (`bottom-20`).
5. **Next.js Client Manifest Crash (`tables/page.tsx`)**: Split `'use client'` page into Server Component + `TablesClient.tsx`, resolving `WEB_BUILD=1 -> WEB_BUILD=0`.
