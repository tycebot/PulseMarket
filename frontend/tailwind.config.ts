import type { Config } from "tailwindcss";

const config: Config = {
  content: [
    "./src/pages/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/components/**/*.{js,ts,jsx,tsx,mdx}",
    "./src/app/**/*.{js,ts,jsx,tsx,mdx}",
  ],
  theme: {
    extend: {
      colors: {
        bg: {
          primary: "#080808",
          secondary: "#0f0f0f",
          card: "rgba(255,255,255,0.03)",
        },
        border: {
          subtle: "rgba(255,255,255,0.06)",
          focus: "rgba(255,255,255,0.12)",
        },
        text: {
          primary: "#f8f8f8",
          secondary: "#a1a1aa",
          muted: "#52525b",
        },
        accent: {
          indigo: "#6366f1",
          green: "#00ff88",
          red: "#ff4d4d",
          amber: "#f59e0b",
        },
      },
      fontFamily: {
        sans: ["Inter", "system-ui", "sans-serif"],
        mono: ["JetBrains Mono", "monospace"],
      },
      backgroundImage: {
        "gradient-subtle": "linear-gradient(135deg, rgba(99,102,241,0.05) 0%, rgba(0,0,0,0) 50%)",
      },
    },
  },
  plugins: [],
};

export default config;
