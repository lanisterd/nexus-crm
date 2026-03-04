import type { Config } from "tailwindcss"
const config: Config = {
  content: ["./pages/**/*.{js,ts,jsx,tsx,mdx}", "./components/**/*.{js,ts,jsx,tsx,mdx}", "./app/**/*.{js,ts,jsx,tsx,mdx}"],
  theme: {
    extend: {
      fontFamily: {
        serif: ["DM Serif Display", "serif"],
        sans: ["Albert Sans", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      colors: {
        bg:        "#F5F3EE",
        surface:   "#FFFFFF",
        "surface-2": "#EFEDE8",
        "surface-3": "#E8E5DF",
        border:    "#E2DED6",
        "border-2":"#CCC8BF",
        ink:       "#1B1916",
        "ink-2":   "#6A6660",
        "ink-3":   "#ABA89F",
      },
      animation: {
        "fade-in":  "fadeIn 0.18s ease",
        "slide-up": "slideUp 0.18s ease",
        "spin-slow":"spin 2s linear infinite",
      },
      keyframes: {
        fadeIn:  { from: { opacity: "0" }, to: { opacity: "1" } },
        slideUp: { from: { opacity: "0", transform: "translateY(8px)" }, to: { opacity: "1", transform: "none" } },
      },
    },
  },
  plugins: [],
}
export default config
