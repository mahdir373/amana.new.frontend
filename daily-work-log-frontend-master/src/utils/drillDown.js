import moment from 'moment';

// מעבר מגרף / כרטיס לדף "כל הדוחות" עם סינון מוכן מראש.
// דף כל הדוחות קורא את הסינון השמור מ-localStorage, ולכן כותבים אותו לשם לפני הניווט.
const KEY = 'manager_all_logs_filters';

export const openAllLogsWith = (navigate, partial) => {
  const base = {
    startDate: moment().subtract(30, 'days').format('YYYY-MM-DD'),
    endDate: moment().format('YYYY-MM-DD'),
    project: '',
    employee: '',
    teamLeader: '',
    status: '',
    searchTerm: '',
    sortBy: 'date_desc',
  };
  localStorage.setItem(KEY, JSON.stringify({ ...base, ...partial }));
  if (partial.teamLeader || partial.status || partial.project || partial.employee) {
    localStorage.setItem('manager_all_logs_filters_visible', 'true');
  }
  navigate('/all-logs');
};
