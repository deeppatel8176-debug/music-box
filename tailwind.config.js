/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  darkMode: 'class',
  theme: {
    extend: {
      fontFamily: {
        sans: ['Segoe UI', 'system-ui', 'sans-serif']
      },
      colors: {
        brand: {
          50: '#f4f7fb',
          100: '#e8eef6',
          500: '#2f6fed',
          600: '#1f5bd6',
          700: '#1848ad',
          900: '#0f274d'
        }
      }
    }
  },
  plugins: []
}
