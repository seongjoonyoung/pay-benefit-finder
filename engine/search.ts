import { remainingAmount, remainingUses } from './eligibility';
import type { Option } from './options';
import { appliesTo, evaluatePayment, ratio, weightOf, type Context } from './payment';
import type { CartLine, Payment, Rule } from './types';

export interface SearchResult {
  payments: Payment[];
  /** 결제 순서와 같은 순서의 선택지 번호 */
  optionIndexes: number[];
  instant: number;
  accrual: number;
  score: number;
}

export interface SearchInput {
  cart: CartLine[];
  options: Option[];
  context: Context;
  splitCost: number;
  /** false를 돌려주는 선택지 구성은 결과에서 뺀다. */
  accept?: (optionIndexes: number[]) => boolean;
}

const EPSILON = 1e-6;

/** 점수가 같으면 즉시 할인이 큰 쪽, 그다음 결제 횟수가 적은 쪽 */
export function isBetter(a: SearchResult, b: SearchResult | undefined): boolean {
  if (!b) return true;
  if (Math.abs(a.score - b.score) > EPSILON) return a.score > b.score;
  if (a.instant !== b.instant) return a.instant > b.instant;
  return a.payments.length < b.payments.length;
}

/** 줄 배정(assignment[i] = 선택지 번호) 하나를 계산한다. */
export function evaluateAssignment(input: SearchInput, assignment: number[]): SearchResult {
  const { cart, options, context, splitCost } = input;
  const groups: CartLine[][] = options.map(() => []);
  assignment.forEach((option, line) => groups[option].push(cart[line]));

  const used = new Map<string, number>();
  const payments: Payment[] = [];
  const optionIndexes: number[] = [];
  let instant = 0;
  let accrual = 0;
  let value = 0;

  groups.forEach((lines, index) => {
    if (lines.length === 0) return;
    const benefits = evaluatePayment(options[index], lines, context, used);
    const payment: Payment = {
      lines,
      ruleIds: options[index].map((r) => r.id),
      benefits,
      instant: 0,
      accrual: 0,
    };
    for (const b of benefits) {
      used.set(b.ruleId, (used.get(b.ruleId) ?? 0) + b.instant + b.accrual);
      payment.instant += b.instant;
      payment.accrual += b.accrual;
      value += b.value;
    }
    instant += payment.instant;
    accrual += payment.accrual;
    payments.push(payment);
    optionIndexes.push(index);
  });

  const score = value - splitCost * Math.max(0, payments.length - 1);
  return { payments, optionIndexes, instant, accrual, score };
}

/** 규칙이 금액 1원당 줄 수 있는 가치의 상한 */
function linearRate(rule: Rule, context: Context): number {
  let sum = 0;
  for (const effect of rule.effect) {
    if (effect.type === 'percent') {
      const [numerator, denominator] = ratio(rule, effect, context.wallet);
      sum += (numerator / denominator) * weightOf(effect, context);
    } else if (effect.type === 'per_unit') {
      sum += (effect.amount! / effect.unit!) * weightOf(effect, context);
    }
  }
  return sum;
}

/** 금액과 무관한 효과(fixed, gift)의 가치 */
function flatValue(rule: Rule, context: Context): number {
  return rule.effect.reduce(
    (sum, e) =>
      e.type === 'fixed' || e.type === 'gift' ? sum + e.amount! * weightOf(e, context) : sum,
    0,
  );
}

/** 선택지의 가치 한도. 한도 없는 규칙이 하나라도 있으면 Infinity */
function valueCap(option: Option, context: Context): number {
  if (option.length === 0) return 0;
  return option.reduce((sum, rule) => {
    const weight = Math.max(...rule.effect.map((e) => weightOf(e, context)));
    const amount = remainingAmount(rule, context.wallet);
    return sum + (amount === Infinity ? Infinity : amount * weight);
  }, 0);
}

/**
 * 모든 줄 배정 중 가장 좋은 것을 분기한정으로 찾는다.
 * 상한: 지금까지의 선형 가치 + 남은 줄의 (한도 없는 선택지 최대율) + 한도 있는 선택지의 추가분(남은 한도까지).
 */
export function search(input: SearchInput): SearchResult | undefined {
  const { options, context, splitCost, accept } = input;
  // 큰 금액부터 배정하고, 같은 (종류, 금액) 줄은 이어 놓는다.
  const cart = [...input.cart].sort(
    (a, b) => b.amount - a.amount || a.category.localeCompare(b.category),
  );
  const sorted = { ...input, cart };
  const n = cart.length;

  const rates = cart.map((line) =>
    options.map((option) =>
      option.reduce(
        (sum, rule) => (appliesTo(rule, line) ? sum + linearRate(rule, context) : sum),
        0,
      ),
    ),
  );
  const caps = options.map((option) => valueCap(option, context));
  const flat = options.flat().reduce((sum, rule) => sum + flatValue(rule, context), 0);

  // suffix[i]: i번째 줄부터의 합
  const freeSuffix = new Array<number>(n + 1).fill(0);
  const extraSuffix = Array.from({ length: n + 1 }, () => options.map(() => 0));
  for (let i = n - 1; i >= 0; i--) {
    const free = Math.max(0, ...rates[i].filter((_, o) => caps[o] === Infinity));
    freeSuffix[i] = freeSuffix[i + 1] + free * cart[i].amount;
    options.forEach((_, o) => {
      const extra = caps[o] === Infinity ? 0 : Math.max(0, rates[i][o] - free) * cart[i].amount;
      extraSuffix[i][o] = extraSuffix[i + 1][o] + extra;
    });
  }

  const linear = options.map(() => 0);
  const lineCount = options.map(() => 0);
  const uses = new Map<string, number>();
  const assignment = new Array<number>(n).fill(0);
  let opened = 0;
  let best: SearchResult | undefined;

  const bound = (next: number): number => {
    let sum = freeSuffix[next] + flat - splitCost * Math.max(0, opened - 1);
    for (let o = 0; o < options.length; o++) {
      const current = Math.min(linear[o], caps[o]);
      sum += current;
      if (caps[o] !== Infinity) sum += Math.min(caps[o] - current, extraSuffix[next][o]);
    }
    return sum;
  };

  // 유망한 선택지부터 시도해야 가지치기가 빨리 걸린다.
  const order = rates.map((row) => options.map((_, o) => o).sort((a, b) => row[b] - row[a]));

  const visit = (i: number) => {
    if (i === n) {
      const candidate = evaluateAssignment(sorted, assignment);
      if (accept && !accept(candidate.optionIndexes)) return;
      if (isBetter(candidate, best)) best = candidate;
      return;
    }
    const line = cart[i];
    const previous = cart[i - 1];
    const same = previous?.amount === line.amount && previous.category === line.category;
    const minOption = same ? assignment[i - 1] : 0;

    for (const o of order[i]) {
      if (o < minOption) continue;
      const opening = lineCount[o] === 0;
      if (opening) {
        const exhausted = options[o].some(
          (r) => (uses.get(r.id) ?? 0) >= remainingUses(r, context.wallet),
        );
        if (exhausted) continue;
        for (const r of options[o]) uses.set(r.id, (uses.get(r.id) ?? 0) + 1);
        opened++;
      }
      lineCount[o]++;
      const added = rates[i][o] * line.amount;
      linear[o] += added;
      assignment[i] = o;

      if (!best || bound(i + 1) >= best.score - EPSILON) visit(i + 1);

      linear[o] -= added;
      lineCount[o]--;
      if (opening) {
        for (const r of options[o]) uses.set(r.id, uses.get(r.id)! - 1);
        opened--;
      }
    }
  };

  if (n > 0) visit(0);
  return best;
}
