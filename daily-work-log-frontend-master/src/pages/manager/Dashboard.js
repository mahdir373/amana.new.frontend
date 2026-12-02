import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Row, Col, Card, Button, Table, Form, Alert, InputGroup } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import {
  FaEye,
  FaCheck,
  FaEdit,
  FaClipboardList,
  FaClock,
  FaHourglassHalf,
  FaChartLine,
  FaSearch,
  FaArrowLeft,
  FaTimes,
  FaCheckCircle,
  FaRegCircle,
} from 'react-icons/fa';
import { toast } from 'react-toastify';
import moment from 'moment';
import { logService } from '../../services/apiService';
import { useAuth } from '../../context/AuthContext';
import {
  PageHeader,
  EmptyState,
  StatusBadge,
  IconButton,
  StatCard,
  SkeletonTable,
} from '../../components/common/UiKit';
import { greeting } from '../../components/common/Interactive';
import { HoursByDayChart, HoursByProjectChart, StatusSplit } from '../../components/charts/Charts';
import {
  buildServerQuery,
  applyLogFilters,
  sortLogs,
  isDateRangeInvalid,
  sumHours,
  getProjectName,
} from '../../utils/logSearch';
import { openAllLogsWith } from '../../utils/drillDown';

const MANAGER_DASHBOARD_FILTERS_KEY = 'manager_dashboard_filters';
const RECENT_ROWS = 8;

const getDefaultFilters = () => ({
  startDate: moment().subtract(13, 'days').format('YYYY-MM-DD'),
  endDate: moment().format('YYYY-MM-DD'),
  project: '',
});

const getSavedFilters = () => {
  try {
    const saved = localStorage.getItem(MANAGER_DASHBOARD_FILTERS_KEY);
    return saved ? { ...getDefaultFilters(), ...JSON.parse(saved) } : getDefaultFilters();
  } catch {
    return getDefaultFilters();
  }
};

const QUICK_RANGES = [
  { label: '7 ימים', days: 7 },
  { label: '14 יום', days: 14 },
  { label: '30 יום', days: 30 },
];

/* ---------- מי דיווח היום ---------- */
const TodayPanel = ({ onSelectLeader }) => {
  const [leaders, setLeaders] = useState(null);
  const [todayLogs, setTodayLogs] = useState([]);

  useEffect(() => {
    const today = moment().format('YYYY-MM-DD');
    Promise.all([
      logService.getTeamLeaders(),
      logService.getAllLogs(buildServerQuery({ startDate: today, endDate: today })),
    ])
      .then(([l, logs]) => {
        setLeaders(Array.isArray(l.data) ? l.data : []);
        setTodayLogs(applyLogFilters(Array.isArray(logs.data) ? logs.data : [], { startDate: today, endDate: today }));
      })
      .catch(() => setLeaders([]));
  }, []);

  const reportedIds = new Set(todayLogs.map((l) => l.teamLeader?._id || l.teamLeader));
  const list = (leaders || [])
    .map((l) => ({ ...l, done: reportedIds.has(l._id) }))
    .sort((a, b) => Number(a.done) - Number(b.done) || a.fullName.localeCompare(b.fullName, 'he'));
  const doneCount = list.filter((l) => l.done).length;
  const pct = list.length ? Math.round((doneCount / list.length) * 100) : 0;

  return (
    <Card className="h-100">
      <Card.Header>
        <h2>דיווחים היום</h2>
      </Card.Header>
      <Card.Body>
        {leaders === null ? (
          <SkeletonTable rows={4} cols={1} />
        ) : list.length === 0 ? (
          <p className="text-muted mb-0">אין ראשי צוות במערכת.</p>
        ) : (
          <>
            <div className="today-progress" aria-hidden="true">
              <div className="ring" style={{ '--pct': pct }}>
                <span>{pct}%</span>
              </div>
              <div>
                <div className="fw-semibold">
                  {doneCount} מתוך {list.length} דיווחו
                </div>
                <div className="small text-muted">{moment().format('dddd, D בMMMM')}</div>
              </div>
            </div>
            <p className="visually-hidden">
              {doneCount} מתוך {list.length} ראשי צוות דיווחו היום
            </p>
            <ul className="leader-list">
              {list.map((l) => (
                <li key={l._id}>
                  <button type="button" onClick={() => onSelectLeader(l._id)} className={l.done ? 'is-done' : ''}>
                    {l.done ? (
                      <FaCheckCircle className="text-success" aria-hidden="true" />
                    ) : (
                      <FaRegCircle className="text-muted" aria-hidden="true" />
                    )}
                    <span className="flex-grow-1">{l.fullName}</span>
                    <span className="small text-muted">{l.done ? 'דיווח' : 'טרם דיווח'}</span>
                  </button>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card.Body>
    </Card>
  );
};

const ManagerDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [filters, setFilters] = useState(getSavedFilters);
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  const rangeInvalid = isDateRangeInvalid(filters);

  useEffect(() => {
    localStorage.setItem(MANAGER_DASHBOARD_FILTERS_KEY, JSON.stringify(filters));
  }, [filters]);

  const { startDate, endDate } = filters;
  useEffect(() => {
    if (rangeInvalid) return undefined;
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const response = await logService.getAllLogs(buildServerQuery({ startDate, endDate }));
        if (current !== requestId.current) return;
        setLogs(Array.isArray(response.data) ? response.data : []);
        setError('');
      } catch (err) {
        if (current !== requestId.current) return;
        console.error('שגיאה בטעינת הדוחות:', err);
        setError('נכשל בטעינת הדוחות היומיים. נסה שוב.');
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [startDate, endDate, rangeInvalid, reloadKey]);

  const visibleLogs = useMemo(() => sortLogs(applyLogFilters(logs, filters), 'date_desc'), [logs, filters]);

  const stats = useMemo(() => {
    const hours = sumHours(visibleLogs);
    return {
      count: visibleLogs.length,
      hours,
      avg: visibleLogs.length ? Math.round((hours / visibleLogs.length) * 10) / 10 : 0,
      pending: visibleLogs.filter((l) => l.status === 'submitted').length,
    };
  }, [visibleLogs]);

  const setField = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));
  const handleChange = (e) => setField(e.target.name, e.target.value);
  const setDays = (days) =>
    setFilters((prev) => ({
      ...prev,
      startDate: moment().subtract(days - 1, 'days').format('YYYY-MM-DD'),
      endDate: moment().format('YYYY-MM-DD'),
    }));
  const activeDays = moment(filters.endDate).diff(moment(filters.startDate), 'days') + 1;
  const endsToday = filters.endDate === moment().format('YYYY-MM-DD');

  const handleApproveLog = async (id) => {
    if (!window.confirm('לאשר את הדוח? לאחר אישור לא ניתן יהיה לערוך אותו.')) return;
    try {
      await logService.approveLog(id);
      toast.success('הדו"ח אושר בהצלחה');
      setReloadKey((k) => k + 1);
    } catch (err) {
      console.error('שגיאה באישור הדו"ח:', err);
      toast.error(err.response?.data?.message || 'נכשל באישור הדו"ח');
    }
  };

  const drill = (partial) =>
    openAllLogsWith(navigate, { startDate: filters.startDate, endDate: filters.endDate, ...partial });

  return (
    <div className="fade-in">
      <PageHeader
        title={`${greeting()}, ${user?.fullName || ''}`}
        subtitle={`${moment().format('dddd, D בMMMM YYYY')} · תמונת מצב של הדוחות`}
        actions={
          <Button as={Link} to="/all-logs" variant="outline-primary">
            לכל הדוחות <FaArrowLeft aria-hidden="true" />
          </Button>
        }
      />

      {/* ---------- סינון ---------- */}
      <Card className="mb-4">
        <Card.Body>
          <Form onSubmit={(e) => e.preventDefault()} role="search" aria-label="סינון לוח הניהול">
            <Row className="g-3 align-items-end">
              <Col sm={6} lg={3}>
                <Form.Group controlId="dash-start">
                  <Form.Label>מתאריך</Form.Label>
                  <Form.Control type="date" name="startDate" value={filters.startDate} onChange={handleChange} isInvalid={rangeInvalid} />
                </Form.Group>
              </Col>
              <Col sm={6} lg={3}>
                <Form.Group controlId="dash-end">
                  <Form.Label>עד תאריך</Form.Label>
                  <Form.Control type="date" name="endDate" value={filters.endDate} onChange={handleChange} isInvalid={rangeInvalid} />
                </Form.Group>
              </Col>
              <Col lg={3}>
                <Form.Group controlId="dash-project">
                  <Form.Label>פרויקט</Form.Label>
                  <InputGroup>
                    <InputGroup.Text aria-hidden="true">
                      <FaSearch />
                    </InputGroup.Text>
                    <Form.Control type="search" name="project" value={filters.project} onChange={handleChange} placeholder="חלק משם הפרויקט..." />
                    {filters.project && (
                      <Button variant="outline-secondary" aria-label="ניקוי סינון פרויקט" onClick={() => setField('project', '')}>
                        <FaTimes aria-hidden="true" />
                      </Button>
                    )}
                  </InputGroup>
                </Form.Group>
              </Col>
              <Col lg={3}>
                <div className="segmented" role="group" aria-label="טווח מהיר">
                  {QUICK_RANGES.map((r) => (
                    <button
                      type="button"
                      key={r.days}
                      className={endsToday && activeDays === r.days ? 'is-active' : ''}
                      aria-pressed={endsToday && activeDays === r.days}
                      onClick={() => setDays(r.days)}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
              </Col>
            </Row>
            {rangeInvalid && (
              <div className="invalid-feedback d-block mt-2" role="alert">
                תאריך ההתחלה מאוחר מתאריך הסיום
              </div>
            )}
          </Form>
        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center">
          {error}
          <Button size="sm" variant="outline-danger" onClick={() => setReloadKey((k) => k + 1)}>
            נסה שוב
          </Button>
        </Alert>
      )}

      {/* ---------- נתונים ---------- */}
      <Row className="g-3 mb-4">
        <Col xs={6} lg={3}>
          <StatCard label="דוחות" value={stats.count} loading={loading} icon={<FaClipboardList />} />
        </Col>
        <Col xs={6} lg={3}>
          <StatCard label="שעות עבודה" value={stats.hours} decimals={1} loading={loading} icon={<FaClock />} tone="info" />
        </Col>
        <Col xs={6} lg={3}>
          <StatCard label="ממוצע שעות לדוח" value={stats.avg} decimals={1} loading={loading} icon={<FaChartLine />} tone="success" />
        </Col>
        <Col xs={6} lg={3}>
          <button
            type="button"
            className="stat-button"
            onClick={() => drill({ status: 'submitted' })}
            disabled={stats.pending === 0}
            aria-label={`${stats.pending} דוחות ממתינים לאישור. לחץ לצפייה`}
          >
            <StatCard
              label="ממתינים לאישור"
              value={stats.pending}
              loading={loading}
              icon={<FaHourglassHalf />}
              tone="warning"
              hint={stats.pending > 0 ? 'לחץ לצפייה ←' : 'הכל מטופל'}
            />
          </button>
        </Col>
      </Row>

      {/* ---------- גרפים ---------- */}
      <Row className="g-3 mb-4">
        <Col lg={8}>
          <Card className="h-100">
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h2>שעות עבודה לפי יום</h2>
              <span className="small text-muted d-none d-md-inline">לחיצה על עמודה פותחת את הדוחות של אותו יום</span>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <div className="skeleton" style={{ height: 220 }} aria-hidden="true" />
              ) : (
                <HoursByDayChart
                  logs={visibleLogs}
                  startDate={filters.startDate}
                  endDate={filters.endDate}
                  onSelectDay={(day) => drill({ startDate: day, endDate: day, project: filters.project })}
                />
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col lg={4}>
          <TodayPanel onSelectLeader={(id) => drill({ teamLeader: id })} />
        </Col>
      </Row>

      <Row className="g-3 mb-4">
        <Col lg={7}>
          <Card className="h-100">
            <Card.Header className="d-flex justify-content-between align-items-center">
              <h2>שעות לפי פרויקט</h2>
              <span className="small text-muted d-none d-md-inline">לחיצה מסננת את הלוח</span>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <SkeletonTable rows={4} cols={1} />
              ) : (
                <HoursByProjectChart logs={visibleLogs} onSelectProject={(name) => setField('project', name)} />
              )}
            </Card.Body>
          </Card>
        </Col>
        <Col lg={5}>
          <Card className="h-100">
            <Card.Header>
              <h2>מצב הדוחות</h2>
            </Card.Header>
            <Card.Body>
              {loading ? (
                <SkeletonTable rows={3} cols={1} />
              ) : visibleLogs.length === 0 ? (
                <p className="text-muted mb-0">אין דוחות בתקופה.</p>
              ) : (
                <StatusSplit logs={visibleLogs} onSelectStatus={(status) => drill({ status, project: filters.project })} />
              )}
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* ---------- דוחות אחרונים ---------- */}
      <Card>
        <Card.Header className="d-flex justify-content-between align-items-center">
          <h2>דוחות אחרונים</h2>
          {visibleLogs.length > RECENT_ROWS && (
            <Button size="sm" variant="link" onClick={() => drill({ project: filters.project })}>
              הצג את כל {visibleLogs.length} הדוחות
            </Button>
          )}
        </Card.Header>
        <Card.Body>
          {loading ? (
            <SkeletonTable rows={5} cols={5} label="טוען דוחות..." />
          ) : visibleLogs.length === 0 ? (
            <EmptyState title="לא נמצאו דוחות התואמים את הסינון" text="נסה להרחיב את טווח התאריכים" />
          ) : (
            <Table responsive hover className="table-rows-animated table-stack">
              <caption className="visually-hidden">דוחות עבודה אחרונים</caption>
              <thead>
                <tr>
                  <th scope="col">תאריך</th>
                  <th scope="col">ראש צוות</th>
                  <th scope="col">פרויקט</th>
                  <th scope="col">שעות</th>
                  <th scope="col">סטטוס</th>
                  <th scope="col">
                    <span className="visually-hidden">פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.slice(0, RECENT_ROWS).map((log) => (
                  <tr key={log._id}>
                    <td className="text-nowrap">
                      {moment(log.date).format('DD/MM/YYYY')}
                      <div className="small text-muted">{moment(log.date).fromNow()}</div>
                    </td>
                    <td>{log.teamLeader?.fullName || '—'}</td>
                    <td>{getProjectName(log) || '—'}</td>
                    <td className="text-nowrap">
                      {moment(log.startTime).format('HH:mm')}–{moment(log.endTime).format('HH:mm')}
                    </td>
                    <td>
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="actions-cell">
                      <IconButton as={Link} to={`/log-details/${log._id}`} variant="outline-primary" label="צפייה בדוח" icon={<FaEye aria-hidden="true" />} />
                      {log.status !== 'approved' && (
                        <IconButton as={Link} to={`/edit-log/${log._id}`} variant="outline-secondary" label="עריכת הדוח" icon={<FaEdit aria-hidden="true" />} />
                      )}
                      {log.status === 'submitted' && (
                        <IconButton variant="outline-success" label="אישור הדוח" icon={<FaCheck aria-hidden="true" />} onClick={() => handleApproveLog(log._id)} />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </div>
  );
};

export default ManagerDashboard;
