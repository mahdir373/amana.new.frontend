// בניית URL לקובץ: לינק מלא (GCS) חוזר כמו שהוא, נתיב ישן (/uploads/...) מחובר לכתובת ה-API.
// זהה להתנהגות שהייתה קודם בדפי הצפייה.
export const resolveFileUrl = (filePath) => {
  if (!filePath) return '';
  const value = String(filePath);
  if (value.startsWith('http://') || value.startsWith('https://')) return value;

  const baseUrl = (process.env.REACT_APP_API_URL || '').replace(/\/$/, '');
  const cleanedPath = value.replace(/^\/+/, '');
  return baseUrl ? `${baseUrl}/${cleanedPath}` : `/${cleanedPath}`;
};

export const isImageFile = (name = '') => /\.(jpe?g|png|gif|webp|bmp|heic)$/i.test(name);

export const DOCUMENT_TYPE_LABELS = {
  delivery_note: 'תעודת משלוח',
  receipt: 'קבלה',
  invoice: 'חשבונית',
  other: 'אחר',
};

export const documentTypeLabel = (type) => DOCUMENT_TYPE_LABELS[type] || 'מסמך';
