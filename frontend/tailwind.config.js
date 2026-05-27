/** @type {import('tailwindcss').Config} */
export default {
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        lbg: {
          green: '#006a4d',
          'green-dark': '#004d38',
          'green-light': '#008060',
          'green-hover': '#005a40',
          teal: '#09849c',
          'teal-light': '#0a9ab5',
          amber: '#d4a843',
          'amber-light': '#f5dfa0',
          purple: '#5b3e96',
          'purple-light': '#7c5fbf',
          'body-bg': '#f0f4f3',
          'card-bg': '#ffffff',
          'sidebar-active': '#ffffff',
          text: '#2d3436',
          'text-light': '#636e72',
          'text-muted': '#95a5a6',
          border: '#dfe6e9',
          'border-dark': '#b2bec3',
          'surface': '#f8fffe',
          'surface-alt': '#f0f9f6',
        },
      },
      fontFamily: {
        sans: ['Inter', 'system-ui', 'Avenir', 'Helvetica', 'Arial', 'sans-serif'],
      },
      boxShadow: {
        'card': '0 1px 3px rgba(0, 106, 77, 0.06), 0 1px 2px rgba(0, 0, 0, 0.04)',
        'card-hover': '0 4px 12px rgba(0, 106, 77, 0.1), 0 2px 4px rgba(0, 0, 0, 0.04)',
        'panel': '0 2px 8px rgba(0, 0, 0, 0.06)',
        'toolbar': '0 2px 12px rgba(0, 106, 77, 0.15)',
      },
      backgroundImage: {
        'gradient-green': 'linear-gradient(135deg, #006a4d 0%, #008060 100%)',
        'gradient-teal': 'linear-gradient(135deg, #09849c 0%, #0a9ab5 100%)',
        'gradient-sidebar': 'linear-gradient(180deg, #006a4d 0%, #004d38 100%)',
      },
    },
  },
  plugins: [],
}
