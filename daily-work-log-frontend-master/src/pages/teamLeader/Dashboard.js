import React, { useState, useEffect, useCallback, useMemo } from 'react';
import { Card, Button, Table, Alert, Row, Col } from 'react-bootstrap';
import { Link, useNavigate } from 'react-router-dom';
import { FaPlus, FaEdit, FaEye, FaTrash, FaClock, FaClipboardList, FaPen } from 'react-icons/fa';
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
import { WeekStrip, greeting } from '../../components/common/Interactive';
import { getProjectName, sortLogs, sumHours, buildServerQuery, applyLogFilters } from '../../utils/logSearch';

const RANGE_DAYS = 30;

const TeamLeaderDashboard = () => {
  const { user } = useAuth();
  const navigate = useNavigate();
  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // השרת מחזיר לראש צוות רק את הדוחות שלו גם בנתיב הכללי – כך מקבלים 30 יום ולא רק 5 אחרונים
  const fetchLogs = useCallback(async () => {
    const range = {
      startDate: moment().subtract(RANGE_DAYS - 1, 'days').format('YYYY-MM-DD'),
      endDate: moment().format('YYYY-MM-DD'),
    };
    try {
      setLoading(true);
      let data;
      try {
        const res = await logService.getAllLogs(buildServerQuery(range));
        data = applyLogFilters(Array.isArray(res.data) ? res.data : [], range);
      } catch {
        const res = await logService.getTeamLeaderLogs(); // גיבוי: הנתיב הישן
        data = Array.isArray(res.data) ? res.data : [];
      }
      setLogs(sortLogs(data, 'date_desc'));
      setError('');
    } catch (err) {
      console.error('שגיאה בטעינת הדו"חות:', err);
      setError('נכשל בטעינת הדו"חות היומיים שלך. אנא נסה שוב.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchLogs();
  }, [fetchLogs]);

  const stats = useMemo(() => {
    const weekStart = moment().subtract(6, 'days').startOf('day');
    const week = logs.filter((l) => moment(l.date).isSameOrAfter(weekStart));
    return {
      weekHours: sumHours(week),
      monthCount: logs.length,
      drafts: logs.filter((l) => l.status === 'draft').length,
      reportedToday: logs.some((l) => moment(l.date).isSame(moment(), 'day')),
    };
  }, [logs]);

  const handleDeleteLog = async (log) => {
    const label = `${getProjectName(log)} מתאריך ${moment(log.date).format('DD/MM/YYYY')}`;
    if (!window.confirm(`למחוק את הדו"ח של ${label}? לא ניתן לשחזר.`)) return;
    try {
      await logService.deleteLog(log._id);
      toast.success('הדו"ח נמחק בהצלחה');
      fetchLogs();
    } catch (err) {
      console.error('שגיאה במחיקת דו"ח:', err);
      toast.error(err.response?.data?.message || 'נכשל במחיקת הדו"ח');
    }
  };

  const onSelectDay = (dayKey, done) => {
    if (done) {
      const log = logs.find((l) => moment(l.date).format('YYYY-MM-DD') === dayKey);
      if (log) navigate(`/view-log/${log._id}`);
    } else {
      navigate(`/create-log?date=${dayKey}`);
    }
  };

  const createButton = (
    <Button as={Link} to="/create-log" variant="primary" className="btn-lift">
      <FaPlus aria-hidden="true" /> יצירת דו"ח חדש
    </Button>
  );

  return (
    <div className="fade-in">
      <PageHeader
        title={`${greeting()}, ${user?.fullName || ''}`}
        subtitle={moment().format('dddd, D בMMMM YYYY')}
        actions={createButton}
      />

      {!loading && !stats.reportedToday && (
        <Alert variant="warning" className="d-flex flex-wrap justify-content-between align-items-center gap-2 nudge">
          <span>
            <strong>עוד לא דיווחת היום.</strong> זה לוקח פחות מדקה.
          </span>
          <Button as={Link} to="/create-log" size="sm" variant="dark">
            <FaPen aria-hidden="true" /> לדיווח עכשיו
          </Button>
        </Alert>
      )}

      {error && (
        <Alert variant="danger" className="d-flex justify-content-between align-items-center">
          {error}
          <Button size="sm" variant="outline-danger" onClick={fetchLogs}>
            נסה שוב
          </Button>
        </Alert>
      )}

      <Card className="mb-4">
        <Card.Header className="d-flex justify-content-between align-items-center">
          <h2>השבוע שלי</h2>
          <span className="small text-muted d-none d-md-inline">לחיצה על יום פותחת את הדוח או יוצרת חדש</span>
        </Card.Header>
        <Card.Body>
          {loading ? (
            <div className="skeleton" style={{ height: 86 }} aria-hidden="true" />
          ) : (
            <WeekStrip logs={logs} onSelectDay={onSelectDay} />
          )}
        </Card.Body>
      </Card>

      <Row className="g-3 mb-4">
        <Col xs={12} sm={4}>
          <StatCard label="שעות ב-7 ימים" value={stats.weekHours} decimals={1} loading={loading} icon={<FaClock />} tone="info" />
        </Col>
        <Col xs={6} sm={4}>
          <StatCard label={`דוחות ב-${RANGE_DAYS} יום`} value={stats.monthCount} loading={loading} icon={<FaClipboardList />} />
        </Col>
        <Col xs={6} sm={4}>
          <StatCard label="טיוטות פתוחות" value={stats.drafts} loading={loading} icon={<FaEdit />} tone="warning" />
        </Col>
      </Row>

      <Card>
        <Card.Header>
          <h2>הדו"חות שלי</h2>
        </Card.Header>
        <Card.Body>
          {loading ? (
            <SkeletonTable rows={4} cols={4} label='טוען את הדו"חות שלך...' />
          ) : logs.length === 0 ? (
            <EmptyState title='עדיין אין דו"חות' text='צור את הדו"ח היומי הראשון שלך' action={createButton} />
          ) : (
            <Table responsive hover className="table-rows-animated table-stack">
              <caption className="visually-hidden">הדו"חות שלי</caption>
              <thead>
                <tr>
                  <th scope="col">תאריך</th>
                  <th scope="col">פרויקט</th>
                  <th scope="col">שעות עבודה</th>
                  <th scope="col">סטטוס</th>
                  <th scope="col">
                    <span className="visually-hidden">פעולות</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {logs.map((log) => (
                  <tr key={log._id}>
                    <td className="text-nowrap">
                      {moment(log.date).format('DD/MM/YYYY')}
                      <div className="small text-muted">{moment(log.date).format('dddd')}</div>
                    </td>
                    <td>{getProjectName(log) || '—'}</td>
                    <td className="text-nowrap">
                      {moment(log.startTime).format('HH:mm')}–{moment(log.endTime).format('HH:mm')}
                      {log.workHours != null && <div className="small text-muted">{log.workHours} ש׳</div>}
                    </td>
                    <td>
                      <StatusBadge status={log.status} />
                    </td>
                    <td className="actions-cell">
                      <IconButton as={Link} to={`/view-log/${log._id}`} variant="outline-primary" label="צפייה בדו״ח" icon={<FaEye aria-hidden="true" />} />
                      {log.status === 'draft' && (
                        <>
                          <IconButton as={Link} to={`/edit-log/${log._id}`} variant="outline-secondary" label="עריכת הדו״ח" icon={<FaEdit aria-hidden="true" />} />
                          <IconButton variant="outline-danger" label="מחיקת הדו״ח" icon={<FaTrash aria-hidden="true" />} onClick={() => handleDeleteLog(log)} />
                        </>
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

export default TeamLeaderDashboard;
