import React, { useState } from 'react';
import { Row, Col, Form, Button, Card, Alert } from 'react-bootstrap';
import { useNavigate, useSearchParams } from 'react-router-dom';
import moment from 'moment';
import { FaSave } from 'react-icons/fa';
import { toast } from 'react-toastify';
import DatePicker from 'react-datepicker';
import { logService } from '../../services/apiService';
import { PageHeader } from '../../components/common/UiKit';
import {
  TimeSelect,
  EmployeesInput,
  NewPhotoPreviews,
  buildTimes,
  preparePhotos,
  photoSaveErrorMessage,
  buildLogPayload,
  PHOTO_ACCEPT,
  PHOTO_HELP_TEXT,
} from '../../components/logs/LogFormFields';

const todayAt = (h) => new Date(new Date().setHours(h, 0, 0, 0));

// ?date=YYYY-MM-DD (למשל מהפס השבועי) – מתחילים מהתאריך הזה
const dateFromQuery = (value) => {
  const m = moment(value, 'YYYY-MM-DD', true);
  return m.isValid() ? m.toDate() : new Date();
};

const CreateDailyLog = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState('');
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    date: dateFromQuery(searchParams.get('date')),
    project: '',
    employees: [''],
    startTime: todayAt(8),
    endTime: todayAt(17),
    workDescription: '',
  });
  const [photos, setPhotos] = useState([]);
  const [processingPhotos, setProcessingPhotos] = useState(false);

  const set = (field) => (value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const addPhotos = async (files) => {
    setProcessingPhotos(true);
    try {
      const { photos: ready, rejected } = await preparePhotos(files, photos.length);
      rejected.forEach((m) => toast.error(m));
      setPhotos((prev) => [...prev, ...ready]);
    } finally {
      setProcessingPhotos(false);
    }
  };

  const times = buildTimes(form.date, form.startTime, form.endTime);

  const validate = () => {
    const next = {};
    if (!form.date) next.date = 'יש להזין תאריך';
    if (!form.project.trim()) next.project = 'יש להזין שם פרויקט';
    if (form.employees.filter((e) => e.trim()).length === 0) next.employees = 'יש להזין לפחות עובד אחד';
    if (!form.workDescription.trim()) next.workDescription = 'יש להזין תיאור עבודה';
    if (times.hours <= 0) next.endTime = 'שעת הסיום חייבת להיות אחרי שעת ההתחלה';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || processingPhotos) return;
    setError('');
    if (!validate()) {
      toast.error('יש לתקן את השדות המסומנים');
      return;
    }

    setSaving(true);
    try {
      const fields = {
        date: new Date(form.date).toISOString(),
        project: form.project.trim(),
        employees: JSON.stringify(form.employees.map((x) => x.trim()).filter(Boolean)),
        startTime: times.start.toISOString(),
        endTime: times.end.toISOString(),
        workDescription: form.workDescription.trim(),
      };
      const createRes = await logService.createLog(buildLogPayload(fields, photos));
      const logId = createRes.data?._id || createRes.data?.id;
      if (!logId) throw new Error('Log ID is missing in createLog response');
    } catch (err) {
      console.error('שגיאה ביצירת דו"ח:', err);
      const errs = err.response?.data?.errors;
      const msg =
        (photos.length > 0 && photoSaveErrorMessage(err)) ||
        err.response?.data?.error ||
        err.response?.data?.message ||
        (Array.isArray(errs) && errs[0]?.msg) ||
        'נכשל ביצירת דו"ח. אנא נסה שוב.';
      setError(msg);
      toast.error(msg);
      setSaving(false);
      return;
    }

    toast.success('דו"ח עבודה יומי נוצר בהצלחה');
    navigate('/');
    setSaving(false);
  };

  return (
    <>
      <PageHeader title='יצירת דו"ח עבודה יומי' subtitle="נא למלא את פרטי העבודה שבוצעה היום" />

      {error && (
        <Alert variant="danger" role="alert">
          {error}
        </Alert>
      )}

      <Card>
        <Card.Body>
          <Form noValidate onSubmit={handleSubmit}>
            <p className="small text-muted">
              שדות המסומנים ב-<span className="required-mark">*</span> הם חובה
            </p>

            <Row>
              <Col md={6}>
                <Form.Group className="mb-3" controlId="create-date">
                  <Form.Label>
                    תאריך<span className="required-mark" aria-hidden="true">*</span>
                  </Form.Label>
                  <DatePicker
                    id="create-date"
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
                <Form.Group className="mb-3" controlId="create-project">
                  <Form.Label>
                    שם פרויקט<span className="required-mark" aria-hidden="true">*</span>
                  </Form.Label>
                  <Form.Control
                    type="text"
                    value={form.project}
                    onChange={(e) => set('project')(e.target.value)}
                    isInvalid={Boolean(errors.project)}
                  />
                  <Form.Control.Feedback type="invalid">{errors.project}</Form.Control.Feedback>
                </Form.Group>
              </Col>
            </Row>

            <EmployeesInput employees={form.employees} onChange={set('employees')} error={errors.employees} />

            <Row>
              <Col md={6}>
                <TimeSelect id="create-start" label="שעת התחלה" value={form.startTime} onChange={set('startTime')} />
              </Col>
              <Col md={6}>
                <TimeSelect
                  id="create-end"
                  label="שעת סיום"
                  value={form.endTime}
                  onChange={set('endTime')}
                  isInvalid={Boolean(errors.endTime)}
                />
              </Col>
            </Row>
            <p className="text-muted small" aria-live="polite">
              סה״כ: {times.hours > 0 ? `${times.hours} שעות` : '—'}
              {times.endNextDay && times.hours > 0 && ' · שים לב: שעת הסיום יוצאת ביום למחרת'}
            </p>
            {errors.endTime && <div className="invalid-feedback d-block mb-3">{errors.endTime}</div>}

            <Form.Group className="mb-3" controlId="create-description">
              <Form.Label>
                תיאור העבודה<span className="required-mark" aria-hidden="true">*</span>
              </Form.Label>
              <Form.Control
                as="textarea"
                rows={4}
                value={form.workDescription}
                onChange={(e) => set('workDescription')(e.target.value)}
                isInvalid={Boolean(errors.workDescription)}
              />
              <Form.Control.Feedback type="invalid">{errors.workDescription}</Form.Control.Feedback>
            </Form.Group>

            <Form.Group controlId="create-photos">
              <Form.Label>צרף תמונות</Form.Label>
              <Form.Control
                type="file"
                accept={PHOTO_ACCEPT}
                multiple
                disabled={saving || processingPhotos}
                onChange={(e) => {
                  addPhotos(Array.from(e.target.files || []));
                  e.target.value = '';
                }}
              />
              <Form.Text aria-live="polite">{processingPhotos ? 'מעבד תמונות...' : PHOTO_HELP_TEXT}</Form.Text>
            </Form.Group>
            <NewPhotoPreviews files={photos} onRemove={(i) => setPhotos((p) => p.filter((_, idx) => idx !== i))} />

            <div className="sticky-actions">
              <Button variant="outline-secondary" onClick={() => navigate('/')} disabled={saving}>
                ביטול
              </Button>
              <Button variant="success" type="submit" disabled={saving || processingPhotos}>
                <FaSave aria-hidden="true" /> {saving ? 'שומר...' : 'שמור דו"ח'}
              </Button>
            </div>
          </Form>
        </Card.Body>
      </Card>
    </>
  );
};

export default CreateDailyLog;
