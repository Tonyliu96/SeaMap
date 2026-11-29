import { useEffect, useState } from "react";

// Tracks the night-mode class on <html> so non-React drawing (Leaflet styles,
// canvas) can follow theme switches.
export function useDarkTheme() {
  const [dark, setDark] = useState(() => document.documentElement.classList.contains("dark"));

  useEffect(() => {
    const root = document.documentElement;
    const observer = new MutationObserver(() => setDark(root.classList.contains("dark")));
    observer.observe(root, { attributes: true, attributeFilter: ["class"] });
    return () => observer.disconnect();
  }, []);

  return dark;
}
