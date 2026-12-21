const formatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Seoul',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Asia/Seoul 기준 날짜 (YYYY-MM-DD) */
export function seoulToday(now: Date = new Date()): string {
  return formatter.format(now);
}
