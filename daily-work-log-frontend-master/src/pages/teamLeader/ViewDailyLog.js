import React, { useState, useEffect, useCallback } from 'react';
import { Button, Alert } from 'react-bootstrap';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FaArrowRight, FaEdit } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { logService } from '../../services/apiService';
import { PageHeader, LoadingState } from '../../components/common/UiKit';
import LogDetailsView from '../../components/logs/LogDetailsView';

const ViewDailyLog = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [log, setLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const fetchLog = useCallback(async () => {
    try {
      setLoading(true);
      const response = await logService.getLogById(id);
      setLog(response.data);
      setError('');
    } catch (err) {
      const status = err.response?.status;
      if (status === 404) {
        setError('הדו"ח לא נמצא. ייתכן שנמחק או שהקישור שגוי.');
      } else if (status === 403) {
        setError('אין לך הרשאה לצפות בדו"ח זה.');
      } else {
        setError('שגיאה בטעינת הדו"ח.');
      }
      toast.error('טעינת הדו"ח נכשלה');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLog();
  }, [fetchLog]);

  const backButton = (
    <Button variant="outline-secondary" onClick={() => navigate('/')}>
      <FaArrowRight aria-hidden="true" /> חזרה ללוח הבקרה
    </Button>
  );

  if (loading) return <LoadingState text="טוען את הדו״ח..." />;

  if (error || !log) {
    return (
      <>
        <Alert variant="danger">{error || 'הדו"ח לא נמצא'}</Alert>
        {backButton}
      </>
    );
  }

  return (
    <>
      <PageHeader
        title="פרטי דוח עבודה יומי"
        actions={
          <>
            {backButton}
            {log.status === 'draft' && (
              <Button as={Link} to={`/edit-log/${log._id}`} variant="primary">
                <FaEdit aria-hidden="true" /> עריכה
              </Button>
            )}
          </>
        }
      />
      <LogDetailsView log={log} />
    </>
  );
};

export default ViewDailyLog;
