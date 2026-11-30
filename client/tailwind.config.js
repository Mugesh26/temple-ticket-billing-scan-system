/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        temple: {
          maroon: {
            DEFAULT: '#7B1113', // Deep Temple Maroon
            dark: '#58080A',
            light: '#9E1B1D'
          },
          saffron: {
            DEFAULT: '#E65100', // Deep Sacred Saffron
            dark: '#BF360C',
            light: '#FF9800',
            gold: '#D97706'
          },
          sandalwood: {
            DEFAULT: '#F5EBE1', // Sandalwood / Chandanam Cream
            light: '#FAF5EE',
            card: '#FFFDF9',
            border: '#E8D9C8'
          },
          gold: {
            DEFAULT: '#C59B27',
            light: '#E2BF53',
            dark: '#9A7718'
          }
        }
      },
      fontFamily: {
        tamil: ['Noto Sans Tamil', 'Latha', 'system-ui', 'sans-serif'],
        sans: ['Inter', 'Noto Sans Tamil', 'system-ui', 'sans-serif']
      }
    },
  },
  plugins: [],
}
