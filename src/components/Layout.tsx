import { CalendarDays, CarFront, LayoutGrid, LogOut, PanelLeftClose, PanelLeftOpen, User, Users, UserCog } from "lucide-react";
import { useEffect, useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../auth/AuthProvider";
import { initials } from "../lib/dates";

const ICON = { size: 20, strokeWidth: 1.75 } as const;
const STORAGE_KEY = "sidenav-expanded";

export function Layout() {
  const { profile, logout } = useAuth();
  const navigate = useNavigate();
  const [expanded, setExpanded] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, String(expanded));
  }, [expanded]);

  const items = [
    { to: "/", label: "Oversikt", icon: <LayoutGrid {...ICON} />, end: true },
    { to: "/kalender", label: "Kalender", icon: <CalendarDays {...ICON} /> },
    { to: "/kunder", label: "Kunder", icon: <Users {...ICON} /> },
    ...(profile?.role === "admin" ? [{ to: "/brukere", label: "Brukere", icon: <UserCog {...ICON} /> }] : []),
  ];

  // Bunnmeny på mobil: hovedvalgene + profil. (Logg ut ligger på profilsiden.)
  const bottomItems = [
    ...items,
    { to: "/profil", label: "Profil", icon: <User {...ICON} />, end: false },
  ];

  return (
    <div className={`shell${expanded ? " shell--expanded" : ""}`}>
      <nav className={`sidenav${expanded ? " is-expanded" : ""}`} aria-label="Hovedmeny">
        <div className="sidenav__top">
          <div className="sidenav__brand" title="Bilgarasjen">
            <CarFront size={24} strokeWidth={1.75} />
            <span className="sidenav__label">Bilgarasjen</span>
          </div>
          <button
            type="button"
            className="sidenav__toggle"
            onClick={() => setExpanded((v) => !v)}
            aria-label={expanded ? "Lukk sidemeny" : "Åpne sidemeny"}
            aria-expanded={expanded}
            title={expanded ? "Lukk sidemeny" : "Åpne sidemeny"}
          >
            {expanded ? <PanelLeftClose {...ICON} /> : <PanelLeftOpen {...ICON} />}
          </button>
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
            <span className="sidenav__label">{it.label}</span>
          </NavLink>
        ))}

        <div className="sidenav__spacer" />

        <button type="button" className="sidenav__item" onClick={logout} aria-label="Logg ut" title="Logg ut">
          <LogOut {...ICON} />
          <span className="sidenav__label">Logg ut</span>
        </button>
        <button
          type="button"
          className="sidenav__profile"
          onClick={() => navigate("/profil")}
          aria-label="Min profil"
          title={profile?.name ? `${profile.name} – min profil` : "Min profil"}
        >
          <span className="avatar">{initials(profile?.nickname || profile?.name || "")}</span>
          <span className="sidenav__label sidenav__profile-name">{profile?.nickname || profile?.name || "Min profil"}</span>
        </button>
      </nav>
      <main className="main">
        <Outlet />
      </main>

      <nav className="bottomnav" aria-label="Hovedmeny">
        {bottomItems.map((it) => (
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
    </div>
  );
}
