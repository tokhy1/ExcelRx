import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/ui/src/**/*.{js,ts,jsx,tsx,mdx}",
    "../../packages/utils/src/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        "primary-brand": "#002a54",
        "primary-dark": "#001b36",
        "accent-brand": "#28c2c2",
        "accent-soft": "#40d6a9",
        "surface-brand": "#f3ffff",
        "surface-light": "#ffffff",
        "ink-primary": "#002a54",
        "ink-secondary": "#334155",
        "ink-muted": "#6b7280",
        primary: {
          DEFAULT: "#002a54",
          light: "#28c2c2",
          dark: "#001b36",
        },
        secondary: {
          DEFAULT: "#28c2c2",
          light: "#40d6a9",
          dark: "#002a54",
        },
        accent: {
          DEFAULT: "#28c2c2",
          light: "#40d6a9",
          dark: "#002a54",
        },
        surface: {
          DEFAULT: "#ffffff",
          warm: "#f3ffff",
          cool: "#edeef7",
        },
        text: {
          primary: "#002a54",
          secondary: "#334155",
          muted: "#6b7280",
          inverse: "#ffffff",
        },
      },
      fontFamily: {
        sans: ["var(--font-manrope)", "Manrope", "system-ui", "sans-serif"],
        heading: ["var(--font-manrope)", "Manrope", "system-ui", "sans-serif"],
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
