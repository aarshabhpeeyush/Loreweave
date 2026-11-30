import type { Config } from 'tailwindcss';

const config: Config = {
  darkMode: 'class',
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: {
          950: '#0b0d12',
          900: '#11141b',
          800: '#181c25',
          700: '#232835',
          600: '#323949',
          500: '#4a5366',
          400: '#7a8499',
          300: '#a9b1c2',
          200: '#d3d8e2',
          100: '#eef1f6',
        },
        accent: {
          DEFAULT: 'rgb(var(--accent-rgb, 201 164 92) / <alpha-value>)',
          soft: 'rgb(var(--accent-soft-rgb, 226 201 143) / <alpha-value>)',
        },
      },
      fontFamily: {
        display: 'var(--display-font, Georgia, Cambria, "Times New Roman", serif)',
      },
    },
  },
  plugins: [],
};

export default config;
