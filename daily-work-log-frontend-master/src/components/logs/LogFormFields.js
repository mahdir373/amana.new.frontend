import React, { useEffect, useMemo } from 'react';
import { Form, Button, InputGroup } from 'react-bootstrap';
import { FaPlus, FaTimes } from 'react-icons/fa';
import { compressImage } from '../../utils/compressImage';

const pad2 = (n) => String(n).padStart(2, '0');
export const toHHMM = (d) => (d instanceof Date ? `${pad2(d.getHours())}:${pad2(d.getMinutes())}` : '');

/* ---------- בחירת שעה ברבעי שעה ---------- */
export const TimeSelect = ({ id, label, value, onChange, isInvalid }) => {
  const current = toHHMM(value) || '00:00';

  const options = useMemo(() => {
    const list = [];
    for (let h = 0; h < 24; h++) {
      [0, 15, 30, 45].forEach((m) => list.push(`${pad2(h)}:${pad2(m)}`));
    }
    // שעה קיימת שאינה ברבע שעה (למשל 08:10) – מציגים אותה כמו שהיא ולא "מעגלים" בשקט
    if (!list.includes(current)) {
      list.push(current);
      list.sort();
    }
    return list;
  }, [current]);

  return (
    <Form.Group className="mb-3" controlId={id}>
      <Form.Label>
        {label}
        <span className="required-mark" aria-hidden="true">*</span>
      </Form.Label>
      <Form.Select
        value={current}
        isInvalid={isInvalid}
        onChange={(e) => {
          const [hh, mm] = e.target.value.split(':').map(Number);
          const next = value instanceof Date ? new Date(value) : new Date();
          next.setHours(hh, mm, 0, 0);
          onChange(next);
        }}
      >
        {options.map((opt) => (
          <option key={opt} value={opt}>
            {opt}
          </option>
        ))}
      </Form.Select>
    </Form.Group>
  );
};

/* ---------- רשימת עובדים ---------- */
export const EmployeesInput = ({ employees, onChange, error }) => {
  const update = (index, val) => {
    const next = [...employees];
    next[index] = val;
    onChange(next);
  };

  return (
    <fieldset className="mb-3">
      <legend className="form-label fs-6 mb-2">
        עובדים נוכחים
        <span className="required-mark" aria-hidden="true">*</span>
        <span className="text-muted fw-normal small ms-2">({employees.filter((e) => e.trim()).length})</span>
      </legend>

      {employees.map((employee, index) => (
        <InputGroup className="mb-2" key={index}>
          <Form.Control
            type="text"
            value={employee}
            placeholder="שם העובד"
            aria-label={`שם עובד ${index + 1}`}
            isInvalid={Boolean(error) && index === 0}
            onChange={(e) => update(index, e.target.value)}
            onKeyDown={(e) => {
              // Enter בשדה האחרון מוסיף עובד חדש במקום לשלוח את הטופס
              if (e.key === 'Enter') {
                e.preventDefault();
                if (index === employees.length - 1 && employee.trim()) {
                  onChange([...employees, '']);
                }
              }
            }}
          />
          <Button
            variant="outline-danger"
            aria-label={`הסרת עובד ${index + 1}`}
            title="הסרה"
            disabled={employees.length === 1}
            onClick={() => onChange(employees.filter((_, i) => i !== index))}
          >
            <FaTimes aria-hidden="true" />
          </Button>
        </InputGroup>
      ))}

      {error && <div className="invalid-feedback d-block">{error}</div>}

      <Button variant="outline-primary" size="sm" onClick={() => onChange([...employees, ''])}>
        <FaPlus aria-hidden="true" /> הוסף עובד
      </Button>
    </fieldset>
  );
};

/* ---------- תצוגה מקדימה לתמונות חדשות ---------- */
export const NewPhotoPreviews = ({ files, onRemove }) => {
  const urls = useMemo(() => files.map((f) => URL.createObjectURL(f)), [files]);

  useEffect(() => () => urls.forEach((u) => URL.revokeObjectURL(u)), [urls]);

  if (files.length === 0) return null;

  return (
    <div className="photo-grid mt-2">
      {files.map((file, i) => (
        <div className="photo-tile is-new" key={`${file.name}-${i}`}>
          <img src={urls[i]} alt={`תמונה חדשה: ${file.name}`} />
          <Button
            size="sm"
            variant="light"
            className="tile-remove icon-btn"
            aria-label={`הסרת ${file.name}`}
            title="הסרה"
            onClick={() => onRemove(i)}
          >
            <FaTimes aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  );
};

/* ---------- בניית זמני התחלה/סיום ---------- */
// שעת סיום שקטנה/שווה לשעת ההתחלה נחשבת ליום למחרת (משמרת לילה)
export const buildTimes = (date, startTime, endTime) => {
  const base = new Date(date);
  const start = new Date(base);
  start.setHours(startTime.getHours(), startTime.getMinutes(), 0, 0);
  const end = new Date(base);
  end.setHours(endTime.getHours(), endTime.getMinutes(), 0, 0);
  const endNextDay = end <= start;
  if (endNextDay) end.setDate(end.getDate() + 1);
  const hours = Math.round(((end - start) / 36e5) * 100) / 100;
  return { start, end, endNextDay, hours };
};

/* ---------- בדיקת קבצים (לפי המגבלות של השרת) ---------- */
const MB = 1024 * 1024;
const DOC_TYPES = [
  'application/pdf',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/vnd.ms-excel',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'image/jpeg',
  'image/png',
  'image/gif',
];

const PHOTO_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif'];
// יש דפדפנים שלא מזהים את סוג הקובץ (בעיקר HEIC) – ואז בודקים לפי הסיומת
const isSupportedPhoto = (f) =>
  f.type ? PHOTO_TYPES.includes(f.type) : /\.(jpe?g|png|webp|hei[cf])$/i.test(f.name);

export const PHOTO_ACCEPT = 'image/*,.heic,.heif';
export const PHOTO_HELP_TEXT = 'JPEG, PNG, WebP או HEIC, עד 25MB לתמונה. התמונות מוקטנות אוטומטית לפני ההעלאה.';

export const DOCUMENT_ACCEPT = '.pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png,.gif';

export const validateFiles = (files, kind) => {
  const max = kind === 'photo' ? 25 * MB : 10 * MB;
  const accepted = [];
  const rejected = [];
  files.forEach((f) => {
    const typeOk = kind === 'photo' ? isSupportedPhoto(f) : DOC_TYPES.includes(f.type);
    if (!typeOk) rejected.push(`${f.name} – סוג קובץ לא נתמך`);
    else if (f.size > max) rejected.push(`${f.name} – גדול מ-${max / MB}MB`);
    else accepted.push(f);
  });
  return { accepted, rejected };
};

export const MAX_FILES_PER_UPLOAD = 10;

/* ---------- הכנת תמונות להעלאה ---------- */
// כל התמונות נשלחות בבקשה אחת עם הדוח, לכן יש מגבלת כמות (זהה למגבלה בשרת)
export const MAX_PHOTOS_PER_SAVE = 20;

// בודק ומכווץ תמונות אחת-אחת (כדי לא להעמיס על הזיכרון בטלפון).
// תמונה שנכשלה לא מתווספת, ובשום מקרה לא מוחזר הקובץ המקורי.
export const preparePhotos = async (files, existingCount) => {
  const { accepted, rejected } = validateFiles(files, 'photo');
  const room = Math.max(0, MAX_PHOTOS_PER_SAVE - existingCount);
  if (accepted.length > room) {
    rejected.push(`אפשר לצרף עד ${MAX_PHOTOS_PER_SAVE} תמונות בכל שמירה. ${accepted.length - room} תמונות לא נוספו.`);
  }
  const photos = [];
  for (const file of accepted.slice(0, room)) {
    try {
      photos.push(await compressImage(file));
    } catch (err) {
      console.error('שגיאה בכיווץ תמונה:', err);
      rejected.push(`${file.name} – עיבוד התמונה נכשל והיא לא נוספה. אפשר לנסות שוב או לבחור תמונה אחרת.`);
    }
  }
  return { photos, rejected };
};

// הודעת שגיאה בעברית כששמירת דוח עם תמונות נכשלת
export const photoSaveErrorMessage = (err) => {
  const status = err.response?.status;
  if (status === 502) return 'העלאת התמונות נכשלה. הדו"ח לא נשמר, והפרטים נשארו בטופס. אפשר לנסות שוב.';
  // אין תשובה או שגיאת שרת כללית – לא בטוח שהדוח לא נשמר
  if (!err.response || status >= 500) {
    return 'לא התקבל אישור שמירה מהשרת. הפרטים והתמונות נשארו בטופס. לפני ניסיון נוסף כדאי לבדוק ברשימת הדוחות אם הדו"ח כבר נשמר.';
  }
  if (status === 413) return 'התמונות גדולות מדי לשרת. הדו"ח לא נשמר. יש להסיר חלק מהתמונות ולנסות שוב.';
  if (status === 415) return 'סוג קובץ לא נתמך. הדו"ח לא נשמר.';
  return null;
};

// בלי תמונות – אותו JSON כמו תמיד. עם תמונות – הכל בבקשה אחת, כדי שהדוח יישמר רק אם כולן עלו.
export const buildLogPayload = (fields, photos) => {
  if (photos.length === 0) return fields;
  const fd = new FormData();
  Object.entries(fields).forEach(([key, value]) => fd.append(key, value));
  photos.forEach((p) => fd.append('photos', p));
  return fd;
};
