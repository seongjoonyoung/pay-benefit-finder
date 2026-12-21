import { daysBetween } from './date';
import { isEligible } from './eligibility';
import { buildOptions } from './options';
import { search, type SearchResult } from './search';
import type { CartLine, Options, Plan, Result, Rule, Wallet } from './types';

export type * from './types';

const MAX_LINES = 10;
const STALE_DAYS = 30;
const CATEGORY_LABEL = { regular: '일반', event: '행사상품', alcohol: '주류' } as const;

const label = (rule: Rule) => rule.name ?? rule.id;

/** 결제법 순위를 계산한다. */
export function findBestPayments(
  cart: CartLine[],
  wallet: Wallet,
  rules: Rule[],
  options: Options,
): Result {
  if (cart.length > MAX_LINES) throw new RangeError(`품목은 ${MAX_LINES}줄까지입니다.`);
  if (cart.some((line) => !Number.isSafeInteger(line.amount) || line.amount <= 0)) {
    throw new RangeError('금액은 1원 이상의 정수여야 합니다.');
  }

  const { today, accrualValue = {}, splitCost = 100, store = 'cu' } = options;
  const context = { wallet, accrualValue };
  const eligible = rules.filter((r) => r.store.brand === store && isEligible(r, wallet, today));

  const run = (available: Rule[], differentFrom?: SearchResult) => {
    const choices = buildOptions(available);
    const signature = differentFrom?.payments.map((p) => p.ruleIds.join('+')).join('|');
    return search({
      cart,
      options: choices,
      context,
      splitCost,
      accept:
        signature === undefined
          ? undefined
          : (indexes) =>
              indexes.map((i) => choices[i].map((r) => r.id).join('+')).join('|') !== signature,
    });
  };

  const usedRules = (result: SearchResult) => {
    const ids = new Set(result.payments.flatMap((p) => p.benefits.map((b) => b.ruleId)));
    return eligible.filter((r) => ids.has(r.id));
  };

  const toPlan = (result: SearchResult): Plan => {
    const used = usedRules(result);
    const todos = used.flatMap((rule) => [
      ...(rule.requires.activation && !wallet[rule.provider]?.activated
        ? [`${label(rule)}: '참여하기' 누르기`]
        : []),
      ...(rule.requires.singleTender ? [`${label(rule)}: 다른 결제수단 섞지 않기`] : []),
    ]);
    return {
      payments: result.payments,
      instant: result.instant,
      accrual: result.accrual,
      total: result.instant + result.accrual,
      score: result.score,
      todos,
      dailyNotices: used
        .filter((r) => r.limits.perDay !== null)
        .map((r) => `오늘 ${label(r)} 1회를 사용해요`),
    };
  };

  const results: SearchResult[] = [];
  const first = run(eligible);
  if (first) {
    results.push(first);
    // 1순위가 하루 한도 혜택을 쓰면, 그 혜택을 남기는 대안을 2순위로 둔다.
    const daily = usedRules(first).filter((r) => r.limits.perDay !== null);
    const second =
      daily.length > 0 ? run(eligible.filter((r) => !daily.includes(r))) : run(eligible, first);
    if (second) results.push(second);
  }

  const inCart = new Set(cart.map((l) => l.category));
  const relevant = new Set(results.flatMap(usedRules));
  const needsCheck = eligible.flatMap((rule) => [
    ...(relevant.has(rule) ? rule.unverified.map((item) => `${label(rule)}: ${item}`) : []),
    ...rule.excludes
      .filter((e) => e.status !== 'confirmed' && inCart.has(e.category))
      .map((e) => `${label(rule)}: ${CATEGORY_LABEL[e.category]} 제외 여부`),
  ]);

  const potential = eligible.flatMap((rule) =>
    eligible
      .filter((other) => rule.stacksUnverified.includes(other.id))
      .map((other) => `${label(rule)} + ${label(other)}`),
  );

  const stale = eligible
    .filter((r) => daysBetween(r.verifiedAt, today) > STALE_DAYS)
    .map((r) => `${label(r)}: 다시 확인 필요`);

  return { plans: results.map(toPlan), needsCheck, stale, potential };
}
