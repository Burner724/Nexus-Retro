import tailwindcssAnimate from "tailwindcss-animate";

export default {
  darkMode: ["class"],
  content: ["./app/index.html", "./app/src/**/*.{js,jsx}"],
  theme: {
    extend: {}
  },
  plugins: [tailwindcssAnimate]
};
