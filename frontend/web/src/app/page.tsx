import React from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  ArrowUpRight,
  BedDouble,
  ChefHat,
  Check,
  Clock3,
  Layers3,
  Printer,
  QrCode,
  ReceiptText,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import { Logo } from '@/components/ui/Logo';
import { VenuePresets } from '@/components/marketing/VenuePresets';

const navLinks = [
  { href: '#product', label: 'Product' },
  { href: '#service', label: 'The floor' },
  { href: '#hospitality', label: 'Hospitality' },
  { href: '#presets', label: 'Presets' },
];

const tables = [
  { n: '1', s: 'free' },
  { n: '2', s: 'free' },
  { n: '3', s: 'occ' },
  { n: '4', s: 'free' },
  { n: '5', s: 'bill' },
  { n: '6', s: 'occ' },
  { n: '7', s: 'active' },
  { n: '8', s: 'free' },
  { n: '9', s: 'occ' },
  { n: '10', s: 'free' },
  { n: '11', s: 'free' },
  { n: '12', s: 'free' },
];

const tableClass: Record<string, string> = {
  free: 'border-line bg-paper text-muted',
  occ: 'border-[#E3C68C] bg-saffron-soft/70 text-[#6B4710]',
  bill: 'border-[#E6C2BE] bg-red-bg text-[#6E2427]',
  active: 'border-bottle bg-bottle text-paper shadow-[0_0_0_3px_rgba(198,134,31,0.18)]',
};

const detailRows = [
  {
    n: '01',
    title: 'Money is integer paise. Always.',
    body: 'Every line, tax, service charge, discount, and refund is stored in minor units. No floating point, no ₹0.01 drift at close.',
    tag: 'Server-authoritative',
  },
  {
    n: '02',
    title: 'A bill never changes its mind.',
    body: 'Orders and invoices keep immutable item snapshots. Reprice the menu tomorrow — yesterday’s receipt is still exactly what the guest paid.',
    tag: 'Immutable snapshots',
  },
  {
    n: '03',
    title: 'One state machine per workflow.',
    body: 'Tables, orders, tickets, rooms, and reservations move through explicit transitions. The UI only offers the moves that are actually legal.',
    tag: 'No accidental jumps',
  },
  {
    n: '04',
    title: 'The interface is permission-shaped.',
    body: 'A waiter sees tables and orders. A chef sees the pass. A cashier sees bills. Owners see the whole house — without the noise.',
    tag: 'Role-aware',
  },
  {
    n: '05',
    title: 'Paper still matters.',
    body: 'Receipts, QR table cards, and folios are print-ready out of the box. The pass can work on a screen or on the wall.',
    tag: 'Print-first',
  },
];

const roles = [
  { role: 'Owner', sees: 'Every branch, every rupee, every exception.', move: 'Close the month' },
  { role: 'Manager', sees: 'Floor, staff, menu, and the odd fire.', move: 'Approve a discount' },
  { role: 'Waiter', sees: 'Tables, the menu, and their own orders.', move: 'Fire a course' },
  { role: 'Chef', sees: 'Tickets by station, timers, and recall.', move: 'Call the pass' },
  { role: 'Cashier', sees: 'Bills, split payments, and refunds.', move: 'Settle a table' },
  { role: 'Front desk', sees: 'Arrivals, rooms, folios, housekeeping.', move: 'Check a guest in' },
];

const strip = [
  'Floor plan',
  'Counter POS',
  'Kitchen display',
  'QR menus',
  'Billing & refunds',
  'Hotel folios',
  'Housekeeping',
  'Sales reports',
  'Staff & shifts',
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-paper">
      <header className="sticky top-0 z-40 border-b border-line/80 bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1240px] items-center gap-8 px-5 sm:px-8">
          <Link href="/" aria-label="Mise home">
            <Logo size={28} />
          </Link>
          <nav className="hidden items-center gap-6 lg:flex">
            {navLinks.map((link) => (
              <a
                key={link.href}
                href={link.href}
                className="text-[13px] text-ink-soft transition-colors hover:text-ink"
              >
                {link.label}
              </a>
            ))}
          </nav>
          <div className="ml-auto flex items-center gap-2">
            <Link
              href="/login"
              className="hidden rounded-lg px-3 py-2 text-[13px] font-medium text-ink-soft transition-colors hover:bg-bone hover:text-ink sm:inline-flex"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-bottle bg-bottle px-3.5 text-[13px] font-medium text-paper transition-colors hover:bg-cellar"
            >
              Start free <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        {/* HERO */}
        <section className="relative overflow-hidden">
          <div
            aria-hidden
            className="pointer-events-none absolute -right-40 -top-40 h-[560px] w-[560px] rounded-full"
            style={{ background: 'radial-gradient(circle, rgba(198,134,31,0.13) 0%, rgba(251,249,243,0) 68%)' }}
          />
          <div className="paper-texture">
            <div className="mx-auto grid max-w-[1240px] items-center gap-14 px-5 py-16 sm:px-8 lg:grid-cols-[1.02fr_0.98fr] lg:gap-12 lg:py-24">
              <div className="stagger">
                <div className="inline-flex items-center gap-2 rounded-full border border-line bg-card px-3 py-1 text-[11.5px] text-ink-soft">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-60" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-saffron" />
                  </span>
                  Restaurant · Café · Hotel operations
                </div>
                <h1 className="mt-6 font-display text-[46px] leading-[0.98] tracking-[-0.04em] text-ink sm:text-[62px] lg:text-[72px]">
                  Every table,
                  <br />
                  ticket, and room —
                  <br />
                  <em className="font-light italic text-[#8A5B13]">in place.</em>
                </h1>
                <p className="mt-6 max-w-[30rem] text-[15px] leading-[1.7] text-ink-soft sm:text-[16px]">
                  Mise is the quiet operating system behind a busy house. Floor, kitchen, front desk,
                  billing, and reports — one place, one source of truth.
                </p>
                <div className="mt-8 flex flex-wrap items-center gap-3">
                  <Link
                    href="/register"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-bottle bg-bottle px-5 text-[14px] font-medium text-paper transition-all hover:bg-cellar hover:gap-3"
                  >
                    Start free <ArrowUpRight className="h-4 w-4" />
                  </Link>
                  <a
                    href="#product"
                    className="inline-flex h-11 items-center gap-2 rounded-lg border border-line-strong bg-card px-5 text-[14px] font-medium text-ink transition-colors hover:border-ink"
                  >
                    See the floor
                  </a>
                </div>
                <p className="mt-4 text-[12px] text-muted">
                  No card required · Set up in an evening · INR, USD, EUR, GBP, AED and more
                </p>
              </div>

              {/* SERVICE BOARD */}
              <div className="relative mx-auto w-full max-w-[520px] animate-rise lg:mx-0" style={{ animationDelay: '180ms' }}>
                <div aria-hidden className="absolute -inset-4 -z-10 rounded-[26px] border border-line/70 bg-bone/50" />
                <div className="relative rounded-2xl border border-line bg-card p-3.5 shadow-lift sm:p-4">
                  <div className="flex items-center justify-between border-b border-line pb-3">
                    <div>
                      <div className="text-[10.5px] text-muted">Dinner service</div>
                      <div className="mt-0.5 text-[13.5px] font-medium text-ink">Indiranagar · Main floor</div>
                    </div>
                    <div className="flex items-center gap-1.5 rounded-full border border-line bg-paper px-2 py-1 font-mono text-[10.5px] text-ink-soft">
                      <span className="h-1.5 w-1.5 animate-pulse-dot rounded-full bg-saffron" />
                      19:42
                    </div>
                  </div>

                  <div className="mt-3 grid gap-3 sm:grid-cols-[1.02fr_0.98fr]">
                    <div className="rounded-lg border border-line bg-paper p-3">
                      <div className="flex items-baseline justify-between">
                        <span className="text-[11px] font-medium text-ink">Floor</span>
                        <span className="font-mono text-[10px] text-muted">12 tables</span>
                      </div>
                      <div className="mt-2.5 grid grid-cols-3 gap-1.5">
                        {tables.map((t) => (
                          <div
                            key={t.n}
                            className={`relative flex h-[42px] flex-col justify-between rounded-md border px-1.5 py-1 font-mono text-[10px] ${tableClass[t.s]}`}
                          >
                            <span>{t.n.padStart(2, '0')}</span>
                            <span className="h-0.5 w-4 rounded-full bg-current opacity-50" />
                            {t.s === 'active' && (
                              <span className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full bg-saffron" />
                            )}
                          </div>
                        ))}
                      </div>
                      <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-[9.5px] text-muted">
                        <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-sage" /> Free</span>
                        <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-saffron" /> Seated</span>
                        <span className="inline-flex items-center gap-1"><i className="h-1.5 w-1.5 rounded-full bg-oxblood" /> Bill</span>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <div className="rounded-lg border border-line bg-bone/50 p-3">
                        <div className="flex items-center justify-between">
                          <span className="font-mono text-[10px] text-muted">KOT-BLR-4821</span>
                          <span className="rounded-full bg-saffron-soft px-1.5 py-0.5 text-[9px] font-medium text-[#6B4710]">
                            In the pass
                          </span>
                        </div>
                        <div className="mt-2 space-y-1 text-[11px] text-ink">
                          <div className="flex justify-between gap-2"><span>2 × Truffle khichdi</span><span className="font-mono text-muted">01</span></div>
                          <div className="flex justify-between gap-2"><span>1 × Burnt garlic prawns</span><span className="font-mono text-muted">02</span></div>
                          <div className="flex justify-between gap-2"><span>1 × Lime soda</span><span className="font-mono text-muted">03</span></div>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-line pt-2 text-[9.5px] text-muted">
                          <span>Table 07 · 2 guests</span>
                          <span className="font-mono">19:38</span>
                        </div>
                      </div>

                      <div className="rounded-lg border border-line bg-paper p-3">
                        <div className="space-y-1 font-mono text-[10.5px] text-ink-soft">
                          <div className="flex justify-between"><span>Subtotal</span><span>₹2,240.00</span></div>
                          <div className="flex justify-between text-muted"><span>GST 5%</span><span>₹112.00</span></div>
                          <div className="flex justify-between text-muted"><span>Service 5%</span><span>₹112.00</span></div>
                        </div>
                        <div className="mt-2 flex items-center justify-between border-t border-dashed border-line-strong pt-2">
                          <span className="text-[10px] text-muted">Total</span>
                          <span className="font-mono text-[13px] font-medium text-ink">₹2,464.00</span>
                        </div>
                        <div className="mt-2 flex items-center justify-between">
                          <span className="-rotate-2 rounded border border-sage/40 bg-sage-bg px-1.5 py-0.5 text-[9px] font-medium text-[#3D5233]">
                            PAID · UPI
                          </span>
                          <span className="font-mono text-[9px] text-muted">INV-BLR-0912</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line pt-2.5 text-[10px] text-muted">
                    <span className="inline-flex items-center gap-1.5">
                      <span className="relative flex h-1.5 w-1.5">
                        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-saffron opacity-50" />
                        <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-saffron" />
                      </span>
                      3 tickets in the pass
                    </span>
                    <span>5 on shift · 0 voids</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* STRIP */}
        <div className="overflow-hidden border-y border-line bg-bottle py-3 text-paper">
          <div className="flex w-max animate-marquee items-center gap-8 whitespace-nowrap px-4 [animation-play-state:running] motion-reduce:animate-none">
            {[...strip, ...strip].map((item, i) => (
              <span key={`${item}-${i}`} className="inline-flex items-center gap-8 text-[11.5px] tracking-wide text-paper/70">
                {item}
                <span className="h-1 w-1 rounded-full bg-saffron/70" />
              </span>
            ))}
          </div>
        </div>

        {/* THREE RHYTHMS */}
        <section id="product" className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
          <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
            <h2 className="font-display text-[38px] leading-[1.02] tracking-[-0.035em] text-ink sm:text-[50px]">
              One system.
              <br />
              <span className="italic text-muted">Three rhythms.</span>
            </h2>
            <p className="max-w-xl text-[14.5px] leading-[1.75] text-ink-soft lg:pb-2">
              The dining room moves fast. The pass moves faster. The front desk moves in days, not minutes.
              Mise gives each one its own surface, then keeps them on the same ledger.
            </p>
          </div>

          <div className="mt-10 grid gap-4 lg:grid-cols-12">
            <article className="relative overflow-hidden rounded-2xl border border-line bg-card p-5 sm:p-7 lg:col-span-7">
              <div className="flex items-center gap-2 text-[11.5px] text-muted">
                <Layers3 className="h-3.5 w-3.5" /> Service
              </div>
              <h3 className="mt-3 max-w-md font-display text-[27px] leading-[1.1] tracking-[-0.025em] text-ink sm:text-[32px]">
                The floor, without the guesswork.
              </h3>
              <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-muted">
                See which tables are seated, which are waiting on the pass, and which need the bill —
                before a guest has to ask.
              </p>
              <div className="mt-6 grid gap-3 sm:grid-cols-[0.95fr_1.05fr]">
                <div className="rounded-lg border border-line bg-paper p-3">
                  <div className="mb-2 flex items-center justify-between text-[10.5px] text-muted">
                    <span>Main floor</span>
                    <span className="font-mono">gap 14%</span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {tables.slice(0, 12).map((t) => (
                      <div key={t.n} className={`flex h-9 items-center justify-center rounded border font-mono text-[10px] ${tableClass[t.s]}`}>
                        {t.n}
                      </div>
                    ))}
                  </div>
                </div>
                <div className="rounded-lg border border-line bg-bone/50 p-3">
                  <div className="flex items-center justify-between text-[10.5px]">
                    <span className="font-mono text-muted">ORD-BLR-7719</span>
                    <span className="rounded-full border border-[#E3C68C] bg-saffron-soft px-1.5 py-0.5 text-[9px] text-[#6B4710]">Served</span>
                  </div>
                  <div className="mt-2 space-y-1.5 text-[11.5px]">
                    <div className="flex justify-between"><span>Masala dosa</span><span className="font-mono text-muted">×2</span></div>
                    <div className="flex justify-between"><span>Filter coffee</span><span className="font-mono text-muted">×2</span></div>
                    <div className="flex justify-between"><span>Kesari bath</span><span className="font-mono text-muted">×1</span></div>
                  </div>
                  <div className="mt-2.5 flex items-center justify-between border-t border-line pt-2 text-[10px] text-muted">
                    <span>Table 03 · 4 guests</span>
                    <span className="font-mono text-ink">₹486.00</span>
                  </div>
                </div>
              </div>
            </article>

            <article className="relative overflow-hidden rounded-2xl border border-bottle bg-bottle p-5 text-paper sm:p-7 lg:col-span-5">
              <div aria-hidden className="pointer-events-none absolute inset-0 bg-dot-grid opacity-40" />
              <div className="relative">
                <div className="flex items-center gap-2 text-[11.5px] text-paper/55">
                  <ChefHat className="h-3.5 w-3.5" /> Kitchen
                </div>
                <h3 className="mt-3 font-display text-[27px] leading-[1.1] tracking-[-0.025em] sm:text-[32px]">
                  The pass, at a glance.
                </h3>
                <p className="mt-2.5 text-[13.5px] leading-relaxed text-paper/65">
                  Tickets split by station. Timers that age honestly. A single tap from fire to pass.
                </p>
                <div className="mt-6 space-y-2">
                  {[
                    { t: 'KOT · Grill', n: '04:12', s: 'Cooking', tone: 'bg-saffron' },
                    { t: 'KOT · Bar', n: '01:38', s: 'New', tone: 'bg-paper/70' },
                    { t: 'KOT · Bakery', n: '07:55', s: 'In the pass', tone: 'bg-sage' },
                  ].map((k) => (
                    <div key={k.t} className="flex items-center gap-3 rounded-lg border border-paper/15 bg-cellar/80 px-3 py-2.5">
                      <span className={`h-1.5 w-1.5 rounded-full ${k.tone}`} />
                      <span className="text-[11.5px] text-paper/80">{k.t}</span>
                      <span className="ml-auto font-mono text-[12px] text-paper">{k.n}</span>
                      <span className="rounded border border-paper/15 px-1.5 py-0.5 text-[9px] text-paper/55">{k.s}</span>
                    </div>
                  ))}
                </div>
                <div className="mt-5 flex items-center gap-2 text-[10.5px] text-paper/45">
                  <Clock3 className="h-3 w-3" /> Timers start at fire, not at print.
                </div>
              </div>
            </article>

            <article id="hospitality" className="rounded-2xl border border-line bg-bone/50 p-5 sm:p-7 lg:col-span-12">
              <div className="grid gap-6 lg:grid-cols-[0.85fr_1.15fr] lg:items-center">
                <div>
                  <div className="flex items-center gap-2 text-[11.5px] text-muted">
                    <BedDouble className="h-3.5 w-3.5" /> Hospitality
                  </div>
                  <h3 className="mt-3 font-display text-[27px] leading-[1.1] tracking-[-0.025em] text-ink sm:text-[32px]">
                    Rooms, guests, and the quiet turn.
                  </h3>
                  <p className="mt-2.5 max-w-md text-[13.5px] leading-relaxed text-muted">
                    Reservations become arrivals. Check-outs become housekeeping turns. Room service
                    lands on the folio — not on a napkin.
                  </p>
                  <Link
                    href="/register"
                    className="mt-5 inline-flex items-center gap-1.5 border-b border-ink pb-1 text-[13px] font-medium text-ink transition-colors hover:border-saffron hover:text-[#8A5B13]"
                  >
                    Add hotel operations <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div className="rounded-lg border border-line bg-card p-3.5">
                    <div className="text-[10.5px] text-muted">Arrivals today</div>
                    <div className="mt-2 space-y-2">
                      {[
                        ['A. Menon', '204', 'Ready'],
                        ['S. Iyer', '112', 'Cleaning'],
                        ['R. Kapoor', '301', 'Ready'],
                      ].map(([name, room, status]) => (
                        <div key={name} className="flex items-center gap-2 text-[11.5px]">
                          <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-bone text-[9px] font-medium text-ink-soft">
                            {name.split(' ').map((p) => p[0]).join('')}
                          </span>
                          <span className="text-ink">{name}</span>
                          <span className="ml-auto font-mono text-[10px] text-muted">#{room}</span>
                          <span className={`rounded-full px-1.5 py-0.5 text-[9px] ${status === 'Ready' ? 'bg-sage-bg text-[#3D5233]' : 'bg-amber-bg text-[#7A5310]'}`}>
                            {status}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="rounded-lg border border-line bg-card p-3.5">
                    <div className="text-[10.5px] text-muted">Folio · Room 204</div>
                    <div className="mt-2 space-y-1.5 font-mono text-[10.5px] text-ink-soft">
                      <div className="flex justify-between"><span>Room · 2 nights</span><span>₹9,000.00</span></div>
                      <div className="flex justify-between"><span>Room service</span><span>₹640.00</span></div>
                      <div className="flex justify-between"><span>Laundry</span><span>₹180.00</span></div>
                    </div>
                    <div className="mt-2 flex justify-between border-t border-dashed border-line-strong pt-2 text-[11px]">
                      <span className="text-muted">Balance</span>
                      <span className="font-mono font-medium text-ink">₹9,820.00</span>
                    </div>
                  </div>
                </div>
              </div>
            </article>
          </div>
        </section>

        {/* QUIET DETAILS */}
        <section className="border-y border-line bg-bone/40">
          <div className="mx-auto grid max-w-[1240px] gap-12 px-5 py-20 sm:px-8 lg:grid-cols-[0.82fr_1.18fr] lg:gap-16 lg:py-28">
            <div className="lg:sticky lg:top-24 lg:self-start">
              <div className="text-[11.5px] text-muted">The quiet details</div>
              <h2 className="mt-3 font-display text-[38px] leading-[1.02] tracking-[-0.035em] text-ink sm:text-[46px]">
                Built for the
                <br />
                <span className="italic">morning after.</span>
              </h2>
              <p className="mt-4 max-w-sm text-[13.5px] leading-[1.75] text-ink-soft">
                Anyone can draw a dashboard. Mise is opinionated about the parts nobody photographs:
                rounding, reversals, failed tickets, and the audit trail.
              </p>

              <div className="relative mt-8 max-w-[300px] -rotate-1 rounded-lg border border-line bg-card p-4 shadow-lift">
                <div className="text-center">
                  <div className="font-display text-[18px] text-ink">Mise</div>
                  <div className="text-[9px] text-muted">Indiranagar · GSTIN 29ABCDE1234F1Z5</div>
                </div>
                <div className="my-3 border-t border-dashed border-line-strong" />
                <div className="space-y-1 font-mono text-[10px] text-ink-soft">
                  <div className="flex justify-between"><span>2 × Truffle khichdi</span><span>1,120.00</span></div>
                  <div className="flex justify-between"><span>1 × Prawns</span><span>680.00</span></div>
                  <div className="flex justify-between"><span>2 × Lime soda</span><span>240.00</span></div>
                  <div className="flex justify-between"><span>1 × Dessert</span><span>200.00</span></div>
                </div>
                <div className="my-2 border-t border-dashed border-line-strong" />
                <div className="space-y-1 font-mono text-[10px]">
                  <div className="flex justify-between text-muted"><span>Subtotal</span><span>2,240.00</span></div>
                  <div className="flex justify-between text-muted"><span>GST 5%</span><span>112.00</span></div>
                  <div className="flex justify-between text-muted"><span>Service 5%</span><span>112.00</span></div>
                  <div className="flex justify-between pt-1 text-[12px] font-medium text-ink"><span>Total</span><span>₹2,464.00</span></div>
                </div>
                <div className="mt-3 flex items-center justify-between">
                  <div className="-rotate-3 rounded border border-sage/50 px-2 py-0.5 font-mono text-[9px] tracking-widest text-sage">
                    SETTLED
                  </div>
                  <div className="flex h-6 items-end gap-[2px]" aria-hidden>
                    {[3, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5].map((h, i) => (
                      <span key={i} className="w-[1.5px] bg-ink" style={{ height: `${h * 2}px` }} />
                    ))}
                  </div>
                </div>
                <div className="mt-2 text-center text-[8px] text-muted">Paise-precise · thank you for dining with us</div>
              </div>
            </div>

            <div>
              {detailRows.map((row) => (
                <div
                  key={row.n}
                  className="group grid gap-2 border-t border-line py-5 transition-colors first:border-t-0 hover:bg-card/70 sm:grid-cols-[42px_1fr_auto] sm:gap-5 sm:px-3"
                >
                  <span className="font-mono text-[11px] text-muted">{row.n}</span>
                  <div>
                    <h3 className="font-display text-[20px] leading-snug text-ink">{row.title}</h3>
                    <p className="mt-1.5 max-w-xl text-[13px] leading-relaxed text-muted">{row.body}</p>
                  </div>
                  <span className="self-start whitespace-nowrap rounded-full border border-line bg-bone px-2.5 py-1 text-[10.5px] text-ink-soft">
                    {row.tag}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ROLES */}
        <section className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
          <div className="grid gap-6 lg:grid-cols-[1fr_1fr] lg:items-end">
            <div>
              <div className="text-[11.5px] text-muted">Built for the whole house</div>
              <h2 className="mt-3 font-display text-[38px] leading-[1.02] tracking-[-0.035em] text-ink sm:text-[46px]">
                Everyone gets
                <br />
                <span className="italic">their own room.</span>
              </h2>
            </div>
            <p className="max-w-md text-[13.5px] leading-[1.75] text-ink-soft lg:pb-2">
              Mise is one product with many front doors. Roles come from the same permission model that
              guards the API, so the screen and the server always agree.
            </p>
          </div>

          <div className="mt-9 overflow-hidden rounded-xl border border-line bg-card">
            <div className="hidden grid-cols-[0.8fr_1.4fr_0.7fr] gap-4 border-b border-line px-5 py-2.5 text-[10.5px] text-muted sm:grid">
              <span>Role</span>
              <span>What they see</span>
              <span className="text-right">Signature move</span>
            </div>
            {roles.map((r) => (
              <div
                key={r.role}
                className="grid gap-1 border-b border-line px-5 py-4 transition-colors last:border-0 hover:bg-bone/40 sm:grid-cols-[0.8fr_1.4fr_0.7fr] sm:items-center sm:gap-4"
              >
                <span className="inline-flex items-center gap-2 text-[13.5px] font-medium text-ink">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full border border-line bg-bone text-muted">
                    <Users className="h-3 w-3" />
                  </span>
                  {r.role}
                </span>
                <span className="text-[12.5px] text-muted">{r.sees}</span>
                <span className="text-[11.5px] text-ink-soft sm:text-right">{r.move}</span>
              </div>
            ))}
          </div>
        </section>

        {/* PRESETS */}
        <section id="presets" className="border-t border-line bg-bone/40">
          <div className="mx-auto max-w-[1240px] px-5 py-20 sm:px-8 lg:py-28">
            <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr] lg:items-end">
              <div>
                <div className="text-[11.5px] text-muted">Start where you are</div>
                <h2 className="mt-3 font-display text-[38px] leading-[1.02] tracking-[-0.035em] text-ink sm:text-[46px]">
                  Five ways to
                  <br />
                  <span className="italic">set the table.</span>
                </h2>
              </div>
              <p className="max-w-md text-[13.5px] leading-[1.75] text-ink-soft lg:pb-2">
                Choose a preset at signup. Mise creates the right modules, features, and kitchen
                stations — then you can change any of it later.
              </p>
            </div>
            <div className="mt-9">
              <VenuePresets />
            </div>
          </div>
        </section>

        {/* CTA */}
        <section className="mx-auto max-w-[1240px] px-5 py-16 sm:px-8 lg:py-24">
          <div className="rail-texture relative overflow-hidden rounded-2xl px-6 py-14 text-paper sm:px-12 sm:py-20">
            <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full border border-paper/10" />
            <div aria-hidden className="pointer-events-none absolute -bottom-32 -left-16 h-80 w-80 rounded-full border border-paper/10" />
            <div className="relative max-w-2xl">
              <div className="inline-flex items-center gap-2 rounded-full border border-paper/20 px-3 py-1 text-[11px] text-paper/70">
                <Sparkles className="h-3 w-3 text-saffron" /> A calmer service starts here
              </div>
              <h2 className="mt-5 font-display text-[40px] leading-[1.02] tracking-[-0.035em] sm:text-[54px]">
                Set the table.
                <br />
                <span className="italic text-[#E9C98B]">Mise handles the rest.</span>
              </h2>
              <p className="mt-4 max-w-lg text-[14px] leading-[1.75] text-paper/70">
                Bring your floor, your menu, and your people. We will keep the tickets moving and the
                numbers honest.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link
                  href="/register"
                  className="inline-flex h-11 items-center gap-2 rounded-lg bg-paper px-5 text-[14px] font-medium text-bottle transition-colors hover:bg-bone"
                >
                  Start free <ArrowRight className="h-4 w-4" />
                </Link>
                <Link
                  href="/login"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-paper/30 px-5 text-[14px] font-medium text-paper transition-colors hover:bg-paper/10"
                >
                  Sign in
                </Link>
                <a
                  href="https://github.com/utkarshkumarsinghcg-cmyk/RMS/releases/latest/download/mise-staff-android.apk"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex h-11 items-center gap-2 rounded-lg border border-paper/30 px-5 text-[14px] font-medium text-paper transition-colors hover:bg-paper/10"
                >
                  <QrCode className="h-4 w-4 text-saffron" /> Get Android APK
                </a>
              </div>
              <div className="mt-7 flex flex-wrap gap-x-5 gap-y-2 text-[11px] text-paper/50">
                <span className="inline-flex items-center gap-1.5"><Check className="h-3 w-3" /> No card required</span>
                <span className="inline-flex items-center gap-1.5"><QrCode className="h-3 w-3" /> QR cards included</span>
                <span className="inline-flex items-center gap-1.5"><ShieldCheck className="h-3 w-3" /> Tenant-isolated data</span>
              </div>
            </div>
            <div className="mt-8 flex items-center gap-4 rounded-xl border border-paper/15 bg-cellar/90 p-3.5 lg:absolute lg:bottom-10 lg:right-10 lg:mt-0 lg:w-72">
              <div className="shrink-0 overflow-hidden rounded-lg bg-paper p-1.5">
                <img
                  src="https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=https%3A%2F%2Fgithub.com%2Futkarshkumarsinghcg-cmyk%2FRMS%2Freleases%2Flatest%2Fdownload%2Fmise-staff-android.apk"
                  alt="Scan QR to download Mise Staff Android APK"
                  width={84}
                  height={84}
                  className="h-[84px] w-[84px]"
                  loading="lazy"
                />
              </div>
              <div className="min-w-0">
                <div className="font-mono text-[9px] uppercase tracking-[0.16em] text-[#E9C98B]">
                  Scan to install
                </div>
                <div className="mt-1 text-[13px] font-medium text-paper">Mise Staff Android App</div>
                <p className="mt-1 text-[11px] leading-snug text-paper/65">
                  Point your phone camera to download the Android APK directly.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto max-w-[1240px] px-5 py-12 sm:px-8">
          <div className="grid gap-10 sm:grid-cols-2 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
            <div>
              <Logo size={26} />
              <p className="mt-3 max-w-[220px] text-[12.5px] leading-relaxed text-muted">
                From <em className="font-display italic">mise en place</em> — everything in its place.
                An operating system for hospitality.
              </p>
              <div className="mt-4 flex items-center gap-2 text-[10.5px] text-muted">
                <span className="h-1.5 w-1.5 rounded-full bg-sage" /> All systems calm
              </div>
            </div>
            <FooterCol title="Product" links={[['Floor plan', '/tables'], ['Counter POS', '/qsr'], ['Kitchen display', '/kitchen'], ['QR menu', '/qr']]} />
            <FooterCol title="Hospitality" links={[['Reservations', '/reservations'], ['Rooms', '/rooms'], ['Guests', '/guests'], ['Reports', '/reports']]} />
            <FooterCol title="Get started" links={[['Create an account', '/register'], ['Sign in', '/login'], ['Forgot password', '/forgot-password'], ['Staff invite', '/accept-invite']]} />
          </div>
          <div className="mt-10 flex flex-col gap-3 border-t border-line pt-5 text-[11px] text-muted sm:flex-row sm:items-center sm:justify-between">
            <span>© 2026 Mise. Built for the floor.</span>
            <span className="inline-flex items-center gap-4">
              <span className="inline-flex items-center gap-1.5"><ReceiptText className="h-3 w-3" /> Paise-precise billing</span>
              <span className="inline-flex items-center gap-1.5"><Printer className="h-3 w-3" /> Print-ready</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

function FooterCol({ title, links }: { title: string; links: Array<[string, string]> }) {
  return (
    <div>
      <div className="text-[11px] font-medium text-ink">{title}</div>
      <ul className="mt-3 space-y-2">
        {links.map(([label, href]) => (
          <li key={href}>
            <Link href={href} className="text-[12px] text-muted transition-colors hover:text-ink">
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
