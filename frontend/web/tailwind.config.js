/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './src/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        ink: '#16211C',
        'ink-soft': '#3C4A43',
        bottle: '#13251F',
        cellar: '#1C332B',
        paper: '#FBF9F3',
        card: '#FFFDF8',
        bone: '#F2EFE6',
        line: '#DFDACD',
        'line-strong': '#C9C2B1',
        saffron: '#C6861F',
        'saffron-soft': '#F3E3C3',
        oxblood: '#7C2A2E',
        sage: '#5C7250',
        'sage-bg': '#E6EDE0',
        'amber-bg': '#F6E7C8',
        'red-bg': '#F6E3E1',
        'blue-bg': '#E3E9EE',
        'blue-ink': '#33546B',
        muted: '#6E756D',
      },
      fontFamily: {
        display: ['Fraunces', 'Georgia', 'Cambria', 'serif'],
        sans: ['"Familjen Grotesk"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
        mono: ['"Spline Sans Mono"', 'ui-monospace', 'SFMono-Regular', 'monospace'],
      },
      borderRadius: {
        DEFAULT: '8px',
      },
      boxShadow: {
        lift: '0 1px 0 rgba(22, 33, 28, 0.04), 0 12px 32px -24px rgba(22, 33, 28, 0.35)',
        hard: '4px 4px 0 rgba(22, 33, 28, 0.9)',
      },
      keyframes: {
        rise: {
          '0%': { opacity: '0', transform: 'translateY(10px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        pulseDot: {
          '0%, 100%': { transform: 'scale(1)', opacity: '1' },
          '50%': { transform: 'scale(1.35)', opacity: '0.55' },
        },
        ring: {
          '0%': { transform: 'scale(0.9)', opacity: '0.6' },
          '80%, 100%': { transform: 'scale(1.8)', opacity: '0' },
        },
        marquee: {
          '0%': { transform: 'translateX(0)' },
          '100%': { transform: 'translateX(-50%)' },
        },
      },
      animation: {
        rise: 'rise 0.7s cubic-bezier(0.2, 0.7, 0.2, 1) both',
        'pulse-dot': 'pulseDot 2.4s ease-in-out infinite',
        ring: 'ring 2.4s cubic-bezier(0.2, 0.7, 0.2, 1) infinite',
        marquee: 'marquee 38s linear infinite',
      },
      backgroundImage: {
        'dot-grid': 'radial-gradient(circle at 1px 1px, rgba(251,249,243,0.16) 1px, transparent 0)',
        'paper-grid': 'linear-gradient(#DFDACD 1px, transparent 1px), linear-gradient(90deg, #DFDACD 1px, transparent 1px)',
      },
    },
  },
  plugins: [],
};
