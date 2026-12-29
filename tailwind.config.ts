import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
    "./lib/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    container: {
      center: true,
      padding: "1.5rem",
      screens: {
        "2xl": "1280px",
      },
    },
    extend: {
      colors: {
        border: "hsl(var(--border))",
        input: "hsl(var(--input))",
        ring: "hsl(var(--ring))",
        background: "hsl(var(--background))",
        foreground: "hsl(var(--foreground))",
        brand: {
          50: "#eef8fc",
          100: "#d8f0f8",
          200: "#b7e2f0",
          300: "#83cde3",
          400: "#45b8d9",
          500: "#0aa4d6",
          600: "#078dbb",
          700: "#0b2a5b", // Logo laciverti
          800: "#08234d",
          900: "#061c3f",
          950: "#04142d",
        },
        sage: {
          50: "#f3f7fb",
          100: "#e7eef5",
          200: "#d2dfeb",
          300: "#b4c8da",
          400: "#8fa9c0",
          500: "#6f8ca8",
          600: "#54708d",
          700: "#3d5874",
          800: "#2f455e",
          900: "#22354a",
        },
        amber: {
          50: "#effbff",
          100: "#dff7fd",
          200: "#b9eefa",
          300: "#7bdcf2",
          400: "#26c6e6",
          500: "#05b4dc",
          600: "#079bc5", // Logo turkuazı
          700: "#087ca5",
          800: "#096581",
          900: "#0a5068",
        },
        ivory: {
          DEFAULT: "#FBF9F5",
          warm: "#F7F5F0",
          beige: "#F3EFE6",
          muted: "#EAE6DF",
        },
        charcoal: {
          DEFAULT: "#14243b",
          light: "#263b55",
          muted: "#526b84",
        },
        primary: {
          DEFAULT: "hsl(var(--primary))",
          foreground: "hsl(var(--primary-foreground))",
        },
        secondary: {
          DEFAULT: "hsl(var(--secondary))",
          foreground: "hsl(var(--secondary-foreground))",
        },
        destructive: {
          DEFAULT: "hsl(var(--destructive))",
          foreground: "hsl(var(--destructive-foreground))",
        },
        muted: {
          DEFAULT: "hsl(var(--muted))",
          foreground: "hsl(var(--muted-foreground))",
        },
        accent: {
          DEFAULT: "hsl(var(--accent))",
          foreground: "hsl(var(--accent-foreground))",
        },
        card: {
          DEFAULT: "hsl(var(--card))",
          foreground: "hsl(var(--card-foreground))",
        },
      },
      borderRadius: {
        lg: "var(--radius)",
        md: "calc(var(--radius) - 2px)",
        sm: "calc(var(--radius) - 4px)",
      },
      fontFamily: {
        sans: ["var(--font-sans)", "system-ui", "sans-serif"],
        serif: ["var(--font-serif)", "Georgia", "serif"],
        dyslexic: ["var(--font-dyslexic)", "Comic Sans MS", "sans-serif"],
      },
      keyframes: {
        "fade-in": {
          "0%": { opacity: "0", transform: "translateY(6px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "pulse-glow": {
          "0%, 100%": { opacity: "1", transform: "scale(1)" },
          "50%": { opacity: "0.85", transform: "scale(1.02)" },
        },
      },
      animation: {
        "fade-in": "fade-in 0.3s ease-out forwards",
        "pulse-glow": "pulse-glow 2s ease-in-out infinite",
      },
    },
  },
  plugins: [],
};

export default config;
