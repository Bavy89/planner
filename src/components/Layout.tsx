import { CalendarDays, CarFront, LayoutGrid, LogOut, Users, UserCog } from "lucide-react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { initials } from "../lib/dates";

const ICON = { size: 20, strokeWidth: 1.75 } as const;

export function Layout() {
  const { profile, logout } = useAuth();
  const items = [
    { to: "/", label: "Oversikt", icon: <LayoutGrid {...ICON} />, end: true },
    { to: "/kalender", label: "Kalender", icon: <CalendarDays {...ICON} /> },
    { to: "/kunder", label: "Kunder", icon: <Users {...ICON} /> },
    ...(profile?.role === "admin" ? [{ to: "/brukere", label: "Brukere", icon: <UserCog {...ICON} /> }] : []),
  ];

  return (
    <div className="shell">
      <nav className="sidenav" aria-label="Hovedmeny">
        <div className="sidenav__brand" title="Bilgarasjen">
          <CarFront size={24} strokeWidth={1.75} />
          <span className="sr-only">Bilgarasjen</span>
        </div>
        {items.map((it) => (
          <NavLink
            key={it.to}
            to={it.to}
            end={it.end}
            className={({ isActive }) => `sidenav__item${isActive ? " is-active" : ""}`}
            aria-label={it.label}
            title={it.label}
          >
            {it.icon}
          </NavLink>
        ))}
        <div className="sidenav__spacer" />
        <button type="button" className="sidenav__item" onClick={logout} aria-label="Logg ut" title="Logg ut">
          <LogOut {...ICON} />
        </button>
        <div className="avatar" title={profile?.name}>
          {initials(profile?.name ?? "")}
        </div>
      </nav>
      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
