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
          50: "#faf5f0",
          100: "#f0e4d5",
          200: "#e1c9ab",
          300: "#d2ae81",
          400: "#c4956a",
          500: "#a87d52",
          600: "#8c653a",
          700: "#704d22",
          800: "#54350a",
          900: "#382000",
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
        display: ["var(--font-playfair)", "Georgia", "serif"],
        body: ["var(--font-inter)", "system-ui", "sans-serif"],
      },
      fontSize: {
        "display-xl": ["4rem", { lineHeight: "1.1", letterSpacing: "-0.02em" }],
        "display-lg": ["3rem", { lineHeight: "1.15", letterSpacing: "-0.02em" }],
        "display-md": ["2.25rem", { lineHeight: "1.2", letterSpacing: "-0.01em" }],
        "display-sm": ["1.5rem", { lineHeight: "1.3" }],
      },
      spacing: {
        "18": "4.5rem",
        "88": "22rem",
        "128": "32rem",
      },
      borderRadius: {
        "4xl": "2rem",
      },
      boxShadow: {
        "soft": "0 2px 15px -3px rgba(0,0,0,0.07), 0 10px 20px -2px rgba(0,0,0,0.04)",
        "card": "0 1px 3px rgba(0,0,0,0.04), 0 1px 2px rgba(0,0,0,0.06)",
        "card-hover": "0 10px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.04)",
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "fade-in-up": "fadeInUp 0.6s ease-out",
        "slide-in-right": "slideInRight 0.3s ease-out",
      },
      keyframes: {
        fadeIn: {
          "0%": { opacity: "0" },
          "100%": { opacity: "1" },
        },
        slideUp: {
          "0%": { transform: "translateY(20px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        fadeInUp: {
          "0%": { transform: "translateY(16px)", opacity: "0" },
          "100%": { transform: "translateY(0)", opacity: "1" },
        },
        slideInRight: {
          "0%": { transform: "translateX(100%)" },
          "100%": { transform: "translateX(0)" },
        },
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
