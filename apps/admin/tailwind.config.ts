import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        primary: {
          DEFAULT: "#1a5c3a",
          light: "#2d8a5e",
          dark: "#134529",
          50: "#f0f7f3",
          100: "#d9ede1",
          200: "#b3dbc3",
          300: "#8cc9a5",
          400: "#66b787",
          500: "#40a569",
          600: "#2d8a5e",
          700: "#1a5c3a",
          800: "#134529",
          900: "#0a2e1c",
        },
        secondary: {
          DEFAULT: "#c4956a",
          light: "#d4ad89",
          dark: "#a87d52",
        },
        accent: {
          DEFAULT: "#c17c5a",
          light: "#d49a7e",
          dark: "#a86540",
        },
        surface: {
          DEFAULT: "#ffffff",
          warm: "#faf8f5",
          cool: "#f5f7fa",
        },
        text: {
          primary: "#1a1a1a",
          secondary: "#5a5a5a",
          muted: "#8a8a8a",
          inverse: "#ffffff",
        },
        error: "#ef4444",
        success: "#22c55e",
        warning: "#f59e0b",
      },
      fontFamily: {
        body: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      boxShadow: {
        soft: "0 2px 15px -3px rgba(0,0,0,0.07), 0 10px 20px -2px rgba(0,0,0,0.04)",
        card: "0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.06)",
        "card-hover": "0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.04)",
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
