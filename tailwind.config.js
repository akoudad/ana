/** @type {import('tailwindcss').Config} */
module.exports = {
  content: [
    './index.html',
    './src/**/*.{js,jsx}'
  ],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['-apple-system', 'BlinkMacSystemFont', 'Inter', 'Helvetica Neue', 'Arial', 'sans-serif'],
        mono: ['ui-monospace', 'SF Mono', 'Menlo', 'Consolas', 'monospace']
      },
      colors: {
        bg: {
          0: '#050505',
          1: '#0a0a0a',
          2: '#111111',
          3: '#181818',
          4: '#1f1f1f',
          5: '#262626'
        },
        line: {
          DEFAULT: '#1a1a1a',
          2: '#262626',
          3: '#333333'
        },
        ink: {
          DEFAULT: '#ededed',
          dim: '#a8a8a8',
          mute: '#6b6b6b'
        },
        accent: {
          DEFAULT: '#ffffff',
          gold: '#d4b265',
          danger: '#ff5a5a',
          ok: '#6cf09a'
        }
      },
      boxShadow: {
        card: '0 4px 18px rgba(0,0,0,0.4)',
        soft: '0 8px 28px rgba(0,0,0,0.5)',
        pop: '0 16px 36px rgba(0,0,0,0.55)'
      },
      borderRadius: {
        xl2: '14px'
      },
      keyframes: {
        fadeIn: { '0%': { opacity: 0 }, '100%': { opacity: 1 } },
        slideUp: { '0%': { opacity: 0, transform: 'translateY(8px)' }, '100%': { opacity: 1, transform: 'translateY(0)' } }
      },
      animation: {
        'fade-in': 'fadeIn 0.18s ease',
        'slide-up': 'slideUp 0.22s ease'
      }
    }
  },
  plugins: []
};
