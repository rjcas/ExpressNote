import { useEffect } from "react";

export function useTheme(theme: string) {
  useEffect(() => {
    const root = document.documentElement;
    const media = window.matchMedia("(prefers-color-scheme: dark)");

    const apply = () => {
      const shouldBeDark =
        theme === "dark" || (theme === "system" && media.matches);
      root.classList.toggle("dark", shouldBeDark);
    };

    apply();
    media.addEventListener("change", apply);
    return () => media.removeEventListener("change", apply);
  }, [theme]);
}
