/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        brand: {
          primary: 'var(--color-primary)',
          secondary: 'var(--color-secondary)',
          accent: 'var(--color-accent)',
          background: 'var(--color-background)',
        },
        nutri: {
          primary: '#064B38',
          secondary: '#0C9560',
          accent: '#72C94C',
          darkPrimary: '#34D399',
          darkSecondary: '#10B981',
          darkAccent: '#6EE7B7',
          darkBg: '#0D1117',
        },
        cream: {
          50: '#FFFFFF',
          100: '#FFFFFF',
          200: '#F4FAF6',
          300: '#E4F2EA',
        },
        sage: {
          50: '#EFFBF4',
          100: '#D6F5E3',
          200: '#AEEAC8',
          300: '#6EE7B7',
          400: '#34D399',
          500: '#10B981',
          600: '#0C9560',
          700: '#064B38',
          800: '#053C2D',
          900: '#042E22',
          950: '#0D1117',
        },
        stone: {
          50: '#F7FBF9',
          100: '#EDF5F0',
          200: '#DCE9E2',
          300: '#C2D6CC',
          400: '#8B949E',
          500: '#6E7681',
          600: '#484F58',
          700: '#30363D',
          800: '#21262D',
          900: '#161B22',
          950: '#0D1117',
        },
        culinary: {
          amber: '#F59E0B',
          gold: '#D97706',
          terracotta: '#E65100',
        },
      },
      backgroundImage: {
        'brand-gradient': 'var(--gradient-primary)',
      },
    },
  },
  plugins: [],
};
