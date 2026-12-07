/**
 * Returns YYYY-MM-DD in India Standard Time (Asia/Kolkata) so temple billing,
 * gate scanning, and reports agree regardless of database UTC offset.
 */
function getTempleDateString(date = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).format(date);
}

/**
 * Formats a PostgreSQL DATE value (string 'YYYY-MM-DD' or Date object) to 'YYYY-MM-DD'
 * without UTC day-shift.
 */
function formatDateOnly(val) {
  if (!val) return '';
  if (typeof val === 'string') return val.slice(0, 10);
  if (val instanceof Date) {
    const y = val.getFullYear();
    const m = String(val.getMonth() + 1).padStart(2, '0');
    const d = String(val.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return String(val).slice(0, 10);
}

module.exports = {
  getTempleDateString,
  formatDateOnly
};
