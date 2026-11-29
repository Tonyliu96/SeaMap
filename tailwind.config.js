/** @type {import('tailwindcss').Config} */

// Every palette colour reads from a CSS variable (see src/styles.css), so the
// day and night themes are a variable swap rather than per-element dark: rules.
const token = (name) => `rgb(var(--c-${name}) / <alpha-value>)`;

export default {
  content: ["./index.html", "./src/**/*.{js,jsx}"],
  darkMode: "class",
  theme: {
    extend: {
      colors: {
        primary: token("primary"),
        "on-primary": token("on-primary"),
        ink: token("ink"),
        "ink-strong": token("ink-strong"),
        steel: token("steel"),
        aqua: token("aqua"),
        "aqua-soft": token("aqua-soft"),
        surface: token("surface"),
        raised: token("raised"),
        bg: token("bg"),
        sea: token("sea"),
        line: token("line"),
        coral: token("coral"),
        amber: token("amber"),
        signal: token("signal"),
        "coral-ink": token("coral-ink"),
        "amber-ink": token("amber-ink"),
        "sand-ink": token("amber-ink"),
        // Legacy dark-mode names now resolve to the active theme's tokens.
        "dark-bg": token("bg"),
        "dark-surface": token("surface"),
        "dark-ink": token("ink-strong")
      },
      fontFamily: {
        sans: ["\"IBM Plex Sans\"", "\"PingFang SC\"", "\"Microsoft YaHei\"", "ui-sans-serif", "system-ui", "sans-serif"],
        mono: ["\"IBM Plex Mono\"", "ui-monospace", "SFMono-Regular", "Menlo", "monospace"]
      },
      borderRadius: {
        lg: "6px",
        xl: "8px",
        "2xl": "10px",
        "3xl": "12px"
      },
      boxShadow: {
        marine: "0 1px 2px rgb(var(--c-shadow) / 0.18), 0 6px 16px rgb(var(--c-shadow) / 0.14)",
        "marine-lg": "0 2px 4px rgb(var(--c-shadow) / 0.2), 0 16px 40px rgb(var(--c-shadow) / 0.28)"
      }
    }
  },
  plugins: []
};
