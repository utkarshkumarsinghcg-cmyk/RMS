# Mise Mobile Design System

One visual language shared with the Mise web app: warm paper, dark ink, bottle
green, saffron for live attention, oxblood for bills and problems, sage for
free/ready/paid.

## Tokens

| Token | Hex | Use |
| --- | --- | --- |
| ink | `#16211C` | Primary text, dark surfaces |
| inkSoft | `#3C4A43` | Secondary text |
| bottle | `#13251F` | Brand rail, primary buttons, hero cards |
| cellar | `#1C332B` | Dark card layers |
| paper | `#FBF9F3` | App background |
| card | `#FFFDF8` | Raised cards, inputs |
| bone | `#F2EFE6` | Quiet fills, skeletons, chips |
| line | `#DFDACD` | Hairline borders |
| saffron | `#C6861F` | Live status, attention, brand ring dot |
| oxblood | `#7C2A2E` | Bills, cancellation, destructive actions |
| sage | `#5C7250` | Free tables, ready tickets, settled bills |
| muted | `#6E756D` | Labels, captions |

## Type

- Display: platform serif, tight tracking (`-0.6` to `-1.6`), used for headings,
  table numbers, money, and the Mise wordmark.
- Body: platform sans, 12–15px, 1.45–1.55 line height.
- Data: monospace with tabular figures for ticket numbers, timers, totals, and
  receipt lines.

## Shape and density

- 10–14px corner radii; pills for status only.
- 1px hairline borders; shadows only as a quiet lift on floating cards.
- Screen padding 16px; card padding 12–16px.
- Touch targets at least 40px; primary actions 48–50px tall.
- No emoji as icons. Material rounded icons only.

## Screen grammar

- Every screen opens with a small eyebrow, a serif title, and one live status
  pill where it matters.
- Bottle-green hero cards carry identity (branch, shift, draft order); paper
  cards carry work (tables, menu, tickets).
- Numbers are the visual anchor: table numbers, ticket ages, totals.
- Empty states invite the next action; errors say what happened and offer retry.
- Bottom navigation: Floor, Orders, Pass, Shift. The cart appears as an
  extended FAB only when a draft order exists.

## Motion

- Material ink ripples only. No decorative entrance animations.
- Loading uses skeletons in bone, never spinners in the middle of content.
- Timers tick from data refreshes (30s floor, 25s orders, 15s pass).
