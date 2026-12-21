import { describe, expect, it } from 'vitest';
import type { CartLine, Category } from '../engine';
import { isEligible, remainingUses } from '../engine/eligibility';
import { buildOptions } from '../engine/options';
import {
  evaluateAssignment,
  isBetter,
  search,
  type SearchInput,
  type SearchResult,
} from '../engine/search';
import { loadRules } from './helpers/loadRules';
import { mulberry32 } from './helpers/random';
import { testWallet } from './helpers/wallet';

const BASE_SEED = 20261221;
const RUNS = 300;
const CATEGORIES: Category[] = ['regular', 'event', 'alcohol'];

const rules = loadRules();

/** 시드 하나로 장바구니와 지갑 상태를 모두 만든다. */
function scenario(seed: number) {
  const random = mulberry32(seed);
  const pick = <T>(items: T[]) => items[Math.floor(random() * items.length)];
  const cart: CartLine[] = Array.from({ length: 1 + Math.floor(random() * 5) }, (_, i) => ({
    name: `품목${i + 1}`,
    category: pick(CATEGORIES),
    // 가끔 같은 금액 줄과 최소 금액 미만 줄이 나오게 한다.
    amount: random() < 0.4 ? pick([900, 3000, 5000]) : 100 + Math.floor(random() * 300) * 100,
  }));
  const wallet = testWallet({
    toss: {
      eligible: true,
      startDate: '2026-12-01',
      usedToday: random() < 0.3,
      accumulated: pick([0, 58500, 59900]),
    },
    cu: { activated: true, usedToday: random() < 0.3 },
  });
  const splitCost = pick([0, 100, 500]);
  const accrualValue = { 'toss-point': pick([0.5, 1]), 'cu-point': pick([0.8, 1]) };
  return { cart, wallet, splitCost, accrualValue };
}

/** 가지치기 없이 모든 배정을 계산한다. 테스트 전용 */
function bruteForce(input: SearchInput): SearchResult | undefined {
  const { cart, options, context } = input;
  const assignment = new Array<number>(cart.length).fill(0);
  let best: SearchResult | undefined;
  const visit = (i: number) => {
    if (i < cart.length) {
      options.forEach((_, o) => {
        assignment[i] = o;
        visit(i + 1);
      });
      return;
    }
    const uses = new Map<string, number>();
    for (const o of new Set(assignment)) {
      for (const rule of options[o]) uses.set(rule.id, (uses.get(rule.id) ?? 0) + 1);
    }
    const overUsed = options
      .flat()
      .some((r) => (uses.get(r.id) ?? 0) > remainingUses(r, context.wallet));
    if (overUsed) return;
    const candidate = evaluateAssignment(input, assignment);
    if (isBetter(candidate, best)) best = candidate;
  };
  visit(0);
  return best;
}

const summary = (r: SearchResult | undefined) =>
  r && {
    score: Math.round(r.score * 1000) / 1000,
    instant: r.instant,
    payments: r.payments.length,
  };

describe('분기한정과 전수 탐색 비교', () => {
  it(`무작위 장바구니 ${RUNS}개에서 결과가 같다`, () => {
    for (let i = 0; i < RUNS; i++) {
      const seed = BASE_SEED + i;
      const { cart, wallet, splitCost, accrualValue } = scenario(seed);
      const eligible = rules.filter((r) => isEligible(r, wallet, '2026-12-21'));
      const input: SearchInput = {
        cart,
        options: buildOptions(eligible),
        context: { wallet, accrualValue },
        splitCost,
      };

      const actual = summary(search(input));
      const expected = summary(bruteForce(input));
      expect(
        actual,
        `seed=${seed}\ncart=${JSON.stringify(cart)}\nsplitCost=${splitCost} ` +
          `accrualValue=${JSON.stringify(accrualValue)}\nwallet=${JSON.stringify(wallet)}\n` +
          `search=${JSON.stringify(actual)}\nbruteForce=${JSON.stringify(expected)}`,
      ).toEqual(expected);
    }
  });
});
