import type { Config } from "tailwindcss";

export default {
  content: ["./app/**/*.tsx", "./components/**/*.tsx"],
  theme: {
    // Firmenfarbe, bis das Logo da ist. Icons neu erzeugen: public/icon.svg
    extend: { colors: { brand: "#facc15" } },
  },
} satisfies Config;
