import { MoonIcon, SunIcon } from "@phosphor-icons/react";
import { setTheme, useTheme } from "../lib/theme";

/** Bytter mellom lys og mørk modus. Ligger lengst til høyre i sidehodet. */
export function ThemeButton() {
  const { theme } = useTheme();
  const label = theme === "dark" ? "Lys modus" : "Mørk modus";
  const Icon = theme === "dark" ? SunIcon : MoonIcon;
  return (
    <button
      type="button"
      className="theme-btn"
      onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
      aria-label={label}
      title={label}
    >
      <Icon size={20} weight="light" />
    </button>
  );
}
