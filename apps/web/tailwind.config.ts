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
        cloud: "#edeef7",
        smoke: "#d3d6e0",
        steel: "#bcbfcc",
        space: "#9da2b3",
        graphite: "#6e7180",
        arsenic: "#40424d",
        phantom: "#1e1e24",

        // Backward-compatibility aliases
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
        sans: ["Manrope", "system-ui", "sans-serif"],
        heading: ["Manrope", "system-ui", "sans-serif"],
        display: ["Manrope", "system-ui", "sans-serif"],
        body: ["Manrope", "system-ui", "sans-serif"],
      },
      animation: {
        "fade-in": "fadeIn 0.5s ease-out",
        "slide-up": "slideUp 0.5s ease-out",
        "fade-in-up": "fadeInUp 0.6s ease-out",
        "slide-in-right": "slideInRight 0.3s ease-out",
        marquee: "marquee 40s linear infinite",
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
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
      },
    },
  },
  plugins: [require("@tailwindcss/typography")],
};

export default config;
