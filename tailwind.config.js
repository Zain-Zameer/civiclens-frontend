/** @type {import('tailwindcss').Config} */

// Every name here points at a variable in src/tokens.css. Components use these
// names only; see DESIGN.md. Nothing in this file is a raw colour.
const rgb = (v) => `rgb(var(${v}) / <alpha-value>)`

const DAMAGE = ['minor', 'medium', 'severe', 'dangerous']
const damageColors = Object.fromEntries(
  DAMAGE.flatMap((d) => [
    [`dmg-${d}`, rgb(`--dmg-${d}`)],
    [`dmg-${d}-tint`, rgb(`--dmg-${d}-tint`)],
    [`dmg-${d}-ink`, rgb(`--dmg-${d}-ink`)],
  ]),
)
const sevColors = Object.fromEntries(
  [1, 2, 3, 4, 5].flatMap((n) => [
    [`sev${n}`, rgb(`--sev-${n}`)],
    [`sev${n}-tint`, rgb(`--sev-${n}-tint`)],
    [`sev${n}-ink`, rgb(`--sev-${n}-ink`)],
  ]),
)

export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: rgb('--bg'),
        surface: rgb('--surface'),
        fill: rgb('--fill'),
        ink: rgb('--text'),
        ink2: rgb('--text-2'),
        muted: rgb('--text-muted'),
        line: rgb('--border'),
        line2: rgb('--border-strong'),
        primary: rgb('--primary'),
        'primary-hover': rgb('--primary-hover'),
        'primary-tint': rgb('--primary-tint'),
        'on-primary': rgb('--on-primary'),
        yellow: rgb('--yellow'),
        'on-yellow': rgb('--on-yellow'),
        danger: rgb('--danger'),
        'danger-tint': rgb('--danger-tint'),
        'on-danger': rgb('--on-danger'),
        success: rgb('--success'),
        'success-tint': rgb('--success-tint'),
        media: rgb('--media'),
        'on-media': rgb('--on-media'),
        ...damageColors,
        ...sevColors,
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      // rem based so the "Larger text" toggle scales everything
      fontSize: {
        display: ['2rem', { lineHeight: '1.15', letterSpacing: '-0.022em', fontWeight: '700' }],
        title: ['1.625rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        section: ['1.25rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        lede: ['1.125rem', { lineHeight: '1.5' }],
        body: ['1.0625rem', { lineHeight: '1.55' }],
        label: ['0.9375rem', { lineHeight: '1.35', fontWeight: '600' }],
        small: ['0.9375rem', { lineHeight: '1.45' }],
        tiny: ['0.875rem', { lineHeight: '1.35' }],
        caption: ['0.8125rem', { lineHeight: '1.2', letterSpacing: '0.01em', fontWeight: '600' }],
        stat: ['1.75rem', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      borderRadius: {
        hair: '2px',
        tag: '8px',
        input: '12px',
        card: '16px',
        sheet: '20px',
        frame: '28px',
      },
      borderWidth: {
        1.5: '1.5px',
        3: '3px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        raised: 'var(--shadow-raised)',
        overlay: 'var(--shadow-overlay)',
        focus: '0 0 0 3px rgb(var(--primary) / 0.25)',
        'focus-danger': '0 0 0 3px rgb(var(--danger) / 0.25)',
      },
      spacing: {
        screen: 'var(--space-screen)',
        tap: 'var(--tap)',
        control: 'var(--control)',
        'control-sm': 'var(--control-sm)',
        thumb: 'var(--thumb)',
        tabbar: 'var(--tabbar)',
      },
      minHeight: {
        tap: 'var(--tap)',
        control: 'var(--control)',
        'control-sm': 'var(--control-sm)',
      },
      minWidth: {
        tap: 'var(--tap)',
      },
      maxWidth: {
        phone: '412px',
        prose: '65ch',
      },
      maxHeight: {
        phone: '880px',
        sheet: '88%',
      },
      aspectRatio: {
        photo: '4 / 3',
        wide: '16 / 10',
      },
      zIndex: {
        base: '0',
        raised: '10',
        sticky: '20',
        nav: '30',
        scrim: '40',
        sheet: '50',
        toast: '60',
      },
      outlineWidth: {
        focus: 'var(--focus-width)',
      },
      transitionDuration: {
        instant: 'var(--dur-instant)',
        fast: 'var(--dur-fast)',
        base: 'var(--dur-base)',
        slow: 'var(--dur-slow)',
      },
      transitionTimingFunction: {
        out: 'var(--ease-out)',
        move: 'var(--ease-move)',
        exit: 'var(--ease-exit)',
      },
      keyframes: {
        sweep: { '0%': { top: '0%' }, '100%': { top: '100%' } },
        pulsedot: {
          '0%,100%': { boxShadow: '0 0 0 0 rgb(var(--danger) / 0.45)' },
          '70%': { boxShadow: '0 0 0 6px rgb(var(--danger) / 0)' },
        },
        shimmer: { '0%': { backgroundPosition: '-150% 0' }, '100%': { backgroundPosition: '250% 0' } },
        nudge: {
          '0%,100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-4px)' },
          '75%': { transform: 'translateX(4px)' },
        },
      },
      animation: {
        // continuous status indicators only (AI working, live feed)
        sweep: 'sweep 1.6s cubic-bezier(0.65, 0, 0.35, 1) infinite alternate',
        pulsedot: 'pulsedot 1.8s ease-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        nudge: 'nudge 0.3s ease-in-out',
      },
    },
  },
  plugins: [],
}
