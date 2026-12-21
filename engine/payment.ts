import { remainingAmount } from './eligibility';
import type { Option } from './options';
import type { Effect } from '../schema/rule';
import type { Benefit, CartLine, Rule, Wallet } from './types';

export interface Context {
  wallet: Wallet;
  accrualValue: Record<string, number>;
}

export function appliesTo(rule: Rule, line: CartLine): boolean {
  return !rule.excludes.some((e) => e.category === line.category);
}

export function weightOf(effect: Effect, context: Context): number {
  return effect.as === 'instant' ? 1 : (context.accrualValue[effect.point!] ?? 1);
}

const PPM = 1_000_000;

const rank = (rule: Rule) => (rule.group === 'membership' ? 0 : 1);

/** percent 효과의 할인율을 백만분율 분수로 돌려준다 (부동소수점 오차 방지). */
export function ratio(rule: Rule, effect: Effect, wallet: Wallet): [number, number] {
  const rate = effect.rate === 'wallet' ? wallet[rule.provider]!.incentiveRate! : effect.rate!;
  const ppm = Math.round(rate * PPM);
  return effect.rateTransform === 'incentive' ? [ppm, PPM + ppm] : [ppm, PPM];
}

function effectAmount(rule: Rule, effect: Effect, base: number, wallet: Wallet): number {
  if (base <= 0) return 0;
  switch (effect.type) {
    case 'percent': {
      const [numerator, denominator] = ratio(rule, effect, wallet);
      return Math.floor((base * numerator) / denominator);
    }
    case 'per_unit':
      return Math.floor(base / effect.unit!) * effect.amount!;
    case 'fixed':
    case 'gift':
      return effect.amount!;
  }
}

/**
 * 결제 한 건의 혜택을 계산한다. membership을 먼저 적용한다.
 * used에는 앞선 결제에서 이미 받은 규칙별 금액을 넣는다(하루·누적 한도 공유).
 */
export function evaluatePayment(
  option: Option,
  lines: CartLine[],
  context: Context,
  used: Map<string, number>,
): Benefit[] {
  const ordered = [...option].sort((a, b) => rank(a) - rank(b));
  const benefits: Benefit[] = [];
  let discounted = 0;

  for (const rule of ordered) {
    const target = lines.reduce((sum, l) => (appliesTo(rule, l) ? sum + l.amount : sum), 0);
    if (target === 0 || target < (rule.requires.minAmount ?? 0)) continue;

    let left = remainingAmount(rule, context.wallet) - (used.get(rule.id) ?? 0);
    const benefit = { ruleId: rule.id, instant: 0, accrual: 0, value: 0 };
    // 같은 규칙의 afterInstant는 앞의 즉시 할인까지 뺀 금액이 기준이다.
    let ownInstant = 0;
    for (const effect of rule.effect) {
      const base = effect.base === 'afterInstant' ? target - discounted - ownInstant : target;
      const amount = Math.max(0, Math.min(effectAmount(rule, effect, base, context.wallet), left));
      left -= amount;
      benefit[effect.as] += amount;
      benefit.value += amount * weightOf(effect, context);
      if (effect.as === 'instant') ownInstant += amount;
    }
    discounted += ownInstant;
    if (benefit.instant + benefit.accrual > 0) benefits.push(benefit);
  }

  return benefits;
}
