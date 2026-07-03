import type { Config } from "tailwindcss";

// Paleta de la guía de diseño MG Style Closet:
// #1E1E2D (navy) · #F7F7FA (fondo) · #F2A7B8 (rosa) · #8B7CF6 (lavanda) · #79C8B7 (menta)
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        navy: "#1E1E2D",
        surface: "#F7F7FA",
        lavender: "#8B7CF6",
        mint: "#79C8B7",
        blush: {
          50: "#FDF4F6",
          100: "#FBE7EC",
          200: "#F8D3DC",
          300: "#F6C0CD",
          400: "#F2A7B8",
          500: "#E98BA1",
          600: "#DC6D89",
        },
      },
      fontFamily: {
        sans: ["var(--font-poppins)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};

export default config;
