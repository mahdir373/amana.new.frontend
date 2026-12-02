/**
 * הרצה מקומית בטוחה של המערכת.
 *
 * - מסד נתונים זמני בזיכרון (נמחק כשסוגרים) – לא נוגע ב-MongoDB שבענן.
 * - Google Cloud Storage מוחלף בגרסה מקומית מזויפת – שום קובץ לא עולה לענן.
 * - משתני הסביבה נקבעים כאן לפני טעינת השרת, ולכן הערכים מ-.env של השרת לא נטענים
 *   (dotenv לא דורס משתנים שכבר קיימים).
 * - אף קובץ בתיקיות frontend / backend לא משתנה.
 *
 * הרצה:  cd local-dev  &&  npm install  &&  npm start
 */
const path = require('path');
const fs = require('fs');
const Module = require('module');
const { spawn } = require('child_process');
const { MongoMemoryReplSet } = require('mongodb-memory-server');

const ROOT = path.resolve(__dirname, '..');
const BACKEND = path.join(ROOT, 'daily-work-log-system-backend-package');
const FRONTEND = path.join(ROOT, 'daily-work-log-frontend-master');
const API_PORT = 5055;
const WEB_PORT = 3000;
const LOCAL_FILES = path.join(__dirname, '.local-uploads');

/* ---------- 1. Google Cloud Storage מזויף ---------- */
class FakeFile {
  constructor(name) {
    this.target = path.join(LOCAL_FILES, name);
  }
  async save(buffer) {
    fs.mkdirSync(path.dirname(this.target), { recursive: true });
    fs.writeFileSync(this.target, buffer);
  }
  createWriteStream() {
    fs.mkdirSync(path.dirname(this.target), { recursive: true });
    return fs.createWriteStream(this.target);
  }
  async delete() {
    fs.rmSync(this.target, { force: true });
  }
}
class FakeStorage {
  bucket() {
    return { file: (name) => new FakeFile(name) };
  }
}
const originalLoad = Module._load;
Module._load = function (request, ...rest) {
  if (request === '@google-cloud/storage') return { Storage: FakeStorage };
  return originalLoad.call(this, request, ...rest);
};

/* ---------- 2. נתוני דוגמה ---------- */
const day = (offset, h = 8, m = 0) => {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  d.setHours(h, m, 0, 0);
  return d;
};
const pic = (seed) => ({
  path: `https://picsum.photos/seed/${seed}/600/400`,
  storagePath: `photos/${seed}.jpg`,
  originalName: `${seed}.jpg`,
});

async function seed() {
  const User = require(path.join(BACKEND, 'src/models/user.model'));
  const DailyLog = require(path.join(BACKEND, 'src/models/dailyLog.model'));

  const manager = await User.create({
    fullName: 'מנהל לדוגמה',
    email: 'manager@amana.dev',
    password: '123456',
    role: 'Manager',
  });
  const tl1 = await User.create({
    fullName: 'אחמד ראש צוות',
    email: 'leader@amana.dev',
    password: '123456',
    role: 'Team Leader',
  });
  const tl2 = await User.create({
    fullName: 'רון לוי',
    email: 'leader2@amana.dev',
    password: '123456',
    role: 'Team Leader',
  });

  const make = (offset, leader, project, employees, desc, status = 'draft', extra = {}) => {
    const start = day(offset, 7, 30);
    const end = day(offset, 16, 0);
    return {
      date: day(offset, 0, 0),
      project,
      employees,
      startTime: start,
      endTime: end,
      workHours: 8.5,
      workDescription: desc,
      teamLeader: leader._id,
      status,
      ...extra,
    };
  };

  await DailyLog.insertMany([
    make(0, tl1, 'בניין עזריאלי תל-אביב', ['מוחמד כהן', 'יוסי לוי', 'סאמר'], 'יציקת בטון בקומה 3 והכנת תבניות לקומה 4', 'draft', {
      photos: [pic('beton1'), pic('beton2')],
    }),
    make(-1, tl1, 'בניין עזריאלי תל-אביב', ['מוחמד כהן', 'יוסי לוי'], 'פירוק תבניות וניקיון שטח'),
    make(-2, tl2, 'Gan Yavne – מרכז מסחרי', ['Dana', 'אבי'], 'התקנת צנרת מים ראשית', 'submitted', { photos: [pic('pipes')] }),
    make(-3, tl2, 'Gan Yavne – מרכז מסחרי', ['אבי'], 'בדיקות לחץ לצנרת', 'approved', { approvedBy: manager._id, approvedAt: day(-2, 12) }),
    make(-10, tl1, 'וילה פרטית רעננה', ['סאמר', 'ג׳ורג׳'], 'ריצוף חדרי שירות'),
    make(-40, tl2, 'וילה פרטית רעננה', ['אבי'], 'דוח ישן – מחוץ לטווח 30 הימים'),
  ]);
}

/* ---------- 3. הפעלה ---------- */
(async () => {
  console.log('⏳ מפעיל מסד נתונים זמני בזיכרון (בפעם הראשונה מוריד את MongoDB – עלול לקחת דקה)...');
  const replSet = await MongoMemoryReplSet.create({ replSet: { count: 1 } }); // נדרש לטרנזקציות ביצירת דוח

  Object.assign(process.env, {
    PORT: String(API_PORT),
    MONGODB_URI: replSet.getUri('amana-local'),
    JWT_SECRET: 'local-dev-secret-not-for-production',
    JWT_EXPIRES_IN: '1d',
    NODE_ENV: 'development',
    GCS_BUCKET_NAME: 'local-fake-bucket',
    GCLOUD_BUCKET_NAME: 'local-fake-bucket',
    GOOGLE_APPLICATION_CREDENTIALS: '',
  });

  // מגדירים את mongoose של השרת ומזריעים נתונים לפני שהשרת עולה
  const mongoose = require(path.join(BACKEND, 'node_modules/mongoose'));
  await mongoose.connect(process.env.MONGODB_URI);
  await seed();

  require(path.join(BACKEND, 'src/server.js'));

  const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
  const web = spawn(npm, ['start'], {
    cwd: FRONTEND,
    shell: process.platform === 'win32',
    stdio: 'inherit',
    env: {
      ...process.env,
      REACT_APP_API_URL: `http://localhost:${API_PORT}/api`, // גובר על ה-.env של ה-frontend
      PORT: String(WEB_PORT),
      BROWSER: 'none',
    },
  });

  console.log(`
==========================================================
 ✅ הרצה מקומית – מנותקת מהענן
    אתר:   http://localhost:${WEB_PORT}
    שרת:   http://localhost:${API_PORT}/api

    מנהל:      manager@amana.dev  / 123456
    ראש צוות:  leader@amana.dev   / 123456

    הנתונים נמחקים כשסוגרים (Ctrl+C).
==========================================================
`);

  const shutdown = async () => {
    web.kill();
    await mongoose.disconnect().catch(() => {});
    await replSet.stop().catch(() => {});
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
})().catch((err) => {
  console.error('❌ ההרצה המקומית נכשלה:', err);
  process.exit(1);
});
