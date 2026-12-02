import React, { useState, useEffect, useCallback } from 'react';
import { Button, Alert } from 'react-bootstrap';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { FaArrowRight, FaCheck, FaEdit } from 'react-icons/fa';
import { toast } from 'react-toastify';
import { logService } from '../../services/apiService';
import { PageHeader, LoadingState } from '../../components/common/UiKit';
import LogDetailsView from '../../components/logs/LogDetailsView';

const LogDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();

  const [log, setLog] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [approving, setApproving] = useState(false);

  const fetchLog = useCallback(async () => {
    try {
      setLoading(true);
      const response = await logService.getLogById(id);
      setLog(response.data);
      setError('');
    } catch (err) {
      console.error('Error fetching log:', err);
      setError(err.response?.status === 404 ? 'הדוח לא נמצא' : 'נכשל בטעינת הדוח');
      toast.error('נכשל בטעינת הדוח');
    } finally {
      setLoading(false);
    }
  }, [id]);

  useEffect(() => {
    fetchLog();
  }, [fetchLog]);

  const handleApproveLog = async () => {
    if (!window.confirm('לאשר את הדוח? לאחר אישור לא ניתן יהיה לערוך אותו.')) return;
    try {
      setApproving(true);
      await logService.approveLog(id);
      toast.success('הדוח אושר בהצלחה');
      fetchLog();
    } catch (err) {
      console.error('שגיאה באישור הדוח:', err);
      toast.error(err.response?.data?.message || 'נכשל באישור הדוח');
    } finally {
      setApproving(false);
    }
  };

  const backButton = (
    <Button variant="outline-secondary" onClick={() => navigate('/all-logs')}>
      <FaArrowRight aria-hidden="true" /> חזרה לכל הדוחות
    </Button>
  );

  if (loading) return <LoadingState text="טוען פרטי דוח..." />;

  if (error || !log) {
    return (
      <>
        <Alert variant="danger">{error || 'הדוח לא נמצא'}</Alert>
        {backButton}
      </>
    );
  }

  const isApproved = log.status === 'approved';

  return (
    <>
      <PageHeader
        title="פרטי דוח עבודה יומי"
        subtitle={log.teamLeader?.fullName ? `דוח של ${log.teamLeader.fullName}` : undefined}
        actions={
          <>
            {backButton}
            {!isApproved && (
              <Button as={Link} to={`/edit-log/${log._id}`} variant="primary">
                <FaEdit aria-hidden="true" /> עריכת הדוח
              </Button>
            )}
            {log.status === 'submitted' && (
              <Button variant="success" onClick={handleApproveLog} disabled={approving}>
                <FaCheck aria-hidden="true" /> {approving ? 'מאשר...' : 'אשר דוח'}
              </Button>
            )}
          </>
        }
      />

      {isApproved && (
        <Alert variant="info">הדוח אושר ולכן נעול לעריכה.</Alert>
      )}

      <LogDetailsView log={log} />
    </>
  );
};

export default LogDetails;
