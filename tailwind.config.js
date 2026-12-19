import animate from 'tailwindcss-animate'

/** @type {import('tailwindcss').Config} */

// Every name here points at a variable in src/tokens.css (see
// docs/design/target.md). The first group are shadcn/ui names; the second are
// legacy names kept for screens not yet redesigned. No raw colours here.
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
        background: rgb('--background'),
        foreground: rgb('--foreground'),
        card: { DEFAULT: rgb('--card'), foreground: rgb('--card-foreground') },
        popover: { DEFAULT: rgb('--popover'), foreground: rgb('--popover-foreground') },
        secondary: { DEFAULT: rgb('--secondary'), foreground: rgb('--secondary-foreground') },
        muted: { DEFAULT: rgb('--muted'), foreground: rgb('--muted-foreground') },
        accent: { DEFAULT: rgb('--accent'), foreground: rgb('--accent-foreground') },
        'status-done': { DEFAULT: rgb('--status-done'), foreground: rgb('--status-done-foreground') },
        destructive: { DEFAULT: rgb('--destructive'), foreground: rgb('--destructive-foreground') },
        border: { DEFAULT: rgb('--border'), strong: rgb('--border-strong') },
        input: rgb('--input'),
        ring: rgb('--ring'),
        severity: {
          neutral: { DEFAULT: rgb('--severity-neutral'), tint: rgb('--severity-neutral-tint') },
          minor: { DEFAULT: rgb('--severity-minor'), tint: rgb('--severity-minor-tint') },
          medium: { DEFAULT: rgb('--severity-medium'), tint: rgb('--severity-medium-tint') },
          severe: { DEFAULT: rgb('--severity-severe'), tint: rgb('--severity-severe-tint') },
          dangerous: {
            DEFAULT: rgb('--severity-dangerous'),
            tint: rgb('--severity-dangerous-tint'),
            foreground: rgb('--severity-dangerous-foreground'),
          },
        },

        // legacy
        bg: rgb('--bg'),
        surface: rgb('--surface'),
        fill: rgb('--fill'),
        ink: rgb('--text'),
        ink2: rgb('--text-2'),
        line: rgb('--border'),
        line2: rgb('--border-strong'),
        primary: { DEFAULT: rgb('--primary'), foreground: rgb('--primary-foreground') },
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
        sans: ['"Instrument Sans Variable"', '"Instrument Sans"', 'system-ui', '-apple-system', 'sans-serif'],
      },
      // rem based so the "Larger text" toggle scales everything
      // target.md §6 type scale (px at 100%): 28 24 20 16 15 14 13 11
      fontSize: {
        display: ['1.75rem', { lineHeight: '2.125rem', letterSpacing: '-0.02em', fontWeight: '600' }],
        title: ['1.5rem', { lineHeight: '1.875rem', letterSpacing: '-0.018em', fontWeight: '600' }],
        heading: ['1.25rem', { lineHeight: '1.625rem', letterSpacing: '-0.012em', fontWeight: '600' }],
        headline: ['1rem', { lineHeight: '1.375rem', letterSpacing: '-0.005em', fontWeight: '600' }],
        callout: ['0.875rem', { lineHeight: '1.25rem' }],
        micro: ['0.6875rem', { lineHeight: '0.875rem', letterSpacing: '0.01em', fontWeight: '500' }],
        // legacy sizes below
        section: ['1.25rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        lede: ['1.125rem', { lineHeight: '1.5' }],
        body: ['0.9375rem', { lineHeight: '1.375rem' }],
        label: ['0.9375rem', { lineHeight: '1.35', fontWeight: '600' }],
        small: ['0.9375rem', { lineHeight: '1.45' }],
        tiny: ['0.875rem', { lineHeight: '1.35' }],
        caption: ['0.8125rem', { lineHeight: '1.125rem' }],
        stat: ['1.75rem', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '700' }],
      },
      // target.md §6 radii: pill, xl 28 (hero, sheets), lg 20 (cards, tiles),
      // md 14 (row blocks, inputs), sm 12 (icon buttons, thumbnails)
      borderRadius: {
        sm: '12px',
        md: '14px',
        lg: '20px',
        xl: '28px',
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
        float: 'var(--shadow-float)',
        raised: 'var(--shadow-raised)',
        overlay: 'var(--shadow-overlay)',
        focus: '0 0 0 3px rgb(var(--ring) / 0.25)',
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
  plugins: [animate],
}
