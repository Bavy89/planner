import { useSyncExternalStore } from "react";
import { saveTheme } from "../data/api";
import type { ThemeChoice } from "../data/types";

export type Theme = "light" | "dark";

/**
 * Temavalget lagres på brukeren i Firestore. localStorage er en kopi, så riktig tema vises før profilen er hentet.
 * Nøkkel, standardvalg og bakgrunnsfarger brukes også av skriptet i index.html, som setter temaet før første visning.
 */
const KEY = "theme";
const BG: Record<Theme, string> = { light: "#f6f7f9", dark: "#25231d" };

const systemDark = window.matchMedia("(prefers-color-scheme: dark)");
const listeners = new Set<() => void>();
let choice = read();

function read(): ThemeChoice {
  try {
    const v = localStorage.getItem(KEY);
    return v === "dark" || v === "auto" ? v : "light";
  } catch {
    return "light";
  }
}

function resolve(): Theme {
  if (choice === "auto") return systemDark.matches ? "dark" : "light";
  return choice;
}

function apply() {
  const theme = resolve();
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BG[theme]);
  listeners.forEach((l) => l());
}

function setLocal(next: ThemeChoice) {
  choice = next;
  try {
    localStorage.setItem(KEY, next);
  } catch {
    /* Lagring er blokkert: valget gjelder til siden lukkes. */
  }
  apply();
}

let timer: ReturnType<typeof setTimeout> | undefined;
let unsaved = 0; // øker for hvert valg, 0 når alt er lagret

/** Brukeren velger tema: vises med en gang og lagres på brukeren. */
export function setTheme(next: ThemeChoice) {
  setLocal(next);
  const id = ++unsaved;
  clearTimeout(timer);
  // Kort pause, slik at raske klikk bare lagrer det siste valget.
  timer = setTimeout(async () => {
    try {
      await saveTheme(next);
    } catch (e) {
      console.error("Kunne ikke lagre temavalget", e);
    } finally {
      if (unsaved === id) unsaved = 0;
    }
  }, 400);
}

/** Tar i bruk temaet fra brukerprofilen, med mindre et nyere valg er i ferd med å lagres. */
export function syncTheme(saved: ThemeChoice) {
  if (!unsaved && saved !== choice) setLocal(saved);
}

systemDark.addEventListener("change", apply);
// Hold andre åpne faner i takt.
window.addEventListener("storage", (e) => {
  if (e.key !== KEY && e.key !== null) return;
  choice = read();
  apply();
});
apply();

function subscribe(l: () => void) {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

/** Brukerens valg, og temaet som faktisk vises. */
export function useTheme(): { choice: ThemeChoice; theme: Theme } {
  const c = useSyncExternalStore(subscribe, () => choice);
  const theme = useSyncExternalStore(subscribe, resolve);
  return { choice: c, theme };
}
