import React, { useMemo, useState } from 'react';
import moment from 'moment';
import { getProjectName } from '../../utils/logSearch';

/*
 * גרפים קלים ב-HTML/CSS (בלי ספרייה חיצונית).
 * - סדרה אחת בכל גרף, צבע אחד (--series-1), ולכן אין צורך במקרא.
 * - כל עמודה היא כפתור: ריחוף / פוקוס מקלדת מציגים tooltip, לחיצה פותחת את הדוחות.
 * - לכל גרף טבלה נסתרת לקוראי מסך.
 */

const round1 = (n) => Math.round(n * 10) / 10;

/* ---------- שעות עבודה לפי יום ---------- */
export const HoursByDayChart = ({ logs, startDate, endDate, onSelectDay }) => {
  const [active, setActive] = useState(null);

  const days = useMemo(() => {
    const start = moment(startDate);
    const end = moment(endDate);
    if (!start.isValid() || !end.isValid() || end.isBefore(start)) return [];
    const span = end.diff(start, 'days') + 1;
    if (span > 62) return []; // טווח ארוך מדי לגרף יומי

    const map = new Map();
    for (let i = 0; i < span; i++) {
      const d = start.clone().add(i, 'days');
      map.set(d.format('YYYY-MM-DD'), { key: d.format('YYYY-MM-DD'), date: d, hours: 0, count: 0 });
    }
    logs.forEach((l) => {
      const k = moment(l.date).format('YYYY-MM-DD');
      const slot = map.get(k);
      if (slot) {
        slot.hours += Number(l.workHours) || 0;
        slot.count += 1;
      }
    });
    return [...map.values()].map((d) => ({ ...d, hours: round1(d.hours) }));
  }, [logs, startDate, endDate]);

  if (days.length === 0) {
    return <p className="text-muted small mb-0">בחר טווח של עד חודשיים כדי לראות גרף יומי.</p>;
  }

  const max = Math.max(...days.map((d) => d.hours), 1);
  const niceMax = Math.ceil(max / 4) * 4 || 4;
  const ticks = [niceMax, niceMax / 2, 0];
  const peak = days.reduce((a, b) => (b.hours > a.hours ? b : a), days[0]);
  const today = moment().format('YYYY-MM-DD');
  const dense = days.length > 16;
  const labelEvery = days.length > 31 ? 7 : dense ? 3 : 1;

  return (
    <div className="viz-root">
      <div className="col-chart" role="group" aria-label="שעות עבודה לפי יום">
        <div className="col-axis" aria-hidden="true">
          {ticks.map((t) => (
            <span key={t}>{t}</span>
          ))}
        </div>
        <div className="col-plot">
          <div className="col-grid" aria-hidden="true">
            {ticks.map((t) => (
              <span key={t} />
            ))}
          </div>
          <div className="col-bars">
            {days.map((d, i) => {
              const pct = (d.hours / niceMax) * 100;
              const isActive = active === d.key;
              const showValue = d.hours > 0 && (d.key === peak.key || isActive);
              const label = `${d.date.format('dddd DD/MM')}: ${d.hours} שעות, ${d.count} דוחות`;
              return (
                <button
                  type="button"
                  key={d.key}
                  className={`col-slot ${isActive ? 'is-active' : ''} ${d.key === today ? 'is-today' : ''}`}
                  aria-label={label}
                  onMouseEnter={() => setActive(d.key)}
                  onMouseLeave={() => setActive(null)}
                  onFocus={() => setActive(d.key)}
                  onBlur={() => setActive(null)}
                  onClick={() => d.count > 0 && onSelectDay?.(d.key)}
                  disabled={d.count === 0 && !onSelectDay}
                >
                  <span className="col-bar-wrap">
                    {showValue && <span className="col-value">{d.hours}</span>}
                    <span
                      className="col-bar"
                      style={{ height: `${pct}%`, animationDelay: `${Math.min(i * 18, 500)}ms` }}
                    />
                  </span>
                  <span className="col-label" aria-hidden="true">
                    {i % labelEvery === 0 || d.key === today ? (dense ? d.date.format('D/M') : d.date.format('dd D/M')) : ''}
                  </span>
                  {isActive && (
                    <span className="viz-tooltip" role="presentation">
                      <strong>{d.hours} שעות</strong>
                      <span>{d.count} דוחות</span>
                      <span className="text-muted">{d.date.format('dddd, DD/MM')}</span>
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <table className="visually-hidden">
        <caption>שעות עבודה לפי יום</caption>
        <thead>
          <tr>
            <th scope="col">תאריך</th>
            <th scope="col">שעות</th>
            <th scope="col">דוחות</th>
          </tr>
        </thead>
        <tbody>
          {days.map((d) => (
            <tr key={d.key}>
              <td>{d.date.format('DD/MM/YYYY')}</td>
              <td>{d.hours}</td>
              <td>{d.count}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

/* ---------- שעות לפי פרויקט ---------- */
export const HoursByProjectChart = ({ logs, onSelectProject, limit = 6 }) => {
  const rows = useMemo(() => {
    const map = new Map();
    logs.forEach((l) => {
      const name = getProjectName(l).trim() || 'ללא פרויקט';
      const row = map.get(name) || { name, hours: 0, count: 0 };
      row.hours += Number(l.workHours) || 0;
      row.count += 1;
      map.set(name, row);
    });
    const sorted = [...map.values()].sort((a, b) => b.hours - a.hours);
    if (sorted.length <= limit) return sorted.map((r) => ({ ...r, hours: round1(r.hours) }));
    const top = sorted.slice(0, limit - 1);
    const rest = sorted.slice(limit - 1);
    return [
      ...top,
      {
        name: `אחר (${rest.length})`,
        other: true,
        hours: rest.reduce((s, r) => s + r.hours, 0),
        count: rest.reduce((s, r) => s + r.count, 0),
      },
    ].map((r) => ({ ...r, hours: round1(r.hours) }));
  }, [logs, limit]);

  if (rows.length === 0) return <p className="text-muted small mb-0">אין נתונים להצגה.</p>;

  const max = Math.max(...rows.map((r) => r.hours), 1);

  return (
    <div className="viz-root">
      <ul className="bar-list">
        {rows.map((r, i) => (
          <li key={r.name}>
            <button
              type="button"
              className="bar-row"
              disabled={r.other || !onSelectProject}
              onClick={() => onSelectProject?.(r.name)}
              aria-label={`${r.name}: ${r.hours} שעות ב-${r.count} דוחות${r.other ? '' : '. לחץ לסינון'}`}
              title={r.other ? undefined : 'לחץ לסינון לפי הפרויקט'}
            >
              <span className="bar-name">{r.name}</span>
              <span className="bar-track" aria-hidden="true">
                <span
                  className="bar-fill"
                  style={{ width: `${Math.max((r.hours / max) * 100, 2)}%`, animationDelay: `${i * 60}ms` }}
                />
                <span className="bar-value">{r.hours} ש׳</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};

/* ---------- פילוח סטטוסים (פס מפולח) ---------- */
const STATUS_PARTS = [
  { key: 'approved', label: 'מאושר', color: 'var(--status-good)' },
  { key: 'submitted', label: 'ממתין לאישור', color: 'var(--status-warning)' },
  { key: 'draft', label: 'טיוטה', color: 'var(--status-neutral)' },
];

export const StatusSplit = ({ logs, onSelectStatus }) => {
  const total = logs.length;
  const parts = STATUS_PARTS.map((p) => ({ ...p, count: logs.filter((l) => l.status === p.key).length }));

  if (total === 0) return null;

  return (
    <div className="viz-root">
      <div
        className="seg-bar"
        role="img"
        aria-label={parts.map((p) => `${p.label} ${p.count}`).join(', ')}
      >
        {parts
          .filter((p) => p.count > 0)
          .map((p) => (
            <span
              key={p.key}
              style={{ flexGrow: p.count, background: p.color }}
              title={`${p.label}: ${p.count} (${Math.round((p.count / total) * 100)}%)`}
            />
          ))}
      </div>
      <ul className="seg-legend">
        {parts.map((p) => (
          <li key={p.key}>
            <button
              type="button"
              className="seg-legend-item"
              onClick={() => onSelectStatus?.(p.key)}
              disabled={!onSelectStatus || p.count === 0}
            >
              <span className="seg-swatch" style={{ background: p.color }} aria-hidden="true" />
              <span>{p.label}</span>
              <strong>{p.count}</strong>
              <span className="text-muted small">({Math.round((p.count / total) * 100)}%)</span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
};
