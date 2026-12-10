/** @type {import('tailwindcss').Config} */
// Type rules for Embergency:
//  - Two typefaces:
//      sans (Inter)              everything, numbers included (add tabular-nums
//                                so figures line up: mi, AQI, %, counts)
//      display (Space Grotesk)   panel titles and big headings only
//    No monospace in the UI.
export default {
  content: ['./index.html', './src/**/*.{js,ts,jsx,tsx}'],
  theme: {
    extend: {
      fontFamily: {
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'sans-serif'],
        display: ['"Space Grotesk"', 'Inter', 'sans-serif'],
      },
    },
  },
  plugins: [],
};
