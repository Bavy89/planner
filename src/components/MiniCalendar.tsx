import { addMonths, isSameDay, isSameMonth, subMonths } from "date-fns";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Fragment, useEffect, useState } from "react";
import { cap, fmt, monthGrid, WEEKDAYS_SHORT } from "../lib/dates";

interface Props {
  selected: Date;
  onSelect: (d: Date) => void;
  eventDays?: Set<string>;
  /** Initial(er) som vises i en sirkel på dager med avtale (brukes på mobil). */
  eventInitials?: Map<string, string>;
  onMonthChange?: (month: Date) => void;
  /** Markerer hele uken til valgt dag. */
  highlightWeek?: boolean;
}

export const dayKey = (d: Date) => fmt(d, "yyyy-MM-dd");

export function MiniCalendar({ selected, onSelect, eventDays, eventInitials, onMonthChange, highlightWeek }: Props) {
  const [month, setMonth] = useState(selected);
  useEffect(() => setMonth(selected), [selected]);
  useEffect(() => onMonthChange?.(month), [month]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = new Date();
  const days = monthGrid(month);
  const selectedIndex = highlightWeek ? days.findIndex((d) => isSameDay(d, selected)) : -1;
  const week = selectedIndex === -1 ? -1 : Math.floor(selectedIndex / 7);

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
        {/* Rad 1 er ukedagene. Absolutt plassert, så dagene beholder rekkefølgen i rutenettet. */}
        {week !== -1 && <span className="minical__week" style={{ gridRow: `${week + 2} / ${week + 3}` }} aria-hidden="true" />}
        <span className="minical__weeks" aria-hidden="true" />
        <span aria-hidden="true" />
        {WEEKDAYS_SHORT.map((w) => (
          <span key={w} className="minical__wd" aria-hidden="true">
            {w}
          </span>
        ))}
        {days.map((d, i) => {
          const cls = [
            "minical__day",
            !isSameMonth(d, month) && "is-outside",
            Math.floor(i / 7) === week && "in-week",
            isSameDay(d, today) && "is-today",
            isSameDay(d, selected) && "is-selected",
            eventDays?.has(dayKey(d)) && "has-events",
          ]
            .filter(Boolean)
            .join(" ");
          const initial = eventInitials?.get(dayKey(d));
          return (
            <Fragment key={d.toISOString()}>
              {/* Ukenummer etter ISO 8601 (norsk standard), regnet fra mandagen i raden. */}
              {i % 7 === 0 && (
                <span className="minical__wk" title={`Uke ${fmt(d, "I")}`}>
                  <span className="sr-only">Uke </span>
                  {fmt(d, "I")}
                </span>
              )}
              <button
                type="button"
                className={cls}
                onClick={() => onSelect(d)}
                aria-pressed={isSameDay(d, selected)}
                aria-label={cap(fmt(d, "EEEE d. MMMM"))}
              >
                <span className="minical__num">{fmt(d, "d")}</span>
                {initial && (
                  <span className="minical__badge" aria-hidden="true">
                    {initial}
                  </span>
                )}
              </button>
            </Fragment>
          );
        })}
      </div>
    </div>
  );
}
