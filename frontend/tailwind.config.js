// tailwind.config.js
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,jsx,ts,tsx}"
  ],
  darkMode: 'class', // use class-based dark mode
  theme: {
    extend: {
      colors: {
        primary: {
          50: '#eaf2ff',
          100: '#d7e6ff',
          500: '#60a5fa', // accent blue
        },
        accent: '#7c3aed' // purple-ish accent
      }
    }
  },
  plugins: [],
}
