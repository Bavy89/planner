import { addDays, endOfMonth, endOfWeek, isSameDay, startOfDay, startOfMonth, startOfWeek } from "date-fns";
import { CalendarClock, Car, KeyRound, Mail, Plus, StickyNote, Users, Wrench } from "lucide-react";
import { useMemo, useState } from "react";
import { useAuth } from "../auth/AuthProvider";
import { Avatar } from "../components/Avatar";
import { AppointmentDialog } from "../components/AppointmentDialog";
import { dayKey, MiniCalendar } from "../components/MiniCalendar";
import { useAppointments, useCustomers } from "../data/api";
import { typeLabel, type Appointment, type AppointmentType } from "../data/types";
import { cap, dayInitials, dayLabel, fmt, timeRange, WEEK_OPTS } from "../lib/dates";

const TYPE_ICON: Record<AppointmentType, typeof Users> = {
  mote: Users,
  service: Wrench,
  utlan: KeyRound,
  provekjoring: Car,
  notat: StickyNote,
  annet: CalendarClock,
};

export function Dashboard() {
  const { profile } = useAuth();
  const now = new Date();
  const today = startOfDay(now);
  const [selected, setSelected] = useState(today);
  const [calMonth, setCalMonth] = useState(today);
  const [open, setOpen] = useState<Appointment | "new" | null>(null);

  // Henter fra starten av uken / måneden som vises, til 60 dager frem.
  const from = useMemo(
    () => new Date(Math.min(startOfWeek(today, WEEK_OPTS).getTime(), startOfWeek(startOfMonth(calMonth), WEEK_OPTS).getTime())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today.getTime(), calMonth.getFullYear(), calMonth.getMonth()],
  );
  const to = useMemo(
    () => new Date(Math.max(addDays(today, 60).getTime(), addDays(endOfMonth(calMonth), 7).getTime())),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [today.getTime(), calMonth.getFullYear(), calMonth.getMonth()],
  );
  const appts = useAppointments(from, to);
  const customers = useCustomers();

  const todayCount = appts.data.filter((a) => isSameDay(a.start, today)).length;
  const weekEnd = endOfWeek(today, WEEK_OPTS);
  const weekCount = appts.data.filter((a) => a.start >= startOfWeek(today, WEEK_OPTS) && a.start <= weekEnd).length;
  const upcoming = appts.data.filter((a) => a.end >= now && a.start < addDays(today, 14));
  const eventDays = new Set(appts.data.map((a) => dayKey(a.start)));
  const eventInitials = dayInitials(appts.data);
  const selectedItems = appts.data.filter((a) => isSameDay(a.start, selected));

  const groups = groupByDay(upcoming);
  const greeting = now.getHours() < 10 ? "God morgen" : now.getHours() < 18 ? "God dag" : "God kveld";

  return (
    <>
      <header className="page-header">
        <div className="page-header__person">
          <Avatar name={profile?.nickname || profile?.name || ""} photo={profile?.photo ?? ""} />
          <div className="page-header__titles">
            <span className="t-label">{cap(fmt(now, "EEEE d. MMMM"))}</span>
            <h1 className="t-heading-lg">
              {greeting}, {profile?.name.split(" ")[0]}
            </h1>
          </div>
        </div>
        <button type="button" className="btn btn--primary" onClick={() => setOpen("new")}>
          <Plus size={20} strokeWidth={1.75} /> Ny avtale
        </button>
      </header>

      <section className="grid-3" aria-label="Nøkkeltall">
        <Stat label="I dag" value={todayCount} hint={todayCount === 1 ? "avtale" : "avtaler"} />
        <Stat label="Denne uken" value={weekCount} hint={`uke ${fmt(today, "I")}`} />
        <Stat label="Kunder" value={customers.data.length} hint="registrert" />
      </section>

      <div className="grid-2">
        <section className="panel" aria-labelledby="upcoming-h">
          <div className="panel__head">
            <h2 id="upcoming-h" className="t-heading-md">
              Kommende avtaler
            </h2>
            <span className="t-label">14 dager</span>
          </div>
          {appts.loading ? (
            <p className="muted">Laster</p>
          ) : groups.length === 0 ? (
            <p className="empty">Ingen avtaler de neste 14 dagene.</p>
          ) : (
            <div className="stack-lg">
              {groups.map(([day, items]) => (
                <div key={day.toISOString()} className="stack">
                  <span className="t-label">{dayLabel(day)}</span>
                  {items.map((a) => (
                    <AppointmentCard key={a.id} a={a} onClick={() => setOpen(a)} />
                  ))}
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="panel" aria-labelledby="cal-h">
          <h2 id="cal-h" className="t-heading-md">
            Kalender
          </h2>
          <MiniCalendar selected={selected} onSelect={setSelected} eventDays={eventDays} eventInitials={eventInitials} onMonthChange={setCalMonth} />
          <div className="stack">
            <span className="t-label">{dayLabel(selected)}</span>
            {selectedItems.length === 0 ? (
              <p className="empty">Ingen avtaler.</p>
            ) : (
              selectedItems.map((a) => <AppointmentCard key={a.id} a={a} onClick={() => setOpen(a)} />)
            )}
          </div>
        </section>
      </div>

      {open && (
        <AppointmentDialog
          appointment={open === "new" ? undefined : appts.data.find((x) => x.id === open.id) ?? open}
          initialStart={open === "new" && !isSameDay(selected, today) ? withHour(selected, 9) : undefined}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  );
}

function Stat({ label, value, hint }: { label: string; value: number; hint: string }) {
  return (
    <div className="panel stat">
      <span className="t-label">{label}</span>
      <span className="t-display">{value}</span>
      <span className="t-body-sm muted">{hint}</span>
    </div>
  );
}

export function AppointmentCard({ a, onClick, showDate }: { a: Appointment; onClick: () => void; showDate?: boolean }) {
  const past = a.end < new Date();
  const TypeIcon = TYPE_ICON[a.type] ?? CalendarClock;
  return (
    <button type="button" className={`card card--appt${past ? " is-resolved" : ""}`} onClick={onClick}>
      <span className="card__icon" aria-hidden="true">
        <TypeIcon size={20} strokeWidth={1.75} />
      </span>
      <span className="card__body">
        <span className="card__title">{a.title}</span>
        <span className="card__meta">
          <span className="card__time-inline">{showDate ? `${fmt(a.start, "d. MMM")} · ` : ""}{timeRange(a.start, a.end)}</span>
          {a.customerName && <span>{a.customerName}</span>}
          {a.vehicle && <span>{a.vehicle}</span>}
          <span>Ansvarlig: {a.assignedName || "Ingen"}</span>
          {a.lastEmailSentAt && (
            <span className="row" style={{ gap: 4 }} title="E-post sendt">
              <Mail size={12} strokeWidth={1.75} /> Sendt
            </span>
          )}
        </span>
        <span className="pill card__type-pill">{typeLabel(a.type)}</span>
      </span>
      <span className="card__time-badge">
        {showDate && <span>{fmt(a.start, "d. MMM")}</span>}
        <span>{timeRange(a.start, a.end)}</span>
      </span>
    </button>
  );
}

function groupByDay(items: Appointment[]): [Date, Appointment[]][] {
  const map = new Map<string, [Date, Appointment[]]>();
  for (const a of items) {
    const k = dayKey(a.start);
    if (!map.has(k)) map.set(k, [startOfDay(a.start), []]);
    map.get(k)![1].push(a);
  }
  return [...map.values()];
}

function withHour(d: Date, h: number): Date {
  const r = new Date(d);
  r.setHours(h, 0, 0, 0);
  return r;
}
