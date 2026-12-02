import React, { useEffect, useRef, useState, useCallback } from 'react';
import { Modal, Button } from 'react-bootstrap';
import { FaChevronRight, FaChevronLeft, FaTimes, FaExternalLinkAlt, FaCheck } from 'react-icons/fa';
import moment from 'moment';
import { normalizeText } from '../../utils/logSearch';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- מספר שעולה באנימציה ---------- */
export const CountUp = ({ value, duration = 700, decimals = 0 }) => {
  const target = Number(value) || 0;
  const [shown, setShown] = useState(prefersReducedMotion() ? target : 0);
  const fromRef = useRef(0);

  useEffect(() => {
    if (prefersReducedMotion()) {
      setShown(target);
      return undefined;
    }
    const from = fromRef.current;
    const start = performance.now();
    let frame;
    const tick = (now) => {
      const t = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      setShown(from + (target - from) * eased);
      if (t < 1) frame = requestAnimationFrame(tick);
      else fromRef.current = target;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  const factor = 10 ** decimals;
  return <>{(Math.round(shown * factor) / factor).toLocaleString('he-IL')}</>;
};

/* ---------- הדגשת מילות חיפוש ---------- */
export const Highlight = ({ text, query }) => {
  const value = String(text ?? '');
  const words = normalizeText(query).split(' ').filter((w) => w.length > 1);
  if (!value || words.length === 0) return value;

  // מחפשים בגרסה מנורמלת אבל מסמנים על הטקסט המקורי (אורך זהה כשאין ניקוד/גרשיים)
  const lower = value.toLowerCase();
  const ranges = [];
  words.forEach((w) => {
    let idx = lower.indexOf(w);
    while (idx !== -1) {
      ranges.push([idx, idx + w.length]);
      idx = lower.indexOf(w, idx + w.length);
    }
  });
  if (ranges.length === 0) return value;

  ranges.sort((a, b) => a[0] - b[0]);
  const merged = [];
  ranges.forEach((r) => {
    const last = merged[merged.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else merged.push([...r]);
  });

  const out = [];
  let pos = 0;
  merged.forEach(([s, e], i) => {
    if (s > pos) out.push(value.slice(pos, s));
    out.push(<mark key={i}>{value.slice(s, e)}</mark>);
    pos = e;
  });
  if (pos < value.length) out.push(value.slice(pos));
  return <>{out}</>;
};

/* ---------- גלריית תמונות במסך מלא ---------- */
export const Lightbox = ({ photos, index, onClose, onIndex }) => {
  const open = index !== null && index !== undefined;
  const count = photos.length;

  // ב-RTL: חץ ימינה = הקודמת, חץ שמאלה = הבאה
  const prev = useCallback(() => onIndex((index - 1 + count) % count), [index, count, onIndex]);
  const next = useCallback(() => onIndex((index + 1) % count), [index, count, onIndex]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (e) => {
      if (e.key === 'ArrowRight') prev();
      if (e.key === 'ArrowLeft') next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, prev, next]);

  if (!open || !photos[index]) return null;
  const photo = photos[index];

  return (
    <Modal show onHide={onClose} centered size="xl" className="lightbox" aria-labelledby="lightbox-title">
      <div className="lightbox-head">
        <span id="lightbox-title">
          {photo.name} <span className="text-muted">· {index + 1} / {count}</span>
        </span>
        <div className="d-flex gap-2">
          <Button
            as="a"
            href={photo.url}
            target="_blank"
            rel="noopener noreferrer"
            size="sm"
            variant="outline-light"
            aria-label="פתיחה בחלון חדש"
            title="פתיחה בחלון חדש"
          >
            <FaExternalLinkAlt aria-hidden="true" />
          </Button>
          <Button size="sm" variant="outline-light" onClick={onClose} aria-label="סגירה" title="סגירה (Esc)">
            <FaTimes aria-hidden="true" />
          </Button>
        </div>
      </div>
      <div className="lightbox-stage">
        {count > 1 && (
          <button type="button" className="lightbox-nav is-prev" onClick={prev} aria-label="התמונה הקודמת">
            <FaChevronRight aria-hidden="true" />
          </button>
        )}
        <img key={photo.url} src={photo.url} alt={photo.name} />
        {count > 1 && (
          <button type="button" className="lightbox-nav is-next" onClick={next} aria-label="התמונה הבאה">
            <FaChevronLeft aria-hidden="true" />
          </button>
        )}
      </div>
      {count > 1 && (
        <div className="lightbox-thumbs">
          {photos.map((p, i) => (
            <button
              type="button"
              key={p.key}
              className={i === index ? 'is-active' : ''}
              onClick={() => onIndex(i)}
              aria-label={`מעבר ל${p.name}`}
              aria-current={i === index}
            >
              <img src={p.url} alt="" />
            </button>
          ))}
        </div>
      )}
    </Modal>
  );
};

/* ---------- פס שבועי: באילו ימים יש דוח ---------- */
export const WeekStrip = ({ logs, days = 7, onSelectDay }) => {
  const reported = new Map();
  logs.forEach((l) => {
    const k = moment(l.date).format('YYYY-MM-DD');
    reported.set(k, (reported.get(k) || 0) + (Number(l.workHours) || 0));
  });

  const list = Array.from({ length: days }, (_, i) => moment().subtract(days - 1 - i, 'days'));
  const todayKey = moment().format('YYYY-MM-DD');

  return (
    <ol className="week-strip" aria-label={`דיווחים ב-${days} הימים האחרונים`}>
      {list.map((d) => {
        const key = d.format('YYYY-MM-DD');
        const hours = reported.get(key);
        const done = hours !== undefined;
        const isWeekend = d.day() === 6; // שבת
        const label = `${d.format('dddd DD/MM')}: ${done ? `דווח, ${Math.round(hours * 10) / 10} שעות` : 'אין דוח'}`;
        return (
          <li key={key}>
            <button
              type="button"
              className={`week-day ${done ? 'is-done' : ''} ${key === todayKey ? 'is-today' : ''} ${isWeekend ? 'is-weekend' : ''}`}
              onClick={() => onSelectDay?.(key, done)}
              aria-label={label}
              title={label}
            >
              <span className="week-name">{d.format('dd')}</span>
              <span className="week-dot" aria-hidden="true">
                {done ? <FaCheck /> : d.format('D')}
              </span>
              <span className="week-hours">{done ? `${Math.round(hours * 10) / 10}ש׳` : '—'}</span>
            </button>
          </li>
        );
      })}
    </ol>
  );
};

/* ---------- ברכה לפי שעה ---------- */
export const greeting = () => {
  const h = new Date().getHours();
  if (h < 5) return 'לילה טוב';
  if (h < 12) return 'בוקר טוב';
  if (h < 17) return 'צהריים טובים';
  if (h < 21) return 'ערב טוב';
  return 'לילה טוב';
};
