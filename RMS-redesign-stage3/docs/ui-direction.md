# RMS – UI & Design System Direction

## 1. Design Principles
- **Clarity under Pressure**: Staff operate in loud, fast-paced restaurant environments. High contrast, distinct status colors, and zero ambiguity.
- **Touch Ergonomics**: Minimum 48dp touch targets on mobile and 64dp+ on kitchen displays.
- **Consistent Visual Language**: Web, Mobile, and KDS share color tokens, status meanings, and typographic scales defined in `packages/constants`.

---

## 2. Color Palette & Semantics

### Primary & Neutral Tokens
- **Brand Primary**: Deep Indigo `#4F46E5` (Active states, brand anchors, primary action buttons)
- **Primary Hover/Pressed**: `#4338CA`
- **Background Light (Web/Mobile)**: `#F8FAFC` (Slate 50)
- **Surface / Card (Light)**: `#FFFFFF`
- **Border / Divider**: `#E2E8F0` (Slate 200)
- **Text Primary**: `#0F172A` (Slate 900)
- **Text Secondary**: `#64748B` (Slate 500)
- **Text Muted**: `#94A3B8` (Slate 400)

### Kitchen Display (High-Contrast Dark Theme)
- **KDS Background**: `#090D16` (Deep Midnight Black)
- **KDS Surface Card**: `#131B2E` (Dark Slate)
- **KDS Text Primary**: `#F8FAFC`
- **KDS Text Secondary**: `#94A3B8`

### Status Semantic Colors
- **Free / Success / Ready**: `#16A34A` (Green 600) / Light BG: `#DCFCE7`
- **Occupied / In Progress / Preparing**: `#2563EB` (Blue 600) / Light BG: `#DBEAFE`
- **Bill Requested / Pending / Warning**: `#D97706` (Amber 600) / Light BG: `#FEF3C7`
- **Urgent / Delayed / Void / Error**: `#DC2626` (Red 600) / Light BG: `#FEE2E2`
- **Closed / Muted / Draft**: `#64748B` (Slate 500) / Light BG: `#F1F5F9`

---

## 3. Typography
- **Font Family**: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif
- **Scale**:
  - `Display / KPI`: 32px / 2rem, Bold (700)
  - `Header 1`: 24px / 1.5rem, Bold (700)
  - `Header 2`: 20px / 1.25rem, SemiBold (600)
  - `Subhead`: 16px / 1rem, Medium (500)
  - `Body`: 14px / 0.875rem, Regular (400)
  - `Caption / Badge`: 12px / 0.75rem, Medium (500)
  - `KDS Order Number`: 36px / 2.25rem, ExtraBold (800) for distance readability

---

## 4. Spacing & Touch Targets
- **Base Grid**: 4px / 8px scale (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`)
- **Mobile Touch Minimum**: `48px x 48px` clickable area for all buttons and list items.
- **KDS Ticket Actions**: `64px x 64px` minimum button dimensions.
- **Card Radii**:
  - Standard cards: `8px` (`rounded-lg`)
  - Badges / Pills: `9999px` (`rounded-full`)
  - Modals: `12px` (`rounded-xl`)
