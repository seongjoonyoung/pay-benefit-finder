import type { Payment } from '../../engine/types';
import type { Category, Rule } from '../../schema/rule';

export const CATEGORY_LABEL: Record<Category, string> = {
  regular: '일반',
  event: '행사(1+1·2+1)',
  alcohol: '주류',
};

/** "2026-12-09" → "12월 9일" */
export function monthDay(date: string): string {
  const [, month, day] = date.split('-').map(Number);
  return `${month}월 ${day}일`;
}

export const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;

export const STATUS_LABEL: Record<Rule['status'], string> = {
  confirmed: '공식 확인',
  reported: '기사·사용자 확인',
  unverified: '추정',
};

/** "결제 1: 일반 4,000원 → T 바코드 + 경기지역화폐 카드로 결제". 실제 혜택이 있는 규칙만, 멤버십부터 적는다. */
export function paymentText(payment: Payment, index: number, rules: Rule[]): string {
  const applied = new Set(payment.benefits.map((b) => b.ruleId));
  const methods = rules
    .filter((r) => applied.has(r.id))
    .sort((a, b) => Number(b.group === 'membership') - Number(a.group === 'membership'))
    .map((r) => r.checkoutLabel ?? r.name ?? r.id);
  const items = payment.lines.map((l) => `${CATEGORY_LABEL[l.category]} ${won(l.amount)}`);
  return `결제 ${index + 1}: ${items.join(', ')} → ${methods.join(' + ') || '혜택 없음'}`;
}
