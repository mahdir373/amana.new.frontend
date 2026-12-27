// כיווץ תמונות בדפדפן לפני העלאה. הקובץ המקורי לעולם לא נשלח לשרת:
// או שמוחזר JPEG חדש עד 1920px ועד 1.5MB, או שנזרקת שגיאה.

const MAX_OUTPUT_BYTES = 1.5 * 1024 * 1024;
// [אורך הצלע הארוכה בפיקסלים, איכות JPEG] – יורדים בהדרגה עד שהקובץ קטן מספיק
const STEPS = [
  [1920, 0.82],
  [1920, 0.7],
  [1600, 0.7],
  [1280, 0.6],
];

const loadImage = (blob) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const img = new Image();
    const release = () => URL.revokeObjectURL(url);
    img.onload = () => resolve({ source: img, width: img.naturalWidth, height: img.naturalHeight, release });
    img.onerror = () => {
      release();
      reject(new Error('Image could not be decoded'));
    };
    img.src = url;
  });

// HEIC/HEIF מתחיל תמיד ב-"ftyp" בבתים 4–8
const isHeifContainer = async (file) => {
  const header = await new Response(file.slice(4, 8)).text();
  return header === 'ftyp';
};

const decode = async (file) => {
  try {
    return await loadImage(file); // Safari יודע לפתוח HEIC לבד
  } catch (err) {
    if (!(await isHeifContainer(file))) throw err;
    // הספרייה כבדה, ולכן נטענת רק כשבאמת צריך להמיר HEIC
    const { heicTo } = await import('heic-to');
    const bitmap = await heicTo({ blob: file, type: 'bitmap' });
    return { source: bitmap, width: bitmap.width, height: bitmap.height, release: () => bitmap.close() };
  }
};

export const compressImage = async (file) => {
  const { source, width, height, release } = await decode(file);
  const canvas = document.createElement('canvas');
  try {
    for (const [maxEdge, quality] of STEPS) {
      const scale = Math.min(1, maxEdge / Math.max(width, height));
      canvas.width = Math.max(1, Math.round(width * scale));
      canvas.height = Math.max(1, Math.round(height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) throw new Error('Canvas is not available');
      ctx.fillStyle = '#fff'; // רקע לבן במקום שקיפות (PNG/WebP)
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(source, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/jpeg', quality));
      if (!blob) throw new Error('Canvas export failed');
      if (blob.size <= MAX_OUTPUT_BYTES) {
        return new File([blob], `${file.name.replace(/\.[^.]+$/, '')}.jpg`, { type: 'image/jpeg' });
      }
    }
    throw new Error('Image is still too large after compression');
  } finally {
    release();
    canvas.width = 0; // משחרר זיכרון (חשוב ב-iOS)
    canvas.height = 0;
  }
};
