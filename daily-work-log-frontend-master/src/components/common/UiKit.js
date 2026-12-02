import React from 'react';
import { Badge, Button, Spinner } from 'react-bootstrap';
import { FaInbox } from 'react-icons/fa';
import { CountUp } from './Interactive';

/* ---------- תג סטטוס ---------- */
const STATUS = {
  draft: { label: 'טיוטה', bg: 'secondary' },
  submitted: { label: 'ממתין לאישור', bg: 'warning', text: 'dark' },
  approved: { label: 'מאושר', bg: 'success' },
};

export const StatusBadge = ({ status }) => {
  const s = STATUS[status] || { label: 'לא ידוע', bg: 'secondary' };
  return (
    <Badge bg={s.bg} text={s.text} className="status-badge">
      {s.label}
    </Badge>
  );
};

export const STATUS_OPTIONS = Object.entries(STATUS).map(([value, s]) => ({
  value,
  label: s.label,
}));

/* ---------- כותרת עמוד ---------- */
export const PageHeader = ({ title, subtitle, actions }) => (
  <div className="page-header">
    <div>
      <h1 className="page-title">{title}</h1>
      {subtitle && <p className="page-subtitle">{subtitle}</p>}
    </div>
    {actions && <div className="page-actions">{actions}</div>}
  </div>
);

/* ---------- טעינה ---------- */
export const LoadingState = ({ text = 'טוען...' }) => (
  <div className="state-box" role="status" aria-live="polite">
    <Spinner animation="border" variant="primary" aria-hidden="true" />
    <p className="mt-3 mb-0">{text}</p>
  </div>
);

/* ---------- אין תוצאות ---------- */
export const EmptyState = ({ title, text, action }) => (
  <div className="state-box">
    <FaInbox size={40} className="text-muted" aria-hidden="true" />
    <p className="fw-semibold mt-3 mb-1">{title}</p>
    {text && <p className="text-muted mb-3">{text}</p>}
    {action}
  </div>
);

/* ---------- כפתור אייקון נגיש (עם שם לקורא מסך ו-tooltip) ---------- */
export const IconButton = ({ label, icon, ...props }) => (
  <Button size="sm" aria-label={label} title={label} className="icon-btn" {...props}>
    {icon}
  </Button>
);

/* ---------- כרטיס נתון ---------- */
export const StatCard = ({ label, value, icon, tone = 'primary', hint, decimals = 0, loading }) => (
  <div className={`stat-card stat-${tone}`}>
    <div className="stat-icon" aria-hidden="true">
      {icon}
    </div>
    <div>
      <div className="stat-value">
        {loading ? <span className="skeleton skeleton-text" aria-hidden="true" /> : typeof value === 'number' ? <CountUp value={value} decimals={decimals} /> : value}
      </div>
      <div className="stat-label">{label}</div>
      {hint && !loading && <div className="stat-hint">{hint}</div>}
    </div>
  </div>
);

/* ---------- שלד טעינה לטבלה ---------- */
export const SkeletonTable = ({ rows = 5, cols = 5, label = 'טוען...' }) => (
  <div role="status" aria-live="polite">
    <span className="visually-hidden">{label}</span>
    {Array.from({ length: rows }, (_, r) => (
      <div className="skeleton-row" key={r} aria-hidden="true">
        {Array.from({ length: cols }, (_, c) => (
          <span key={c} className="skeleton" style={{ width: `${55 + ((r * 7 + c * 13) % 40)}%` }} />
        ))}
      </div>
    ))}
  </div>
);
