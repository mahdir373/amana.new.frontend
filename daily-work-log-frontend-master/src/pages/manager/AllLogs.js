import React, { useState, useEffect, useMemo, useRef } from 'react';
import { Row, Col, Card, Button, Table, Form, InputGroup, Alert } from 'react-bootstrap';
import { Link } from 'react-router-dom';
import { FaEye, FaSearch, FaCheck, FaFilter, FaEdit, FaTimes, FaRedo } from 'react-icons/fa';
import { toast } from 'react-toastify';
import moment from 'moment';
import { logService } from '../../services/apiService';
import { Highlight } from '../../components/common/Interactive';
import {
  PageHeader,
  SkeletonTable,
  EmptyState,
  StatusBadge,
  IconButton,
  STATUS_OPTIONS,
} from '../../components/common/UiKit';
import {
  buildServerQuery,
  applyLogFilters,
  sortLogs,
  isDateRangeInvalid,
  sumHours,
  getProjectName,
  getEmployees,
} from '../../utils/logSearch';

const LOG_FILTERS_STORAGE_KEY = 'manager_all_logs_filters';
const LOG_FILTERS_VISIBLE_KEY = 'manager_all_logs_filters_visible';

const getDefaultFilters = () => ({
  startDate: moment().subtract(30, 'days').format('YYYY-MM-DD'),
  endDate: moment().format('YYYY-MM-DD'),
  project: '',
  employee: '',
  teamLeader: '',
  status: '',
  searchTerm: '',
  sortBy: 'date_desc',
});

const readJson = (key, fallback) => {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
};

const QUICK_RANGES = [
  { label: 'היום', start: () => moment(), end: () => moment() },
  { label: '7 ימים', start: () => moment().subtract(6, 'days'), end: () => moment() },
  { label: '30 יום', start: () => moment().subtract(29, 'days'), end: () => moment() },
  { label: 'החודש', start: () => moment().startOf('month'), end: () => moment() },
  {
    label: 'חודש קודם',
    start: () => moment().subtract(1, 'month').startOf('month'),
    end: () => moment().subtract(1, 'month').endOf('month'),
  },
];

const AllLogs = () => {
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [teamLeaders, setTeamLeaders] = useState([]);
  const [showFilters, setShowFilters] = useState(() => readJson(LOG_FILTERS_VISIBLE_KEY, false) === true);
  const [filters, setFilters] = useState(() => ({
    ...getDefaultFilters(),
    ...readJson(LOG_FILTERS_STORAGE_KEY, {}),
  }));
  const [reloadKey, setReloadKey] = useState(0);
  const requestId = useRef(0);

  const rangeInvalid = isDateRangeInvalid(filters);

  // שמירת הסינון בין כניסות
  useEffect(() => {
    localStorage.setItem(LOG_FILTERS_STORAGE_KEY, JSON.stringify(filters));
  }, [filters]);

  useEffect(() => {
    localStorage.setItem(LOG_FILTERS_VISIBLE_KEY, String(showFilters));
  }, [showFilters]);

  useEffect(() => {
    logService
      .getTeamLeaders()
      .then((res) => setTeamLeaders(Array.isArray(res.data) ? res.data : []))
      .catch((err) => {
        console.error('שגיאה בטעינת ראשי צוות:', err);
        toast.error('טעינת ראשי צוות נכשלה');
      });
  }, []);

  // פנייה לשרת רק כשמשתנים תאריכים / ראש צוות / סטטוס. שאר החיפוש מיידי בדפדפן.
  const { startDate, endDate, teamLeader, status } = filters;
  useEffect(() => {
    if (rangeInvalid) return undefined;
    const current = ++requestId.current;
    const timer = setTimeout(async () => {
      try {
        setLoading(true);
        const response = await logService.getAllLogs(
          buildServerQuery({ startDate, endDate, teamLeader, status })
        );
        if (current !== requestId.current) return; // תשובה ישנה – מתעלמים
        setLogs(Array.isArray(response.data) ? response.data : []);
        setError('');
      } catch (err) {
        if (current !== requestId.current) return;
        console.error('שגיאה בטעינת הדוחות:', err);
        setError('טעינת הדוחות נכשלה. נסה שוב.');
      } finally {
        if (current === requestId.current) setLoading(false);
      }
    }, 250);
    return () => clearTimeout(timer);
  }, [startDate, endDate, teamLeader, status, rangeInvalid, reloadKey]);

  const visibleLogs = useMemo(
    () => sortLogs(applyLogFilters(logs, filters), filters.sortBy),
    [logs, filters]
  );

  const totalHours = sumHours(visibleLogs);

  const update = (name, value) => setFilters((prev) => ({ ...prev, [name]: value }));
  const handleChange = (e) => update(e.target.name, e.target.value);

  const setRange = (range) =>
    setFilters((prev) => ({
      ...prev,
      startDate: range.start().format('YYYY-MM-DD'),
      endDate: range.end().format('YYYY-MM-DD'),
    }));

  const resetFilters = () => setFilters(getDefaultFilters());

  const activeChips = [
    filters.teamLeader && {
      key: 'teamLeader',
      label: `ראש צוות: ${teamLeaders.find((t) => t._id === filters.teamLeader)?.fullName || '—'}`,
    },
    filters.status && {
      key: 'status',
      label: `סטטוס: ${STATUS_OPTIONS.find((s) => s.value === filters.status)?.label}`,
    },
    filters.project && { key: 'project', label: `פרויקט: ${filters.project}` },
    filters.employee && { key: 'employee', label: `עובד: ${filters.employee}` },
  ].filter(Boolean);

  const handleApproveLog = async (id) => {
    if (!window.confirm('לאשר את הדוח? לאחר אישור לא ניתן יהיה לערוך אותו.')) return;
    try {
      await logService.approveLog(id);
      toast.success('הדו"ח אושר בהצלחה');
      setReloadKey((k) => k + 1);
    } catch (err) {
      console.error('שגיאה באישור דו"ח:', err);
      toast.error(err.response?.data?.message || 'אישור הדו"ח נכשל');
    }
  };

  return (
    <>
      <PageHeader
        title="כל הדוחות היומיים"
        subtitle="חיפוש, סינון וניהול של כל דוחות הצוות"
        actions={
          <Button
            variant="outline-primary"
            onClick={() => setShowFilters((v) => !v)}
            aria-expanded={showFilters}
            aria-controls="advanced-filters"
          >
            <FaFilter aria-hidden="true" />
            {showFilters ? 'הסתר סינון מתקדם' : 'סינון מתקדם'}
            {activeChips.length > 0 && ` (${activeChips.length})`}
          </Button>
        }
      />

      <Card className="mb-4">
        <Card.Body>
          <Form onSubmit={(e) => e.preventDefault()} role="search" aria-label="חיפוש דוחות">
            <Row className="g-3 align-items-end">
              <Col lg={6}>
                <Form.Group controlId="filter-search">
                  <Form.Label>חיפוש חופשי</Form.Label>
                  <InputGroup>
                    <InputGroup.Text aria-hidden="true">
                      <FaSearch />
                    </InputGroup.Text>
                    <Form.Control
                      type="search"
                      name="searchTerm"
                      value={filters.searchTerm}
                      onChange={handleChange}
                      placeholder="פרויקט, עובד, ראש צוות או תיאור העבודה..."
                    />
                    {filters.searchTerm && (
                      <Button
                        variant="outline-secondary"
                        aria-label="ניקוי החיפוש"
                        onClick={() => update('searchTerm', '')}
                      >
                        <FaTimes aria-hidden="true" />
                      </Button>
                    )}
                  </InputGroup>
                </Form.Group>
              </Col>
              <Col sm={6} lg={3}>
                <Form.Group controlId="filter-start">
                  <Form.Label>מתאריך</Form.Label>
                  <Form.Control
                    type="date"
                    name="startDate"
                    value={filters.startDate}
                    onChange={handleChange}
                    isInvalid={rangeInvalid}
                  />
                </Form.Group>
              </Col>
              <Col sm={6} lg={3}>
                <Form.Group controlId="filter-end">
                  <Form.Label>עד תאריך</Form.Label>
                  <Form.Control
                    type="date"
                    name="endDate"
                    value={filters.endDate}
                    onChange={handleChange}
                    isInvalid={rangeInvalid}
                  />
                </Form.Group>
              </Col>
            </Row>

            {rangeInvalid && (
              <div className="invalid-feedback d-block mt-2" role="alert">
                תאריך ההתחלה מאוחר מתאריך הסיום
              </div>
            )}

            <div className="d-flex flex-wrap gap-2 mt-3" role="group" aria-label="טווחי תאריכים מהירים">
              {QUICK_RANGES.map((r) => (
                <Button key={r.label} size="sm" variant="outline-secondary" onClick={() => setRange(r)}>
                  {r.label}
                </Button>
              ))}
            </div>

            {showFilters && (
              <Row className="g-3 mt-1" id="advanced-filters">
                <Col sm={6} lg={3}>
                  <Form.Group controlId="filter-leader">
                    <Form.Label>ראש צוות</Form.Label>
                    <Form.Select name="teamLeader" value={filters.teamLeader} onChange={handleChange}>
                      <option value="">כל ראשי הצוות</option>
                      {teamLeaders.map((leader) => (
                        <option key={leader._id} value={leader._id}>
                          {leader.fullName}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col sm={6} lg={3}>
                  <Form.Group controlId="filter-status">
                    <Form.Label>סטטוס</Form.Label>
                    <Form.Select name="status" value={filters.status} onChange={handleChange}>
                      <option value="">כל הסטטוסים</option>
                      {STATUS_OPTIONS.map((s) => (
                        <option key={s.value} value={s.value}>
                          {s.label}
                        </option>
                      ))}
                    </Form.Select>
                  </Form.Group>
                </Col>
                <Col sm={6} lg={3}>
                  <Form.Group controlId="filter-project">
                    <Form.Label>פרויקט</Form.Label>
                    <Form.Control
                      type="search"
                      name="project"
                      value={filters.project}
                      onChange={handleChange}
                      placeholder="חלק משם הפרויקט..."
                    />
                  </Form.Group>
                </Col>
                <Col sm={6} lg={3}>
                  <Form.Group controlId="filter-employee">
                    <Form.Label>עובד</Form.Label>
                    <Form.Control
                      type="search"
                      name="employee"
                      value={filters.employee}
                      onChange={handleChange}
                      placeholder="שם עובד..."
                    />
                  </Form.Group>
                </Col>
              </Row>
            )}

            {activeChips.length > 0 && (
              <div className="d-flex flex-wrap align-items-center gap-2 mt-3">
                {activeChips.map((c) => (
                  <span key={c.key} className="filter-chip d-inline-flex align-items-center gap-1">
                    {c.label}
                    <button
                      type="button"
                      className="btn-close"
                      style={{ fontSize: '0.55rem' }}
                      aria-label={`הסרת סינון ${c.label}`}
                      onClick={() => update(c.key, '')}
                    />
                  </span>
                ))}
              </div>
            )}
          </Form>
        </Card.Body>
      </Card>

      {error && (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center">
          {error}
          <Button size="sm" variant="outline-danger" onClick={() => setReloadKey((k) => k + 1)}>
            <FaRedo aria-hidden="true" /> נסה שוב
          </Button>
        </Alert>
      )}

      <Card>
        <Card.Body>
          <div className="results-bar">
            <div aria-live="polite">
              {!loading && (
                <>
                  <strong>{visibleLogs.length}</strong> דוחות
                  {visibleLogs.length > 0 && <span className="text-muted"> · {totalHours} שעות עבודה</span>}
                </>
              )}
            </div>
            <div className="d-flex align-items-center gap-2">
              <Form.Label htmlFor="sort-by" className="mb-0 small text-muted text-nowrap">
                מיון לפי
              </Form.Label>
              <Form.Select
                id="sort-by"
                size="sm"
                name="sortBy"
                value={filters.sortBy}
                onChange={handleChange}
                style={{ width: 'auto' }}
              >
                <option value="date_desc">תאריך – מהחדש</option>
                <option value="date_asc">תאריך – מהישן</option>
                <option value="hours_desc">שעות – מהרב</option>
                <option value="project">פרויקט (א-ת)</option>
              </Form.Select>
              <Button size="sm" variant="link" onClick={resetFilters}>
                איפוס הכל
              </Button>
            </div>
          </div>

          {loading ? (
            <SkeletonTable rows={6} cols={6} label="טוען דוחות..." />
          ) : visibleLogs.length === 0 ? (
            <EmptyState
              title="לא נמצאו דוחות"
              text={logs.length > 0 ? 'נסה לשנות את החיפוש או את הסינון' : 'אין דוחות בטווח התאריכים שנבחר'}
              action={
                <Button variant="outline-primary" size="sm" onClick={resetFilters}>
                  איפוס סינון
                </Button>
              }
            />
          ) : (
            <Table responsive hover className="table-rows-animated table-stack">
              <caption className="visually-hidden">רשימת דוחות עבודה יומיים</caption>
              <thead>
                <tr>
                  <th scope="col">תאריך</th>
                  <th scope="col">ראש צוות</th>
                  <th scope="col">פרויקט</th>
                  <th scope="col">עובדים</th>
                  <th scope="col">שעות</th>
                  <th scope="col">סטטוס</th>
                  <th scope="col" className="d-none d-xl-table-cell">תיאור</th>
                  <th scope="col">
                    <span className="visually-hidden">פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {visibleLogs.map((log) => {
                  const employees = getEmployees(log).filter(Boolean);
                  return (
                    <tr key={log._id}>
                      <td className="text-nowrap">
                        {moment(log.date).format('DD/MM/YYYY')}
                        <div className="small text-muted">{moment(log.date).format('dddd')}</div>
                      </td>
                      <td>
                        <Highlight text={log.teamLeader?.fullName || '—'} query={filters.searchTerm} />
                      </td>
                      <td>
                        <Highlight text={getProjectName(log) || '—'} query={`${filters.searchTerm} ${filters.project}`} />
                      </td>
                      <td title={employees.join(', ')}>
                        <span className="count-pill">{employees.length}</span>
                      </td>
                      <td className="text-nowrap">
                        {moment(log.startTime).format('HH:mm')}–{moment(log.endTime).format('HH:mm')}
                        {log.workHours != null && (
                          <div className="small text-muted">{log.workHours} ש׳</div>
                        )}
                      </td>
                      <td>
                        <StatusBadge status={log.status} />
                      </td>
                      <td className="d-none d-xl-table-cell">
                        <div className="description-preview" title={log.workDescription}>
                          <Highlight text={log.workDescription} query={filters.searchTerm} />
                        </div>
                      </td>
                      <td className="actions-cell">
                        <IconButton
                          as={Link}
                          to={`/log-details/${log._id}`}
                          variant="outline-primary"
                          label="צפייה בדוח"
                          icon={<FaEye aria-hidden="true" />}
                        />
                        {log.status !== 'approved' && (
                          <IconButton
                            as={Link}
                            to={`/edit-log/${log._id}`}
                            variant="outline-secondary"
                            label="עריכת הדוח"
                            icon={<FaEdit aria-hidden="true" />}
                          />
                        )}
                        {log.status === 'submitted' && (
                          <IconButton
                            variant="outline-success"
                            label="אישור הדוח"
                            icon={<FaCheck aria-hidden="true" />}
                            onClick={() => handleApproveLog(log._id)}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Table>
          )}
        </Card.Body>
      </Card>
    </>
  );
};

export default AllLogs;
