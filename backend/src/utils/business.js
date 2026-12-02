export function isBusinessHours(date = new Date()) {
  const hour = date.getHours();
  const minute = date.getMinutes();
  const time = hour * 60 + minute;
  return time >= 7 * 60 && time < 17 * 60;
}

export function dateKey(date = new Date()) {
  const y = String(date.getFullYear()).slice(-2);
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return { y, m, d, sqlDate: `${date.getFullYear()}-${m}-${d}` };
}
