import moment from 'moment';

/**
 * חיפוש וסינון דוחות בצד הלקוח.
 *
 * למה בצד הלקוח?
 * - השרת מסנן "פרויקט" רק בהתאמה מדויקת (שם מלא בלבד), ו"חיפוש" רק בתיאור העבודה.
 * - השרת חותך תאריכים לפי שעון UTC, ולכן דוחות מתחילת/סוף היום בשעון ישראל נעלמו.
 * כאן אנחנו מבקשים מהשרת טווח רחב ביום לכל צד, ומסננים במדויק לפי התאריך המקומי.
 */

// הסרת ניקוד, אחידות גרשיים ומרכאות, אותיות קטנות ורווחים
export const normalizeText = (value) =>
  String(value ?? '')
    .normalize('NFKD')
    .replace(/[֑-ׇ]/g, '') // ניקוד וטעמים
    .replace(/[״"“”׳'`]/g, '')        // גרשיים ומרכאות (דו"ח = דוח)
    .replace(/[-_/\\.,]/g, ' ')
    .replace(/\s+/g, ' ')
    .toLowerCase()
    .trim();

const getProjectName = (log) =>
  typeof log?.project === 'object' ? log.project?.name || '' : log?.project || '';

const getTeamLeaderName = (log) =>
  typeof log?.teamLeader === 'object' ? log.teamLeader?.fullName || '' : '';

const getEmployees = (log) =>
  (Array.isArray(log?.employees) ? log.employees : []).map((e) =>
    typeof e === 'object' ? e?.fullName || '' : e
  );

// כל מילה בחיפוש צריכה להופיע איפשהו (AND), לא משנה הסדר
const matchesAllWords = (haystack, query) => {
  const words = normalizeText(query).split(' ').filter(Boolean);
  if (words.length === 0) return true;
  const text = normalizeText(haystack);
  return words.every((w) => text.includes(w));
};

/**
 * בונה פרמטרים לשרת: רק טווח תאריכים מורחב + ראש צוות + סטטוס.
 * את השאר מסננים בדפדפן עם applyLogFilters.
 */
export const buildServerQuery = (filters) => {
  const query = {};
  if (filters.startDate) {
    query.startDate = moment(filters.startDate).subtract(1, 'day').format('YYYY-MM-DD');
  }
  if (filters.endDate) {
    query.endDate = moment(filters.endDate).add(1, 'day').format('YYYY-MM-DD');
  }
  if (filters.teamLeader) query.teamLeader = filters.teamLeader;
  if (filters.status) query.status = filters.status;
  return query;
};

export const applyLogFilters = (logs, filters) => {
  const list = Array.isArray(logs) ? logs : [];

  return list.filter((log) => {
    const localDay = moment(log.date).format('YYYY-MM-DD');
    if (filters.startDate && localDay < filters.startDate) return false;
    if (filters.endDate && localDay > filters.endDate) return false;

    if (filters.status && log.status !== filters.status) return false;

    if (filters.project && !matchesAllWords(getProjectName(log), filters.project)) {
      return false;
    }

    if (filters.employee && !matchesAllWords(getEmployees(log).join(' '), filters.employee)) {
      return false;
    }

    if (filters.searchTerm) {
      const haystack = [
        getProjectName(log),
        getTeamLeaderName(log),
        getEmployees(log).join(' '),
        log.workDescription,
      ].join(' ');
      if (!matchesAllWords(haystack, filters.searchTerm)) return false;
    }

    return true;
  });
};

export const sortLogs = (logs, sortBy) => {
  const copy = [...logs];
  switch (sortBy) {
    case 'date_asc':
      return copy.sort((a, b) => new Date(a.date) - new Date(b.date));
    case 'hours_desc':
      return copy.sort((a, b) => (Number(b.workHours) || 0) - (Number(a.workHours) || 0));
    case 'project':
      return copy.sort((a, b) => getProjectName(a).localeCompare(getProjectName(b), 'he'));
    case 'date_desc':
    default:
      return copy.sort((a, b) => new Date(b.date) - new Date(a.date));
  }
};

export const isDateRangeInvalid = (filters) =>
  Boolean(filters.startDate && filters.endDate && filters.startDate > filters.endDate);

export const sumHours = (logs) =>
  Math.round(logs.reduce((sum, l) => sum + (Number(l.workHours) || 0), 0) * 10) / 10;

export { getProjectName, getTeamLeaderName, getEmployees };
