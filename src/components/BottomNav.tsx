import { useCallback, useEffect, useLayoutEffect, useRef, type ReactNode } from "react";
import { NavLink, useLocation } from "react-router-dom";

export interface NavItem {
  to: string;
  label: string;
  icon: ReactNode;
  end?: boolean;
}

const TIMING = { duration: 380, easing: "cubic-bezier(0.32, 0.72, 0, 1)" } as const;

/** Vannrett forskyvning elementet har akkurat nå, også midt i en animasjon. */
const shiftOf = (el: Element) => new DOMMatrix(getComputedStyle(el).transform).m41;

/**
 * Bunnmeny på mobil. Kapselen glir fra forrige til valgt fane, og ikonene glir til sin nye plass.
 * Nytt utseende tegnes med en gang; animasjonen går fra gammel posisjon (FLIP), så menyen er alltid klikkbar.
 */
export function BottomNav({ items }: { items: NavItem[] }) {
  const { pathname } = useLocation();
  const navRef = useRef<HTMLElement>(null);
  const pillRef = useRef<HTMLSpanElement>(null);
  const iconX = useRef(new Map<Element, number>());
  const pillX = useRef<number | null>(null);
  const running = useRef<Animation[]>([]);

  const update = useCallback((animate: boolean) => {
    const nav = navRef.current;
    const pill = pillRef.current;
    if (!nav || !pill) return;
    const icons = [...nav.querySelectorAll(".bottomnav__item > svg")];
    const active = nav.querySelector<HTMLElement>(".bottomnav__item.is-active");

    // Hvor ting står på skjermen nå, før løpende animasjoner stoppes.
    const from = new Map(icons.map((el) => [el, (iconX.current.get(el) ?? NaN) + shiftOf(el)]));
    const fromPill = pillX.current === null ? null : { x: shiftOf(pill), width: pill.offsetWidth };
    running.current.forEach((a) => a.cancel());
    running.current = [];

    const left = nav.getBoundingClientRect().left;
    for (const el of icons) iconX.current.set(el, el.getBoundingClientRect().left - left);

    // Skjult meny (PC) eller en side uten egen fane.
    if (!active || !active.offsetWidth) {
      pill.style.opacity = "0";
      pillX.current = null;
      return;
    }
    const x = active.offsetLeft;
    const width = active.offsetWidth;
    pill.style.opacity = "1";
    pill.style.transform = `translateX(${x}px)`;
    pill.style.width = `${width}px`;
    pillX.current = x;

    if (!animate || !fromPill || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    running.current.push(
      pill.animate(
        [
          { transform: `translateX(${fromPill.x}px)`, width: `${fromPill.width}px` },
          { transform: `translateX(${x}px)`, width: `${width}px` },
        ],
        TIMING,
      ),
    );
    for (const el of icons) {
      const dx = from.get(el)! - iconX.current.get(el)!;
      if (Math.abs(dx) > 0.5) {
        running.current.push(el.animate([{ transform: `translateX(${dx}px)` }, { transform: "translateX(0)" }], TIMING));
      }
    }
    const label = active.querySelector(".bottomnav__label");
    if (label) {
      running.current.push(
        label.animate(
          [
            { opacity: 0, transform: "translateX(-6px)" },
            { opacity: 1, transform: "translateX(0)" },
          ],
          { duration: 220, delay: 140, easing: "ease-out", fill: "backwards" },
        ),
      );
    }
  }, []);

  useLayoutEffect(() => update(true), [pathname, update]);

  // Rotasjon, ny skjermbredde og skrift som lastes ferdig: flytt kapselen uten animasjon.
  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    let width = nav.offsetWidth;
    const observer = new ResizeObserver(() => {
      if (nav.offsetWidth === width) return;
      width = nav.offsetWidth;
      update(false);
    });
    observer.observe(nav);
    let mounted = true;
    void document.fonts.ready.then(() => mounted && !running.current.some((a) => a.playState === "running") && update(false));
    return () => {
      mounted = false;
      observer.disconnect();
    };
  }, [update]);

  return (
    <nav ref={navRef} className="bottomnav" aria-label="Hovedmeny">
      <span ref={pillRef} className="bottomnav__pill" aria-hidden="true" />
      {items.map((it) => (
        <NavLink
          key={it.to}
          to={it.to}
          end={it.end}
          className={({ isActive }) => `bottomnav__item${isActive ? " is-active" : ""}`}
          aria-label={it.label}
        >
          {it.icon}
          <span className="bottomnav__label">{it.label}</span>
        </NavLink>
      ))}
    </nav>
  );
}
