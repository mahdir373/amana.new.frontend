import React, { useState, useEffect } from 'react';
import { Row, Col, Form, Button, Card, Alert, Badge } from 'react-bootstrap';
import { useNavigate, useParams } from 'react-router-dom';
import { FaTrashAlt, FaUndo, FaExternalLinkAlt, FaSave, FaArrowRight } from 'react-icons/fa';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import moment from 'moment';
import { logService, fileService } from '../../services/apiService';
import { useAuth } from '../../context/AuthContext';
import { PageHeader, LoadingState, StatusBadge } from '../../components/common/UiKit';
import {
  TimeSelect,
  EmployeesInput,
  NewPhotoPreviews,
  buildTimes,
  validateFiles,
  preparePhotos,
  photoSaveErrorMessage,
  buildLogPayload,
  PHOTO_ACCEPT,
  PHOTO_HELP_TEXT,
  DOCUMENT_ACCEPT,
  MAX_FILES_PER_UPLOAD,
} from '../../components/logs/LogFormFields';
import { resolveFileUrl, documentTypeLabel, DOCUMENT_TYPE_LABELS } from '../../utils/files';

// העלאת מסמכים כבויה זמנית: בשרת השדה documents מוגדר כך ש-Mongoose הופך אותו
// למערך מחרוזות (בגלל המפתח "type"), ולכן העלאה נכשלת. להדליק אחרי תיקון ב-backend.
const DOCUMENT_UPLOAD_ENABLED = false;

const chunk = (arr, size) =>
  Array.from({ length: Math.ceil(arr.length / size) }, (_, i) => arr.slice(i * size, i * size + size));

/**
 * עריכת דוח מלאה – ראש צוות (הדוחות שלו) ומנהל (כל דוח).
 * ניתן לערוך: תאריך, פרויקט, עובדים, שעות, תיאור, להוסיף/להסיר תמונות ומסמכים.
 * מחיקת קבצים קיימים מתבצעת רק בלחיצה על "שמירה" – "ביטול" לא משנה דבר.
 */
const EditDailyLog = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const isManager = user?.role === 'Manager';

  const [log, setLog] = useState(null);
  const [form, setForm] = useState(null);
  const [errors, setErrors] = useState({});
  const [loadError, setLoadError] = useState('');
  const [saveError, setSaveError] = useState('');
  const [saving, setSaving] = useState(false);

  const [removedPhotoIds, setRemovedPhotoIds] = useState([]);
  const [removedDocIds, setRemovedDocIds] = useState([]);
  const [newPhotos, setNewPhotos] = useState([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);
  const [newDocs, setNewDocs] = useState([]);
  const [docType, setDocType] = useState('');

  const detailsPath = isManager ? `/log-details/${id}` : `/view-log/${id}`;

  useEffect(() => {
    const fetchLog = async () => {
      try {
        const { data } = await logService.getLogById(id);
        setLog(data);
        setForm({
          date: new Date(data.date),
          project: typeof data.project === 'object' ? data.project?.name || '' : data.project || '',
          employees:
            Array.isArray(data.employees) && data.employees.length ? data.employees : [''],
          startTime: new Date(data.startTime),
          endTime: new Date(data.endTime),
          workDescription: data.workDescription || '',
        });
      } catch (err) {
        console.error(err);
        setLoadError(
          err.response?.status === 403 ? 'אין לך הרשאה לערוך דוח זה.' : 'שגיאה בטעינת הדו״ח'
        );
        toast.error('טעינת הדו״ח נכשלה');
      }
    };
    fetchLog();
  }, [id]);

  if (loadError) {
    return (
      <>
        <Alert variant="danger">{loadError}</Alert>
        <Button variant="outline-secondary" onClick={() => navigate(-1)}>
          <FaArrowRight aria-hidden="true" /> חזרה
        </Button>
      </>
    );
  }

  if (!log || !form) return <LoadingState text="טוען את הדו״ח..." />;

  if (log.status === 'approved') {
    return (
      <>
        <PageHeader title="עריכת דו״ח עבודה" />
        <Alert variant="info">הדוח אושר ולכן נעול לעריכה.</Alert>
        <Button variant="outline-secondary" onClick={() => navigate(detailsPath)}>
          <FaArrowRight aria-hidden="true" /> חזרה לדוח
        </Button>
      </>
    );
  }

  const set = (field) => (value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const times = buildTimes(form.date, form.startTime, form.endTime);

  const existingPhotos = Array.isArray(log.photos) ? log.photos : [];
  const legacyPhotos = existingPhotos.length === 0 ? log.workPhotos || [] : [];
  const existingDocs = Array.isArray(log.documents) ? log.documents : [];

  const toggle = (setter) => (fileId) =>
    setter((prev) => (prev.includes(fileId) ? prev.filter((x) => x !== fileId) : [...prev, fileId]));
  const togglePhoto = toggle(setRemovedPhotoIds);
  const toggleDoc = toggle(setRemovedDocIds);

  const addFiles = (kind, fileList, setter) => {
    const { accepted, rejected } = validateFiles(Array.from(fileList || []), kind);
    rejected.forEach((msg) => toast.warning(msg));
    setter((prev) => [...prev, ...accepted]);
  };

  const addPhotos = async (files) => {
    setProcessingPhotos(true);
    try {
      const { photos, rejected } = await preparePhotos(files, newPhotos.length);
      rejected.forEach((msg) => toast.error(msg));
      setNewPhotos((prev) => [...prev, ...photos]);
    } finally {
      setProcessingPhotos(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.date || isNaN(new Date(form.date))) next.date = 'יש לבחור תאריך';
    if (!form.project.trim()) next.project = 'יש להזין שם פרויקט';
    if (form.employees.filter((e) => e.trim()).length === 0) next.employees = 'יש להזין לפחות עובד אחד';
    if (!form.workDescription.trim()) next.workDescription = 'יש להזין תיאור עבודה';
    if (times.hours <= 0) next.endTime = 'שעת הסיום חייבת להיות אחרי שעת ההתחלה';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const hasChangesToFiles =
    removedPhotoIds.length + removedDocIds.length + newPhotos.length + newDocs.length > 0;

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || processingPhotos) return;
    setSaveError('');
    if (!validate()) {
      toast.error('יש לתקן את השדות המסומנים');
      return;
    }

    setSaving(true);
    const problems = [];

    try {
      // 1. עדכון השדות יחד עם התמונות החדשות – השרת שומר רק אם כל התמונות עלו.
      // לא שולחים status – הסטטוס של הדוח נשמר כמו שהוא.
      const fields = {
        date: new Date(form.date).toISOString(),
        project: form.project.trim(),
        employees: JSON.stringify(form.employees.map((x) => x.trim()).filter(Boolean)),
        startTime: times.start.toISOString(),
        endTime: times.end.toISOString(),
        workDescription: form.workDescription.trim(),
      };
      const { data } = await logService.updateLog(id, buildLogPayload(fields, newPhotos));
      if (newPhotos.length > 0) {
        // התמונות כבר שמורות – מנקים אותן כדי ששמירה חוזרת לא תעלה אותן שוב
        setLog((prev) => ({ ...prev, photos: data.photos }));
        setNewPhotos([]);
      }
    } catch (err) {
      console.error(err);
      const msg =
        (newPhotos.length > 0 && photoSaveErrorMessage(err)) ||
        err.response?.data?.message ||
        err.response?.data?.errors?.[0]?.msg ||
        'עדכון הדו״ח נכשל';
      setSaveError(msg);
      toast.error(msg);
      setSaving(false);
      return;
    }

    // 2. מחיקת קבצים שסומנו
    for (const fileId of removedPhotoIds) {
      try {
        await fileService.deleteFile(id, 'photos', fileId);
      } catch (err) {
        problems.push('מחיקת תמונה נכשלה');
      }
    }
    for (const fileId of removedDocIds) {
      try {
        await fileService.deleteFile(id, 'documents', fileId);
      } catch (err) {
        problems.push('מחיקת מסמך נכשלה');
      }
    }

    // 3. העלאת מסמכים חדשים (השרת מקבל עד 10 בכל בקשה)
    for (const group of chunk(newDocs, MAX_FILES_PER_UPLOAD)) {
      try {
        const fd = new FormData();
        if (docType) fd.append('type', docType); // שדה טקסט לפני הקבצים, כדי שהשרת יקרא אותו
        group.forEach((f) => fd.append('documents', f));
        await fileService.uploadDocument(id, fd);
      } catch (err) {
        problems.push('העלאת מסמכים נכשלה');
      }
    }

    setSaving(false);

    if (problems.length) {
      const msg = `פרטי הדוח נשמרו, אבל: ${[...new Set(problems)].join(', ')}`;
      setSaveError(msg);
      toast.warning(msg);
      return;
    }

    toast.success('הדו״ח עודכן בהצלחה');
    navigate(detailsPath);
  };

  return (
    <>
      <PageHeader
        title="עריכת דו״ח עבודה"
        subtitle={
          <>
            {log.teamLeader?.fullName && <>ראש צוות: {log.teamLeader.fullName} · </>}
            סטטוס: <StatusBadge status={log.status} />
          </>
        }
      />

      {saveError && (
        <Alert variant="danger" role="alert">
          {saveError}
        </Alert>
      )}

      <Form noValidate onSubmit={handleSubmit}>
        <Card className="mb-4">
          <Card.Header>
            <h2>פרטי העבודה</h2>
          </Card.Header>
          <Card.Body>
            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="log-date">
                  <Form.Label>
                    תאריך<span className="required-mark" aria-hidden="true">*</span>
                  </Form.Label>
                  <DatePicker
                    id="log-date"
                    selected={form.date}
                    onChange={(d) => set('date')(d)}
                    className={`form-control ${errors.date ? 'is-invalid' : ''}`}
                    dateFormat="dd/MM/yyyy"
                    autoComplete="off"
                  />
                  {errors.date && <div className="invalid-feedback d-block">{errors.date}</div>}
                </Form.Group>
              </Col>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="log-project">
                  <Form.Label>
                    פרויקט<span className="required-mark" aria-hidden="true">*</span>
                  </Form.Label>
                  <Form.Control
                    value={form.project}
                    onChange={(e) => set('project')(e.target.value)}
                    isInvalid={Boolean(errors.project)}
                  />
                  <Form.Control.Feedback type="invalid">{errors.project}</Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <Row>
              <Col md={6}>
                <TimeSelect
                  id="log-start"
                  label="שעת התחלה"
                  value={form.startTime}
                  onChange={set('startTime')}
                />
              </Col>
              <Col md={6}>
                <TimeSelect
                  id="log-end"
                  label="שעת סיום"
                  value={form.endTime}
                  onChange={set('endTime')}
                  isInvalid={Boolean(errors.endTime)}
                />
              </Col>
            </Row>
            <p className="text-muted small" aria-live="polite">
              סה״כ: {times.hours > 0 ? `${times.hours} שעות` : '—'}
              {times.endNextDay && times.hours > 0 && ' · הסיום ביום למחרת'}
            </p>
            {errors.endTime && <div className="invalid-feedback d-block mb-3">{errors.endTime}</div>}

            <EmployeesInput
              employees={form.employees}
              onChange={set('employees')}
              error={errors.employees}
            />

            <Form.Group className="mb-1" controlId="log-description">
              <Form.Label>
                תיאור העבודה<span className="required-mark" aria-hidden="true">*</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={5}
                value={form.workDescription}
                onChange={(e) => set('workDescription')(e.target.value)}
                isInvalid={Boolean(errors.workDescription)}
              />
              <Form.Control.Feedback type="invalid">{errors.workDescription}</Form.Control.Feedback>
            </Form.Group>
          </Card.Body>
        </Card>

        {/* ---------- תמונות ---------- */}
        <Card className="mb-4">
          <Card.Header>
            <h2>תמונות</h2>
          </Card.Header>
          <Card.Body>
            {existingPhotos.length > 0 && (
              <div className="photo-grid mb-3">
                {existingPhotos.map((p, i) => {
                  const removed = removedPhotoIds.includes(p._id);
                  const name = p.originalName || `תמונה ${i + 1}`;
                  return (
                    <div
                      key={p._id || i}
                      className="photo-tile"
                      style={removed ? { opacity: 0.35 } : undefined}
                    >
                      <img src={resolveFileUrl(p.path)} alt={name} loading="lazy" />
                      {p._id && (
                        <Button
                          size="sm"
                          variant={removed ? 'secondary' : 'light'}
                          className="tile-remove icon-btn"
                          aria-label={removed ? `ביטול מחיקת ${name}` : `מחיקת ${name}`}
                          aria-pressed={removed}
                          title={removed ? 'ביטול מחיקה' : 'מחיקה'}
                          onClick={() => togglePhoto(p._id)}
                        >
                          {removed ? <FaUndo aria-hidden="true" /> : <FaTrashAlt aria-hidden="true" />}
                        </Button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}

            {legacyPhotos.length > 0 && (
              <>
                <div className="photo-grid mb-2">
                  {legacyPhotos.map((path, i) => (
                    <div className="photo-tile" key={i}>
                      <img src={resolveFileUrl(path)} alt={`תמונה ${i + 1}`} loading="lazy" />
                    </div>
                  ))}
                </div>
                <p className="small text-muted">תמונות ממערכת ישנה – לא ניתן למחוק אותן מכאן.</p>
              </>
            )}

            {existingPhotos.length === 0 && legacyPhotos.length === 0 && (
              <p className="text-muted">אין תמונות בדוח.</p>
            )}

            {removedPhotoIds.length > 0 && (
              <p className="small text-danger" aria-live="polite">
                {removedPhotoIds.length} תמונות יימחקו בשמירה
              </p>
            )}

            <Form.Group controlId="new-photos">
              <Form.Label>הוספת תמונות</Form.Label>
              <Form.Control
                type="file"
                multiple
                accept={PHOTO_ACCEPT}
                disabled={saving || processingPhotos}
                onChange={(e) => {
                  addPhotos(Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
              <Form.Text aria-live="polite">{processingPhotos ? 'מעבד תמונות...' : PHOTO_HELP_TEXT}</Form.Text>
            </Form.Group>
            <NewPhotoPreviews
              files={newPhotos}
              onRemove={(i) => setNewPhotos((prev) => prev.filter((_, idx) => idx !== i))}
            />
          </Card.Body>
        </Card>

        {/* ---------- מסמכים ---------- */}
        <Card className="mb-4">
          <Card.Header>
            <h2>מסמכים</h2>
          </Card.Header>
          <Card.Body>
            {existingDocs.length > 0 || log.deliveryCertificate ? (
              <ul className="doc-list mb-3">
                {existingDocs.map((d, i) => {
                  const removed = removedDocIds.includes(d._id);
                  const name = d.originalName || `מסמך ${i + 1}`;
                  return (
                    <li key={d._id || i}>
                      <div style={removed ? { textDecoration: 'line-through', opacity: 0.5 } : undefined}>
                        <a href={resolveFileUrl(d.path)} target="_blank" rel="noopener noreferrer">
                          {name}
                          <FaExternalLinkAlt className="ms-1" size={11} aria-hidden="true" />
                          <span className="visually-hidden"> (נפתח בחלון חדש)</span>
                        </a>
                        <div className="small text-muted">{documentTypeLabel(d.type)}</div>
                      </div>
                      {d._id && (
                        <Button
                          size="sm"
                          variant={removed ? 'outline-secondary' : 'outline-danger'}
                          aria-pressed={removed}
                          onClick={() => toggleDoc(d._id)}
                        >
                          {removed ? (
                            <>
                              <FaUndo aria-hidden="true" /> ביטול
                            </>
                          ) : (
                            <>
                              <FaTrashAlt aria-hidden="true" /> מחיקה
                            </>
                          )}
                          <span className="visually-hidden"> {name}</span>
                        </Button>
                      )}
                    </li>
                  );
                })}
                {log.deliveryCertificate && (
                  <li>
                    <div>
                      <a href={resolveFileUrl(log.deliveryCertificate)} target="_blank" rel="noopener noreferrer">
                        תעודת משלוח (ישנה)
                      </a>
                      <div className="small text-muted">ממערכת ישנה – לא ניתן למחוק מכאן</div>
                    </div>
                  </li>
                )}
              </ul>
            ) : (
              <p className="text-muted">אין מסמכים בדוח.</p>
            )}

            {DOCUMENT_UPLOAD_ENABLED && (
            <Row className="g-3 align-items-end">
              <Col md={8}>
                <Form.Group controlId="new-docs">
                  <Form.Label>הוספת מסמכים</Form.Label>
                  <Form.Control
                    type="file"
                    multiple
                    accept={DOCUMENT_ACCEPT}
                    onChange={(e) => {
                      addFiles('document', e.target.files, setNewDocs);
                      e.target.value = '';
                    }}
                  />
                  <Form.Text>PDF, Word, Excel או תמונה, עד 10MB לקובץ.</Form.Text>
                </Form.Group>
              </Col>
              <Col md={4}>
                <Form.Group controlId="doc-type">
                  <Form.Label>סוג המסמך</Form.Label>
                  <Form.Select value={docType} onChange={(e) => setDocType(e.target.value)}>
                    <option value="">זיהוי אוטומטי</option>
                    {Object.entries(DOCUMENT_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </Form.Select>
                </Form.Group>
              </Col>
            </Row>
            )}

            {newDocs.length > 0 && (
              <ul className="doc-list mt-3">
                {newDocs.map((f, i) => (
                  <li key={`${f.name}-${i}`}>
                    <span>
                      {f.name} <Badge bg="light" text="dark">חדש</Badge>
                    </span>
                    <Button
                      size="sm"
                      variant="outline-secondary"
                      onClick={() => setNewDocs((prev) => prev.filter((_, idx) => idx !== i))}
                    >
                      הסרה<span className="visually-hidden"> {f.name}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card.Body>
        </Card>

        <div className="sticky-actions">
          <Button variant="outline-secondary" onClick={() => navigate(detailsPath)} disabled={saving}>
            ביטול
          </Button>
          <Button type="submit" variant="success" disabled={saving || processingPhotos}>
            <FaSave aria-hidden="true" />
            {saving ? 'שומר...' : hasChangesToFiles ? 'שמירת כל השינויים' : 'שמירה'}
          </Button>
        </div>
      </Form>

      <p className="small text-muted mt-3">
        עודכן לאחרונה: {log.updatedAt ? moment(log.updatedAt).format('DD/MM/YYYY HH:mm') : '—'}
      </p>
    </>
  );
};

export default EditDailyLog;
