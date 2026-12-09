import type { Config } from "tailwindcss";

export default {
  darkMode: "class",
  content: ["./index.html", "./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        bear: {
          lightBg: "#FAFAFA",
          lightSidebar: "#F4F4F5",
          lightBorder: "#E4E4E7",
          darkBg: "#18181B",
          darkSidebar: "#141417",
          darkSurface: "#1E1E22",
          darkBorder: "#27272A",
          accent: "#D9383A",
          accentHover: "#B92B2D",
        },
      },
      fontFamily: {
        sans: [
          "Inter",
          "Segoe UI Variable",
          "Segoe UI",
          "system-ui",
          "-apple-system",
          "sans-serif",
        ],
        mono: [
          "JetBrains Mono",
          "Fira Code",
          "Cascadia Code",
          "Consolas",
          "monospace",
        ],
      },
    },
  },
  plugins: [],
} satisfies Config;
