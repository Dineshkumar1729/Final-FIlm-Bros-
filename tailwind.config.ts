import type { Config } from "tailwindcss";

const config: Config = {
  darkMode: ["class"],
  content: [
    "./pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./components/**/*.{js,ts,jsx,tsx,mdx}",
    "./app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      fontFamily: {
        sans: ["var(--font-inter)", "system-ui", "sans-serif"],
        mono: ["var(--font-geist-mono)", "monospace"],
      },
      colors: {
        // ── ShadCN CSS variable tokens ────────────────────────
        background:  "var(--background)",
        foreground:  "var(--foreground)",
        border:      "var(--border)",
        input:       "var(--input)",
        ring:        "var(--ring)",
        card: {
          DEFAULT:    "var(--card)",
          foreground: "var(--card-foreground)",
        },
        popover: {
          DEFAULT:    "var(--popover)",
          foreground: "var(--popover-foreground)",
        },
        primary: {
          DEFAULT:    "var(--primary)",
          foreground: "var(--primary-foreground)",
        },
        secondary: {
          DEFAULT:    "var(--secondary)",
          foreground: "var(--secondary-foreground)",
        },
        muted: {
          DEFAULT:    "var(--muted)",
          foreground: "var(--muted-foreground)",
        },
        accent: {
          DEFAULT:    "var(--accent)",
          foreground: "var(--accent-foreground)",
        },
        destructive: {
          DEFAULT:    "var(--destructive)",
          foreground: "var(--destructive-foreground, oklch(0.97 0 0))",
        },
        sidebar: {
          DEFAULT:              "var(--sidebar)",
          foreground:           "var(--sidebar-foreground)",
          primary:              "var(--sidebar-primary)",
          "primary-foreground": "var(--sidebar-primary-foreground)",
          accent:               "var(--sidebar-accent)",
          "accent-foreground":  "var(--sidebar-accent-foreground)",
          border:               "var(--sidebar-border)",
          ring:                 "var(--sidebar-ring)",
        },
        // ── Film Bros brand palette ────────────────────────────
        brand: {
          50:  "oklch(0.97 0.02 264)",
          100: "oklch(0.93 0.05 264)",
          200: "oklch(0.86 0.09 264)",
          300: "oklch(0.77 0.14 264)",
          400: "oklch(0.66 0.18 264)",
          500: "oklch(0.55 0.22 264)",
          600: "oklch(0.48 0.24 264)",
          700: "oklch(0.40 0.22 264)",
          800: "oklch(0.32 0.18 264)",
          900: "oklch(0.24 0.13 264)",
          950: "oklch(0.16 0.08 264)",
        },
        // ── Lead tier semantic colors ──────────────────────────
        hot:  "oklch(0.65 0.25 27)",
        warm: "oklch(0.78 0.19 75)",
        cold: "oklch(0.68 0.12 230)",
        // ── Surface layers ─────────────────────────────────────
        surface: {
          0: "oklch(0.09 0 0)",
          1: "oklch(0.12 0 0)",
          2: "oklch(0.15 0 0)",
          3: "oklch(0.18 0 0)",
          4: "oklch(0.22 0 0)",
        },
      },
      borderRadius: {
        lg:   "var(--radius)",
        md:   "calc(var(--radius) - 2px)",
        sm:   "calc(var(--radius) - 4px)",
        "4xl": "2rem",
      },
      boxShadow: {
        glass:        "0 0 0 1px rgba(255,255,255,0.06), 0 4px 24px rgba(0,0,0,0.4)",
        "glow-brand": "0 0 20px oklch(0.55 0.22 264 / 0.3)",
        "glow-hot":   "0 0 20px oklch(0.65 0.25 27 / 0.3)",
        "glow-green": "0 0 20px oklch(0.70 0.20 145 / 0.3)",
      },
      keyframes: {
        "fade-in": {
          "0%":   { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        "slide-in-left": {
          "0%":   { opacity: "0", transform: "translateX(-16px)" },
          "100%": { opacity: "1", transform: "translateX(0)" },
        },
        "pulse-soft": {
          "0%, 100%": { opacity: "1" },
          "50%":      { opacity: "0.5" },
        },
        shimmer: {
          "0%":   { backgroundPosition: "-200% center" },
          "100%": { backgroundPosition: "200% center" },
        },
        "spin-slow": {
          "0%":   { transform: "rotate(0deg)" },
          "100%": { transform: "rotate(360deg)" },
        },
        "accordion-down": {
          from: { height: "0" },
          to:   { height: "var(--radix-accordion-content-height)" },
        },
        "accordion-up": {
          from: { height: "var(--radix-accordion-content-height)" },
          to:   { height: "0" },
        },
      },
      animation: {
        "fade-in":       "fade-in 0.3s ease-out both",
        "slide-in-left": "slide-in-left 0.25s ease-out both",
        "pulse-soft":    "pulse-soft 2s ease-in-out infinite",
        shimmer:         "shimmer 2.5s linear infinite",
        "spin-slow":     "spin-slow 8s linear infinite",
        "accordion-down": "accordion-down 0.2s ease-out",
        "accordion-up":   "accordion-up 0.2s ease-out",
      },
      backgroundImage: {
        "gradient-brand": "linear-gradient(135deg, oklch(0.55 0.22 264), oklch(0.50 0.22 300))",
        "gradient-hot":   "linear-gradient(135deg, oklch(0.65 0.25 27), oklch(0.72 0.22 50))",
        "shimmer-bg":
          "linear-gradient(90deg, transparent 0%, rgba(255,255,255,0.04) 50%, transparent 100%)",
      },
    },
  },
  plugins: [],
};

export default config;
