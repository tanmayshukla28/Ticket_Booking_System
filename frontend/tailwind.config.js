/** @type {import('tailwindcss').Config} */
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      colors: {
        ink: '#161221',
        marquee: '#2A2140',
        gold: '#E8B23D',
        stub: '#F2E9DA',
        seatAvail: '#3D8361',
        seatHeld: '#E8B23D',
        seatBooked: '#B0413E',
      },
      fontFamily: {
        display: ['"Bebas Neue"', 'ui-sans-serif', 'sans-serif'],
        body: ['"Inter"', 'ui-sans-serif', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
