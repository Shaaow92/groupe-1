/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        navy: { DEFAULT: '#1B2A4A', light: '#2A3F6E', dark: '#111B33' },
        sage: { DEFAULT: '#4D7C6F', light: '#EBF3F0', dark: '#385C52' },
        coral: { DEFAULT: '#E06D53', light: '#FDF1EE' },
        cream: '#F8F7F4',
      },
    },
  },
  plugins: [],
};
