import type { Config } from 'tailwindcss';

const config: Config = {
  content: [
    './src/pages/**/*.{js,ts,jsx,tsx,mdx}',
    './src/components/**/*.{js,ts,jsx,tsx,mdx}',
    './src/app/**/*.{js,ts,jsx,tsx,mdx}',
  ],
  theme: {
    extend: {
      colors: {
        obsidian: '#0A0A0B',
        charcoal: '#141417',
        ivory: '#FAF8F5',
        cream: '#F3EFE8',
        gold: {
          50: '#FBF8EF',
          100: '#F5EBD2',
          200: '#EAD49E',
          300: '#DDB965',
          400: '#D4A843',
          500: '#C69736',
          600: '#A67A24',
          700: '#825D1B',
          800: '#5E4214',
          900: '#3D2B0D',
        },
      },
      fontFamily: {
        sans: ['var(--font-plus-jakarta)', 'system-ui', 'sans-serif'],
        serif: ['var(--font-cormorant)', 'Georgia', 'serif'],
      },
      boxShadow: {
        luxury: '0 20px 50px -12px rgba(10, 10, 11, 0.12)',
        gold: '0 10px 30px -10px rgba(198, 151, 54, 0.35)',
      },
      keyframes: {
        fadeUp: {
          '0%': { opacity: '0', transform: 'translateY(16px)' },
          '100%': { opacity: '1', transform: 'translateY(0)' },
        },
        shimmer: {
          '0%': { backgroundPosition: '-200% 0' },
          '100%': { backgroundPosition: '200% 0' },
        },
      },
      animation: {
        'fade-up': 'fadeUp 0.6s cubic-bezier(0.16, 1, 0.3, 1) forwards',
        shimmer: 'shimmer 2.5s linear infinite',
      },
    },
  },
  plugins: [],
};

export default config;
