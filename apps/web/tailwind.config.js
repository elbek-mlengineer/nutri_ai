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
          darkPrimary: '#75E3A2',
          darkSecondary: '#35C978',
          darkAccent: '#C5F36A',
          darkBg: '#0B1712',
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
          300: '#75E3A2',
          400: '#35C978',
          500: '#15AF6C',
          600: '#0C9560',
          700: '#064B38',
          800: '#053C2D',
          900: '#042E22',
          950: '#0B1712',
        },
        stone: {
          50: '#F7FBF9',
          100: '#EDF5F0',
          200: '#DCE9E2',
          300: '#C2D6CC',
          400: '#7E9A8D',
          500: '#526E61',
          600: '#3C574B',
          700: '#244236',
          800: '#172E25',
          900: '#10211A',
          950: '#0B1712',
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
