/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        sage: {
          50: '#F1F8F1',
          100: '#DCEDDC',
          200: '#B9DCB9',
          300: '#8FC68F',
          400: '#66B869',
          500: '#4CAF50',
          600: '#388E3C',
          700: '#2E7D32',
          800: '#1B5E20',
          900: '#144418',
          950: '#0A290D',
        },
        culinary: {
          amber: '#F59E0B',
          terracotta: '#E65100',
        },
      },
    },
  },
  plugins: [],
};
