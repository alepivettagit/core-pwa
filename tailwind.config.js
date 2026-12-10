/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  darkMode: ['class', '[data-theme="dark"]'],
  theme: {
    extend: {
      colors: {
        // Token di superficie e testo semantici (Dark / Light)
        bg: 'var(--bg)',
        'surface-1': 'var(--surface-1)',
        'surface-2': 'var(--surface-2)',
        'surface-3': 'var(--surface-3)',
        'nav-bg': 'var(--nav-bg)',
        'border-subtle': 'var(--border)',
        'border-strong': 'var(--border-strong)',
        'text-main': 'var(--text)',
        'text-secondary': 'var(--text-secondary)',
        'text-muted': 'var(--text-muted)',
        
        // Colori semantici di stato
        primary: {
          DEFAULT: 'var(--primary)',
          hover: 'var(--primary-hover)',
          text: 'var(--primary-text)',
        },
        'on-primary': 'var(--on-primary)',
        success: 'var(--success)',
        warning: 'var(--warning)',
        danger: 'var(--danger)',
        info: 'var(--info)',

        // Accenti tematici per ciascun modulo
        'mod-liste': 'var(--mod-liste)',
        'mod-impegni': 'var(--mod-impegni)',
        'mod-portafoglio': 'var(--mod-portafoglio)',
        'mod-palestra': 'var(--mod-palestra)',

        // Fasce orarie del modulo Impegni (Armonizzate alla palette calda)
        'slot-mattina': '#E8C55A',
        'slot-pome': '#E89B6C',
        'slot-sera': '#C88EA7',
      },
      fontFamily: {
        sans: [
          '"Plus Jakarta Sans"',
          '-apple-system',
          'BlinkMacSystemFont',
          '"SF Pro Text"',
          '"SF Pro Display"',
          'system-ui',
          '"Segoe UI"',
          'sans-serif'
        ],
        mono: [
          '"JetBrains Mono"',
          '"SF Mono"',
          'Menlo',
          'Monaco',
          'Consolas',
          '"Liberation Mono"',
          '"Courier New"',
          'monospace'
        ]
      },
      boxShadow: {
        'subtle': '0 1px 2px 0 rgba(0, 0, 0, 0.05)',
        'card': 'var(--shadow-card)',
        'highlight': 'inset 0 1px 0 0 rgba(255, 255, 255, 0.09)',
        'popover': '0 10px 25px -5px rgba(0, 0, 0, 0.4), 0 8px 10px -6px rgba(0, 0, 0, 0.3)',
      }
    },
  },
  plugins: [],
};
