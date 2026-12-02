import React, { useState } from 'react';
import { Card, Row, Col } from 'react-bootstrap';
import {
  FaInfoCircle,
  FaUsers,
  FaAlignRight,
  FaImages,
  FaFileAlt,
  FaHistory,
  FaExternalLinkAlt,
} from 'react-icons/fa';
import moment from 'moment';
import { StatusBadge } from '../common/UiKit';
import { Lightbox } from '../common/Interactive';
import { resolveFileUrl, documentTypeLabel } from '../../utils/files';
import { getProjectName, getEmployees } from '../../utils/logSearch';

const calcWorkHours = (log) => {
  if (log?.workHours !== undefined && log?.workHours !== null && log?.workHours !== '') {
    return Number(log.workHours);
  }
  if (!log?.startTime || !log?.endTime) return null;
  const start = moment(log.startTime);
  const end = moment(log.endTime);
  if (end.isBefore(start)) end.add(1, 'day');
  return Math.round(moment.duration(end.diff(start)).asHours() * 10) / 10;
};

const formatDate = (d, fmt) => (d ? moment(d).format(fmt) : '—');

const SectionCard = ({ icon, title, children }) => (
  <Card className="mb-4">
    <Card.Header>
      <h2>
        {icon}
        {title}
      </h2>
    </Card.Header>
    <Card.Body>{children}</Card.Body>
  </Card>
);

/** תצוגת דוח מלאה – משותפת למנהל ולראש צוות */
const LogDetailsView = ({ log }) => {
  const [lightboxIndex, setLightboxIndex] = useState(null);
  const employees = getEmployees(log).filter(Boolean);
  const hours = calcWorkHours(log);

  // תמונות: קודם המבנה החדש (GCS), אחרת נתיבים ישנים
  const photos =
    Array.isArray(log.photos) && log.photos.length > 0
      ? log.photos.map((p, i) => ({
          key: p._id || i,
          url: resolveFileUrl(p.path),
          name: p.originalName || `תמונה ${i + 1}`,
        }))
      : (log.workPhotos || []).map((path, i) => ({
          key: i,
          url: resolveFileUrl(path),
          name: `תמונה ${i + 1}`,
        }));

  const documents = [
    ...(log.documents || []).map((d, i) => ({
      key: d._id || i,
      url: resolveFileUrl(d.path),
      name: d.originalName || `מסמך ${i + 1}`,
      type: documentTypeLabel(d.type),
      date: d.uploadedAt,
    })),
    ...(log.deliveryCertificate
      ? [
          {
            key: 'legacy-cert',
            url: resolveFileUrl(log.deliveryCertificate),
            name: 'תעודת משלוח',
            type: 'תעודת משלוח',
          },
        ]
      : []),
  ];

  return (
    <>
      <SectionCard icon={<FaInfoCircle aria-hidden="true" />} title="מידע כללי">
        <dl className="detail-list">
          <div>
            <dt>תאריך</dt>
            <dd>{formatDate(log.date, 'dddd, DD/MM/YYYY')}</dd>
          </div>
          <div>
            <dt>פרויקט</dt>
            <dd>{getProjectName(log) || '—'}</dd>
          </div>
          <div>
            <dt>ראש צוות</dt>
            <dd>{log.teamLeader?.fullName || '—'}</dd>
          </div>
          <div>
            <dt>שעות עבודה</dt>
            <dd>
              {formatDate(log.startTime, 'HH:mm')} – {formatDate(log.endTime, 'HH:mm')}
              {hours !== null && <span className="text-muted fw-normal"> ({hours} שעות)</span>}
            </dd>
          </div>
          <div>
            <dt>סטטוס</dt>
            <dd>
              <StatusBadge status={log.status} />
            </dd>
          </div>
        </dl>
      </SectionCard>

      <Row>
        <Col lg={5}>
          <SectionCard
            icon={<FaUsers aria-hidden="true" />}
            title={`עובדים נוכחים (${employees.length})`}
          >
            {employees.length > 0 ? (
              <ul className="employee-chips">
                {employees.map((name, i) => (
                  <li key={i}>{name}</li>
                ))}
              </ul>
            ) : (
              <p className="text-muted mb-0">לא נרשמו עובדים בדוח זה</p>
            )}
          </SectionCard>
        </Col>
        <Col lg={7}>
          <SectionCard icon={<FaAlignRight aria-hidden="true" />} title="תיאור עבודה">
            <p className="mb-0 pre-wrap">{log.workDescription || 'לא צוין תיאור עבודה'}</p>
          </SectionCard>
        </Col>
      </Row>

      <SectionCard icon={<FaImages aria-hidden="true" />} title={`תמונות מהשטח (${photos.length})`}>
        {photos.length > 0 ? (
          <div className="photo-grid">
            {photos.map((p, i) => (
              <button
                type="button"
                key={p.key}
                className="photo-tile is-clickable"
                onClick={() => setLightboxIndex(i)}
                aria-label={`הגדלת ${p.name}`}
              >
                <img src={p.url} alt={p.name} loading="lazy" />
              </button>
            ))}
          </div>
        ) : (
          <p className="text-muted mb-0">לא הועלו תמונות</p>
        )}
      </SectionCard>

      <Lightbox
        photos={photos}
        index={lightboxIndex}
        onIndex={setLightboxIndex}
        onClose={() => setLightboxIndex(null)}
      />

      <SectionCard icon={<FaFileAlt aria-hidden="true" />} title={`מסמכים (${documents.length})`}>
        {documents.length > 0 ? (
          <ul className="doc-list">
            {documents.map((d) => (
              <li key={d.key}>
                <div>
                  <a href={d.url} target="_blank" rel="noopener noreferrer">
                    {d.name}
                    <FaExternalLinkAlt className="ms-1" size={11} aria-hidden="true" />
                    <span className="visually-hidden"> (נפתח בחלון חדש)</span>
                  </a>
                  <div className="small text-muted">
                    {d.type}
                    {d.date && ` · ${formatDate(d.date, 'DD/MM/YYYY')}`}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-muted mb-0">לא צורפו מסמכים</p>
        )}
      </SectionCard>

      <SectionCard icon={<FaHistory aria-hidden="true" />} title="היסטוריית הדוח">
        <dl className="detail-list">
          <div>
            <dt>נוצר</dt>
            <dd>{formatDate(log.createdAt, 'DD/MM/YYYY HH:mm')}</dd>
          </div>
          <div>
            <dt>עודכן לאחרונה</dt>
            <dd>{formatDate(log.updatedAt, 'DD/MM/YYYY HH:mm')}</dd>
          </div>
          {log.approvedAt && (
            <div>
              <dt>אושר</dt>
              <dd>{formatDate(log.approvedAt, 'DD/MM/YYYY HH:mm')}</dd>
            </div>
          )}
        </dl>
      </SectionCard>
    </>
  );
};

export default LogDetailsView;
