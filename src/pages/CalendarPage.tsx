import {
  addDays,
  addMonths,
  addWeeks,
  endOfMonth,
  endOfWeek,
  isSameDay,
  isSameMonth,
  startOfDay,
  startOfMonth,
  startOfWeek,
  subMonths,
  subWeeks,
} from "date-fns";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { AppointmentDialog } from "../components/AppointmentDialog";
import { Field, Select } from "../components/Field";
import { dayKey, MiniCalendar } from "../components/MiniCalendar";
import { ThemeButton } from "../components/ThemeButton";
import { useAppointments, useUsers } from "../data/api";
import { typeLabel, type Appointment } from "../data/types";
import { cap, dayInitials, fmt, monthGrid, timeRange, WEEK_OPTS, WEEKDAYS_SHORT, weekDays } from "../lib/dates";
import { AppointmentCard } from "./Dashboard";

const DAY_HOURS = 24; // Hele døgnet, 00:00–24:00
const DAY_MIN = DAY_HOURS * 60;
const SCROLL_TO_HOUR = 7; // Ukesvisningen åpner på 07:00
const SLOT_MIN = 30;
const SLOT_PX = 28;
const PX_PER_MIN = SLOT_PX / SLOT_MIN;

type View = "uke" | "maned";

export function CalendarPage() {
  const [params, setParams] = useSearchParams();
  const view: View = params.get("visning") === "maned" ? "maned" : "uke";
  const dateParam = params.get("dato");
  const date = dateParam ? new Date(`${dateParam}T00:00:00`) : startOfDay(new Date());
  const [assignee, setAssignee] = useState("");
  const [open, setOpen] = useState<{ appt?: Appointment; start?: Date } | null>(null);

  const setDate = (d: Date) => setParams((p) => (p.set("dato", dayKey(d)), p), { replace: true });
  const setView = (v: View) => setParams((p) => (p.set("visning", v), p), { replace: true });

  const [from, to] = useMemo(() => {
    if (view === "uke") return [startOfWeek(date, WEEK_OPTS), addDays(endOfWeek(date, WEEK_OPTS), 1)];
    return [startOfWeek(startOfMonth(date), WEEK_OPTS), addDays(endOfWeek(endOfMonth(date), WEEK_OPTS), 1)];
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view, dayKey(date)]);

  const appts = useAppointments(from, to);
  const users = useUsers();
  const items = assignee ? appts.data.filter((a) => a.assignedTo === assignee) : appts.data;
  const eventDays = new Set(items.map((a) => dayKey(a.start)));
  const eventInitials = dayInitials(items);

  const step = (dir: 1 | -1) => {
    if (view === "uke") setDate(dir === 1 ? addWeeks(date, 1) : subWeeks(date, 1));
    else setDate(dir === 1 ? addMonths(date, 1) : subMonths(date, 1));
  };

  const title =
    view === "uke"
      ? `Uke ${fmt(date, "I")} · ${cap(fmt(startOfWeek(date, WEEK_OPTS), "MMMM yyyy"))}`
      : cap(fmt(date, "MMMM yyyy"));

  const dayItems = items.filter((a) => isSameDay(a.start, date));

  return (
    <div className="with-aside">
      <aside className="aside" aria-label="Kalendervalg">
        <button type="button" className="btn btn--primary btn--block" onClick={() => setOpen({ start: withHour(date, 9) })}>
          <Plus size={20} strokeWidth={1.75} /> Ny avtale
        </button>
        <MiniCalendar selected={date} onSelect={setDate} eventDays={eventDays} eventInitials={eventInitials} />
        <Field label="Ansvarlig" htmlFor="cal-assignee">
          <Select id="cal-assignee" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
            <option value="">Alle</option>
            {users.data.map((u) => (
              <option key={u.id} value={u.id}>
                {u.name}
              </option>
            ))}
          </Select>
        </Field>
        <div className="stack">
          <span className="t-label">{cap(fmt(date, "EEEE d. MMMM"))}</span>
          {dayItems.length === 0 ? (
            <p className="t-body-sm muted">Ingen avtaler.</p>
          ) : (
            dayItems.map((a) => <AppointmentCard key={a.id} a={a} onClick={() => setOpen({ appt: a })} />)
          )}
        </div>
      </aside>

      <section className="panel" aria-labelledby="cal-title">
        <div className="panel__head wrap">
          <div className="row">
            <button type="button" className="btn btn--secondary btn--icon" aria-label="Forrige" onClick={() => step(-1)}>
              <ChevronLeft size={20} strokeWidth={1.75} />
            </button>
            <button type="button" className="btn btn--secondary btn--icon" aria-label="Neste" onClick={() => step(1)}>
              <ChevronRight size={20} strokeWidth={1.75} />
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => setDate(startOfDay(new Date()))}>
              I dag
            </button>
            <h1 id="cal-title" className="t-heading-lg">
              {title}
            </h1>
          </div>
          <div className="calendar-tools">
            <div className="segmented" role="group" aria-label="Visning">
              <button type="button" aria-pressed={view === "uke"} onClick={() => setView("uke")}>
                Uke
              </button>
              <button type="button" aria-pressed={view === "maned"} onClick={() => setView("maned")}>
                Måned
              </button>
            </div>
            <ThemeButton />
          </div>
        </div>
        {appts.error && <p className="form-error">Kunne ikke hente avtaler.</p>}
        <div className={`table-wrap${view === "uke" ? " week-scroll" : ""}`}>
          {view === "uke" ? (
            <WeekView date={date} items={items} onOpen={(a) => setOpen({ appt: a })} onCreate={(start) => setOpen({ start })} />
          ) : (
            <MonthView
              date={date}
              items={items}
              onOpen={(a) => setOpen({ appt: a })}
              onPickDay={(d) => {
                setParams((p) => (p.set("dato", dayKey(d)), p.set("visning", "uke"), p), { replace: true });
              }}
            />
          )}
        </div>
      </section>

      {open && (
        <AppointmentDialog
          appointment={open.appt ? (appts.data.find((x) => x.id === open.appt!.id) ?? open.appt) : undefined}
          initialStart={open.start}
          onClose={() => setOpen(null)}
        />
      )}
    </div>
  );
}

function WeekView({
  date,
  items,
  onOpen,
  onCreate,
}: {
  date: Date;
  items: Appointment[];
  onOpen: (a: Appointment) => void;
  onCreate: (start: Date) => void;
}) {
  const days = weekDays(date);
  const now = useNow();
  const slots = DAY_MIN / SLOT_MIN;
  const hours = Array.from({ length: DAY_HOURS }, (_, i) => i);

  const weekRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const scroller = weekRef.current?.parentElement;
    if (scroller) scroller.scrollTop = SCROLL_TO_HOUR * 60 * PX_PER_MIN - 12; // litt luft så klokkeslettet ikke kuttes
  }, []);

  return (
    <div className="week" ref={weekRef}>
      <div className="week__corner" />
      {days.map((d, i) => (
        <div
          key={d.toISOString()}
          className={`week__head${isSameDay(d, now) ? " is-today" : ""}${d.getDay() === 0 ? " is-sunday" : ""}`}
        >
          <span className="t-label">{WEEKDAYS_SHORT[i]}</span>
          <span className="num">{fmt(d, "d")}</span>
        </div>
      ))}

      <div className="week__hours" aria-hidden="true">
        {hours.map((h) => (
          <div key={h} className="week__hour">
            {String(h).padStart(2, "0")}:00
          </div>
        ))}
      </div>
      {days.map((d) => {
        const dayItems = items.filter((a) => isSameDay(a.start, d));
        const lanes = layoutLanes(dayItems);
        return (
          <div key={d.toISOString()} className={`week__col${d.getDay() === 0 ? " is-sunday" : ""}`}>
            {Array.from({ length: slots }, (_, i) => {
              const start = new Date(d);
              start.setHours(0, i * SLOT_MIN, 0, 0);
              return (
                <button
                  key={i}
                  type="button"
                  className="week__slot"
                  onClick={() => onCreate(start)}
                  aria-label={`Ny avtale ${fmt(start, "EEEE d. MMMM 'kl.' HH:mm")}`}
                  tabIndex={i % 2 === 0 ? 0 : -1}
                />
              );
            })}
            {isSameDay(d, now) && (
              <div className="week__now" style={{ top: minutesInDay(now, d) * PX_PER_MIN }} aria-hidden="true" />
            )}
            {dayItems.map((a) => {
              const startPx = minutesInDay(a.start, d) * PX_PER_MIN;
              const endPx = minutesInDay(a.end, d) * PX_PER_MIN;
              const height = Math.max(SLOT_PX - 4, endPx - startPx - 2);
              const top = Math.min(startPx, DAY_MIN * PX_PER_MIN - height);
              const { lane, of } = lanes.get(a.id)!;
              const width = 100 / of;
              return (
                <button
                  key={a.id}
                  type="button"
                  className={`week__event type-${a.type}${height < 44 ? " is-short" : ""}`}
                  style={{ top, height, left: `calc(${lane * width}% + 4px)`, right: "auto", width: `calc(${width}% - 8px)` }}
                  onClick={() => onOpen(a)}
                  title={`${a.title} · ${timeRange(a.start, a.end)}`}
                >
                  {height < 44 ? (
                    <span className="t-body-sm">
                      <strong>{fmt(a.start, "HH:mm")}</strong> {a.title}
                    </span>
                  ) : (
                    <>
                      <span className="card__title">{a.title}</span>
                      <span className="t-body-sm muted">{timeRange(a.start, a.end)}</span>
                    </>
                  )}
                  {height > 70 && a.customerName && <span className="t-body-sm muted">{a.customerName}</span>}
                  {height > 90 && <span className="t-label">{typeLabel(a.type)}</span>}
                </button>
              );
            })}
          </div>
        );
      })}
    </div>
  );
}

function MonthView({
  date,
  items,
  onOpen,
  onPickDay,
}: {
  date: Date;
  items: Appointment[];
  onOpen: (a: Appointment) => void;
  onPickDay: (d: Date) => void;
}) {
  const today = new Date();
  const MAX = 3;
  return (
    <div className="month" style={{ minWidth: 700 }}>
      {WEEKDAYS_SHORT.map((w, i) => (
        <span key={w} className={`t-label month__wd${i === 6 ? " is-sunday" : ""}`}>
          {w}
        </span>
      ))}
      {monthGrid(date).map((d) => {
        const dayItems = items.filter((a) => isSameDay(a.start, d));
        const cls = [
          "month__cell",
          !isSameMonth(d, date) && "is-outside",
          isSameDay(d, today) && "is-today",
          d.getDay() === 0 && "is-sunday",
        ]
          .filter(Boolean)
          .join(" ");
        return (
          <div
            key={d.toISOString()}
            className={cls}
            role="button"
            tabIndex={0}
            aria-label={`${cap(fmt(d, "EEEE d. MMMM"))}, ${dayItems.length} avtaler`}
            onClick={() => onPickDay(d)}
            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && (e.preventDefault(), onPickDay(d))}
          >
            <span className="month__num">{fmt(d, "d")}</span>
            {dayItems.slice(0, MAX).map((a) => (
              <button
                key={a.id}
                type="button"
                className="month__ev"
                onClick={(e) => {
                  e.stopPropagation();
                  onOpen(a);
                }}
              >
                {fmt(a.start, "HH:mm")} {a.title}
              </button>
            ))}
            {dayItems.length > MAX && <span className="month__more">{dayItems.length - MAX} til</span>}
          </div>
        );
      })}
    </div>
  );
}

/** Fordeler overlappende avtaler i kolonner. */
function layoutLanes(items: Appointment[]): Map<string, { lane: number; of: number }> {
  const sorted = [...items].sort((a, b) => a.start.getTime() - b.start.getTime() || b.end.getTime() - a.end.getTime());
  const result = new Map<string, { lane: number; of: number }>();
  let cluster: { id: string; lane: number }[] = [];
  let laneEnds: number[] = [];
  let clusterEnd = 0;

  const flush = () => {
    const of = Math.max(1, laneEnds.length);
    for (const c of cluster) result.set(c.id, { lane: c.lane, of });
    cluster = [];
    laneEnds = [];
  };

  for (const a of sorted) {
    const s = a.start.getTime();
    const e = Math.max(a.end.getTime(), s + 15 * 60000);
    if (cluster.length && s >= clusterEnd) flush();
    let lane = laneEnds.findIndex((end) => end <= s);
    if (lane === -1) {
      lane = laneEnds.length;
      laneEnds.push(e);
    } else laneEnds[lane] = e;
    cluster.push({ id: a.id, lane });
    clusterEnd = Math.max(clusterEnd, e);
  }
  flush();
  return result;
}

/** Klokkeslett som minutter fra midnatt på gitt dag. Følger klokka, også ved overgang til sommer-/vintertid. */
function minutesInDay(t: Date, day: Date): number {
  if (isSameDay(t, day)) return t.getHours() * 60 + t.getMinutes();
  return t < day ? 0 : DAY_MIN;
}

function useNow(): Date {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 60000);
    return () => clearInterval(t);
  }, []);
  return now;
}

function withHour(d: Date, h: number): Date {
  const r = new Date(d);
  r.setHours(h, 0, 0, 0);
  return r;
}
