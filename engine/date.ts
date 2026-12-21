// 날짜는 Asia/Seoul 기준 YYYY-MM-DD 문자열로 받는다. UTC로 계산해 실행 환경의 시간대를 타지 않는다.
const DAY = 86_400_000;

export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / DAY);
}
