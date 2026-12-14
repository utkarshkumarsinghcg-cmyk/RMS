# RMS brand guidelines

RMS is the suite. Each restaurant, café or hotel that signs up gets a **workspace** with its own
name, logo, colour and tagline (`business.branding`). The two never compete: the product mark
lives in the sidebar footer, auth screens and marketing; the tenant's identity leads in the
sidebar header, guest QR menu and receipts.

## The mark

A ticket stub (the order) with a plate ring (the dish). One notch pair marks the tear line.
Flat, single colour, no gradients, glows or cutlery clichés.

| File (`apps/web/public/brand/`) | Use |
|---|---|
| `rms-logo.svg` | Primary lockup on light backgrounds |
| `rms-logo-reversed.svg` | Primary lockup on brand / dark backgrounds |
| `rms-logo-mono.svg` | One-colour print, receipts, stamps |
| `rms-logo-stacked.svg` | Narrow or square spaces |
| `rms-icon.svg`, `rms-icon-reversed.svg` | Mark only (app tiles, avatars) |
| `favicon.svg` | Browser tab (tile with simplified mark; no perforation) |

In React use `<Logo variant="lockup | icon | stacked" />` (`components/brand/Logo.tsx`); it
follows `currentColor`, so set colour with a `text-*` class. The wordmark is outlined from
Geist SemiBold and never depends on a font loading.

**Clear space:** keep at least half the icon's height free on every side.
**Minimum size:** lockup 24 px tall; icon 16 px (use `favicon.svg` below 24 px).
**Don't:** recolour outside the palette, add effects, stretch, rotate, outline, place on busy
imagery, or redraw the wordmark in another typeface.

## Colour

| Role | Token | Hex |
|---|---|---|
| Brand / primary action | `brand-600` | `#65337F` |
| Primary hover | `brand-700` | `#522868` |
| Sidebar, logo | `brand-900` / `brand-800` | `#2A1438` / `#3B1D4E` |
| Tint (active, selection) | `brand-50` | `#F8F3FB` |
| Neutrals | `slate-*` (warm stone) | `#FAFAF9` – `#1C1917` |
| Success / Info / Warning / Danger | emerald / blue / amber / red 700 text on 50 tint | |

Measured contrast (WCAG 2.1): white on `brand-600` 9.0:1; `brand-700` on `brand-50` 10.3:1;
`slate-500` on white 4.8:1; white on `red-700` 6.5:1. **`slate-400` on white is 2.5:1 and must
not carry text** (icons and dividers only).

Status is never colour alone: every state uses `StatusBadge` (dot + label), driven by the
enums in `@rms/constants`.

Brand purple is deliberately away from green / blue / amber / red so a brand surface is never
read as a state.

## Type

Geist Sans for UI, Geist Mono for codes. Money, counts and timers use `.num` (tabular figures)
so columns and tickers don't jitter. Sizes: page title 24/600, section 16/600, body 14/400,
caption 12.

## Migration note

`tailwind.config.js` aliases `slate` → warm stone and `indigo` → `brand` so legacy screens pick
up the palette while they are rebuilt. New code should use `brand-*` and `slate-*` semantically,
and `StatusBadge`/`Badge` for state.
