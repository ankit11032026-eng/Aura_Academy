/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,jsx,ts,tsx}'],
  theme: {
    extend: {
      colors: {
        // Colours come from CSS variables (see src/styles/globals.css),
        // so the light and dark themes can swap them.
        neon: {
          cyan: 'rgb(var(--c-cyan) / <alpha-value>)',
          purple: 'rgb(var(--c-purple) / <alpha-value>)',
          pink: 'rgb(var(--c-pink) / <alpha-value>)',
          green: 'rgb(var(--c-green) / <alpha-value>)',
          orange: 'rgb(var(--c-orange) / <alpha-value>)',
        },
        dark: {
          bg: 'rgb(var(--c-bg) / <alpha-value>)',
          surface: 'rgb(var(--c-surface) / <alpha-value>)',
          border: 'rgb(var(--c-border) / <alpha-value>)',
          text: 'rgb(var(--c-text) / <alpha-value>)',
        },
        // "text-white" is used for headings: it turns dark in the light theme
        white: 'rgb(var(--c-heading) / <alpha-value>)',
      },
      backgroundColor: {
        'glass': 'rgba(255, 255, 255, 0.05)',
        'glass-dark': 'rgba(0, 0, 0, 0.3)',
      },
      backdropBlur: {
        'glass': '10px',
      },
      borderColor: {
        'glass': 'rgba(255, 255, 255, 0.1)',
      },
      boxShadow: {
        'glow': '0 0 20px rgba(0, 243, 255, 0.3)',
        'glow-purple': '0 0 20px rgba(112, 0, 255, 0.3)',
        'glow-pink': '0 0 20px rgba(255, 0, 110, 0.3)',
        'glass': '0 8px 32px rgba(0, 0, 0, 0.3)',
      },
      animation: {
        'pulse-glow': 'pulse-glow 2s cubic-bezier(0.4, 0, 0.6, 1) infinite',
        'float': 'float 3s ease-in-out infinite',
        'shimmer': 'shimmer 2s linear infinite',
      },
      keyframes: {
        'pulse-glow': {
          '0%, 100%': { opacity: '1' },
          '50%': { opacity: '0.8' },
        },
        'float': {
          '0%, 100%': { transform: 'translateY(0px)' },
          '50%': { transform: 'translateY(-10px)' },
        },
        'shimmer': {
          '0%': { backgroundPosition: '-1000px 0' },
          '100%': { backgroundPosition: '1000px 0' },
        },
      },
      fontFamily: {
        'futura': ['Futura', 'sans-serif'],
        'mono': ['IBM Plex Mono', 'monospace'],
      },
    },
  },
  plugins: [
    function ({ addUtilities }) {
      addUtilities({
        '.glass-morphism': {
          'background': 'rgba(255, 255, 255, 0.05)',
          'backdrop-filter': 'blur(10px)',
          'border': '1px solid rgba(255, 255, 255, 0.1)',
          'box-shadow': '0 8px 32px rgba(0, 0, 0, 0.3)',
        },
        '.glass-morphism-dark': {
          'background': 'rgba(10, 10, 15, 0.8)',
          'backdrop-filter': 'blur(10px)',
          'border': '1px solid rgba(0, 243, 255, 0.1)',
          'box-shadow': '0 8px 32px rgba(0, 243, 255, 0.1)',
        },
        '.gradient-text': {
          'background': 'linear-gradient(135deg, #00f3ff 0%, #7000ff 100%)',
          '-webkit-background-clip': 'text',
          '-webkit-text-fill-color': 'transparent',
          'background-clip': 'text',
        },
        '.gradient-border': {
          'background': 'linear-gradient(135deg, #00f3ff, #7000ff)',
          'padding': '1px',
        },
      });
    },
  ],
};
