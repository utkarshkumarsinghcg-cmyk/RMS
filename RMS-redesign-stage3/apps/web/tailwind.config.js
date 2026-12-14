const colors = require('tailwindcss/colors');

/**
 * RMS design tokens.
 *
 * `brand`  – aubergine (product colour). Chosen to sit clear of the four status
 *            hues (green / blue / amber / red) so a brand surface is never
 *            mistaken for a state.
 * `slate`  – deliberately aliased to warm stone neutrals. Existing screens use
 *            `slate-*` heavily; remapping here re-skins them consistently while
 *            they are rebuilt page by page. New code should prefer `ink-*`.
 * `indigo` – aliased to `brand` for the same reason (legacy screens used it
 *            as a second brand colour).
 *
 * Contrast (WCAG 2.1, computed): white/brand-600 9.0:1, brand-700/brand-50 10.3:1,
 * stone-500/white 4.8:1, white/red-700 6.5:1. stone-400 on white is 2.5:1 and
 * must not carry text (placeholders use stone-500).
 */
const brand = {
  50: '#F8F3FB',
  100: '#EFE5F5',
  200: '#DDC8EA',
  300: '#C2A0D8',
  400: '#A074BD',
  500: '#7F4C9E',
  600: '#65337F',
  700: '#522868',
  800: '#3B1D4E',
  900: '#2A1438',
  950: '#1B0C25',
};

/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        brand,
        indigo: brand,
        slate: colors.stone,
        ink: colors.stone,
        surface: {
          light: '#FAF9F7',
          card: '#FFFFFF',
          border: '#E7E5E4',
        },
        status: {
          success: '#047857',
          'success-bg': '#ECFDF5',
          info: '#1D4ED8',
          'info-bg': '#EFF6FF',
          warning: '#92400E',
          'warning-bg': '#FFFBEB',
          danger: '#B91C1C',
          'danger-bg': '#FEF2F2',
        },
        // Kitchen display – saturated, peripheral-vision readable states.
        kds: {
          bg: '#12100F',
          card: '#1F1B19',
          line: '#3A3330',
          fresh: '#15803D',
          warn: '#B45309',
          late: '#B91C1C',
        },
      },
      fontFamily: {
        sans: ['var(--font-geist-sans)', 'system-ui', '-apple-system', 'Segoe UI', 'sans-serif'],
        mono: ['var(--font-geist-mono)', 'ui-monospace', 'SFMono-Regular', 'Menlo', 'monospace'],
      },
      borderRadius: {
        xl: '0.75rem',
        '2xl': '1rem',
      },
      boxShadow: {
        card: '0 1px 2px 0 rgb(28 25 23 / 0.05), 0 0 0 1px rgb(28 25 23 / 0.04)',
        pop: '0 12px 32px -8px rgb(28 25 23 / 0.18), 0 0 0 1px rgb(28 25 23 / 0.05)',
      },
      keyframes: {
        'fade-in': { from: { opacity: '0' }, to: { opacity: '1' } },
        'slide-in-right': {
          from: { transform: 'translateX(100%)' },
          to: { transform: 'translateX(0)' },
        },
        'rise-in': {
          from: { opacity: '0', transform: 'translateY(6px)' },
          to: { opacity: '1', transform: 'translateY(0)' },
        },
        'ticket-flash': {
          '0%, 100%': { boxShadow: '0 0 0 0 rgb(255 255 255 / 0)' },
          '50%': { boxShadow: '0 0 0 6px rgb(255 255 255 / 0.35)' },
        },
      },
      animation: {
        'fade-in': 'fade-in 150ms ease-out',
        'slide-in-right': 'slide-in-right 220ms cubic-bezier(0.22, 1, 0.36, 1)',
        'rise-in': 'rise-in 180ms ease-out',
        'ticket-flash': 'ticket-flash 1.2s ease-in-out 2',
      },
    },
  },
  plugins: [],
};
