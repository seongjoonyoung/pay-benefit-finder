import { daysBetween } from './date';
import type { Rule, Wallet } from './types';

/** 오늘 남은 사용 횟수. 한도가 없으면 Infinity */
export function remainingUses(rule: Rule, wallet: Wallet): number {
  const { perDay } = rule.limits;
  if (perDay === null) return Infinity;
  return perDay - (wallet[rule.provider]?.usedToday ? 1 : 0);
}

/** 이 규칙으로 오늘 더 받을 수 있는 금액 한도 */
export function remainingAmount(rule: Rule, wallet: Wallet): number {
  const { maxPerDay, maxTotal } = rule.limits;
  const total = maxTotal === null ? Infinity : maxTotal - (wallet[rule.provider]?.accumulated ?? 0);
  return Math.max(0, Math.min(maxPerDay ?? Infinity, total));
}

export function isEligible(rule: Rule, wallet: Wallet, today: string): boolean {
  const state = wallet[rule.provider];
  if (!state) return false;

  const { from, to } = rule.valid;
  if ((from !== null && today < from) || (to !== null && today > to)) return false;

  const { periodDays } = rule.limits;
  if (periodDays !== null) {
    if (!state.startDate) return false;
    const elapsed = daysBetween(state.startDate, today);
    if (elapsed < 0 || elapsed >= periodDays) return false;
  }

  const { grade, variant, eligibility } = rule.requires;
  if (grade && !(state.grade !== undefined && grade.includes(state.grade))) return false;
  if (variant !== undefined && state.variant !== variant) return false;
  if (eligibility && !state.eligible) return false;
  if (rule.effect.some((e) => e.rate === 'wallet') && state.incentiveRate === undefined) {
    return false;
  }

  return remainingUses(rule, wallet) > 0 && remainingAmount(rule, wallet) > 0;
}
