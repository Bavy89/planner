import { addMonths, isSameDay, isSameMonth, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useEffect, useState } from "react";
import { cap, fmt, monthGrid, WEEKDAYS_SHORT } from "../lib/dates";

interface Props {
  selected: Date;
  onSelect: (d: Date) => void;
  eventDays?: Set<string>;
  onMonthChange?: (month: Date) => void;
}

export const dayKey = (d: Date) => fmt(d, "yyyy-MM-dd");

export function MiniCalendar({ selected, onSelect, eventDays, onMonthChange }: Props) {
  const [month, setMonth] = useState(selected);
  useEffect(() => setMonth(selected), [selected]);
  useEffect(() => onMonthChange?.(month), [month]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = new Date();

  return (
    <div className="minical">
      <div className="row-between">
        <span className="t-body-strong">{cap(fmt(month, "MMMM yyyy"))}</span>
        <div className="row" style={{ gap: 0 }}>
          <button type="button" className="btn btn--ghost btn--icon" aria-label="Forrige måned" onClick={() => setMonth(subMonths(month, 1))}>
            <ChevronLeft size={20} strokeWidth={1.75} />
          </button>
          <button type="button" className="btn btn--ghost btn--icon" aria-label="Neste måned" onClick={() => setMonth(addMonths(month, 1))}>
            <ChevronRight size={20} strokeWidth={1.75} />
          </button>
        </div>
      </div>
      <div className="minical__grid">
        {WEEKDAYS_SHORT.map((w) => (
          <span key={w} className="minical__wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {monthGrid(month).map((d) => {
          const cls = [
            "minical__day",
            !isSameMonth(d, month) && "is-outside",
            isSameDay(d, today) && "is-today",
            isSameDay(d, selected) && "is-selected",
            eventDays?.has(dayKey(d)) && "has-events",
          ]
            .filter(Boolean)
            .join(" ");
          return (
            <button
              key={d.toISOString()}
              type="button"
              className={cls}
              onClick={() => onSelect(d)}
              aria-pressed={isSameDay(d, selected)}
              aria-label={cap(fmt(d, "EEEE d. MMMM"))}
            >
              {fmt(d, "d")}
            </button>
          );
        })}
      </div>
    </div>
  );
}
