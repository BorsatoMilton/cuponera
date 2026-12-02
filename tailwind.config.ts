import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: "class",
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        marca: {
          50: "#FFF4EE",
          100: "#FFE4D6",
          500: "#FF5500",
          600: "#E04800",
          700: "#BD3C00",
        },
        // Tokens del rediseño "Explorar" (cambian con modo claro/oscuro, ver globals.css)
        cl: {
          bg: "var(--cl-bg)",
          surface: "var(--cl-surface)",
          "surface-2": "var(--cl-surface-2)",
          border: "var(--cl-border)",
          fg: "var(--cl-fg)",
          muted: "var(--cl-muted)",
          overlay: "var(--cl-overlay)",
          acento: "var(--cl-acento)",
          ok: "var(--cl-ok)",
          alerta: "var(--cl-alerta)",
          info: "var(--cl-info)",
          "on-brand": "#170800",
          paper: "#FFFFFF",
          ink: "#0E1220",
          "ink-2": "#464E63",
          line: "#E3E6EC",
        },
      },
      fontFamily: {
        sans: ["var(--font-jakarta)", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [],
};
export default config;
