/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        aeronavy: {
          950: '#030811',
          900: '#0a1628',
          800: '#11223f',
          700: '#1a335a',
          600: '#234475',
          500: '#345e99',
          400: '#4e7ebd',
          300: '#719fdb',
          200: '#9ec1f3',
          100: '#cbe0fc',
          50: '#f0f5ff',
        },
        aeroblue: {
          DEFAULT: '#0ea5e9',
          light: '#38bdf8',
          dark: '#0284c7',
        }
      },
      fontFamily: {
        sans: ['Outfit', 'Inter', 'system-ui', 'sans-serif'],
      },
    },
  },
  plugins: [],
}
