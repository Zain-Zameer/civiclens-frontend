/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        bg: 'rgb(var(--bg) / <alpha-value>)',
        surface: 'rgb(var(--surface) / <alpha-value>)',
        fill: 'rgb(var(--fill) / <alpha-value>)',
        ink: 'rgb(var(--text) / <alpha-value>)',
        ink2: 'rgb(var(--text-2) / <alpha-value>)',
        muted: 'rgb(var(--text-muted) / <alpha-value>)',
        line: 'rgb(var(--border) / <alpha-value>)',
        line2: 'rgb(var(--border-strong) / <alpha-value>)',
        primary: 'rgb(var(--primary) / <alpha-value>)',
        'primary-hover': 'rgb(var(--primary-hover) / <alpha-value>)',
        'primary-tint': 'rgb(var(--primary-tint) / <alpha-value>)',
        'on-primary': 'rgb(var(--on-primary) / <alpha-value>)',
        yellow: 'rgb(var(--yellow) / <alpha-value>)',
        danger: 'rgb(var(--danger) / <alpha-value>)',
        'danger-tint': 'rgb(var(--danger-tint) / <alpha-value>)',
        sev1: 'rgb(var(--sev-1) / <alpha-value>)',
        sev2: 'rgb(var(--sev-2) / <alpha-value>)',
        sev3: 'rgb(var(--sev-3) / <alpha-value>)',
        sev4: 'rgb(var(--sev-4) / <alpha-value>)',
        sev5: 'rgb(var(--sev-5) / <alpha-value>)',
      },
      fontFamily: {
        sans: ['"Inter Variable"', 'Inter', 'system-ui', '-apple-system', 'sans-serif'],
      },
      // rem based so the "Larger text" toggle scales everything
      fontSize: {
        display: ['2rem', { lineHeight: '1.15', letterSpacing: '-0.022em', fontWeight: '700' }],
        title: ['1.75rem', { lineHeight: '1.2', letterSpacing: '-0.02em', fontWeight: '700' }],
        section: ['1.25rem', { lineHeight: '1.3', letterSpacing: '-0.01em', fontWeight: '600' }],
        lede: ['1.125rem', { lineHeight: '1.5' }],
        body: ['1.0625rem', { lineHeight: '1.55' }],
        label: ['0.9375rem', { lineHeight: '1.35', fontWeight: '600' }],
        small: ['0.9375rem', { lineHeight: '1.45' }],
        stat: ['2rem', { lineHeight: '1', letterSpacing: '-0.02em', fontWeight: '700' }],
        tiny: ['0.875rem', { lineHeight: '1.35' }],
      },
      borderRadius: {
        input: '12px',
        card: '16px',
        sheet: '20px',
      },
      boxShadow: {
        card: 'var(--shadow-card)',
        raised: 'var(--shadow-raised)',
      },
      spacing: {
        screen: '1.25rem', // 20px screen padding
      },
      keyframes: {
        sweep: { '0%': { top: '-6%' }, '100%': { top: '104%' } },
        pulsedot: {
          '0%,100%': { boxShadow: '0 0 0 0 rgb(var(--primary) / 0.35)' },
          '70%': { boxShadow: '0 0 0 8px rgb(var(--primary) / 0)' },
        },
        shimmer: { '0%': { backgroundPosition: '-150% 0' }, '100%': { backgroundPosition: '250% 0' } },
        nudge: {
          '0%,100%': { transform: 'translateX(0)' },
          '25%': { transform: 'translateX(-5px)' },
          '75%': { transform: 'translateX(5px)' },
        },
      },
      animation: {
        sweep: 'sweep 1.6s cubic-bezier(.4,0,.6,1) infinite',
        pulsedot: 'pulsedot 2s ease-out infinite',
        shimmer: 'shimmer 1.6s linear infinite',
        nudge: 'nudge 0.3s ease-in-out',
      },
      transitionTimingFunction: {
        out: 'cubic-bezier(0.22, 1, 0.36, 1)',
      },
    },
  },
  plugins: [],
}
