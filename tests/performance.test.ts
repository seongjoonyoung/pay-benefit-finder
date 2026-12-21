import { describe, expect, it } from 'vitest';
import { findBestPayments, type CartLine, type Category } from '../engine';
import { loadRules } from './helpers/loadRules';
import { testWallet } from './helpers/wallet';

const LIMIT_MS = process.env.CI ? 300 : 100;
const WARMUP = 3;
const RUNS = 15;

const rules = loadRules();

const cartOf = (categories: Category[], amounts: number[]): CartLine[] =>
  amounts.map((amount, i) => ({
    name: `품목${i + 1}`,
    category: categories[i % categories.length],
    amount,
  }));

const distinct = [1100, 1300, 1700, 1900, 2300, 2900, 3100, 3700, 4100, 4300];

describe(`품목 10줄 계산 (중앙값 ${LIMIT_MS}ms 이내)`, () => {
  it.each([
    ['서로 다른 금액의 일반 10줄', cartOf(['regular'], distinct)],
    ['섞인 10줄', cartOf(['regular', 'event', 'alcohol'], distinct)],
    [
      '큰 금액 10줄',
      cartOf(
        ['regular', 'event'],
        distinct.map((a) => a * 10),
      ),
    ],
    ['같은 금액 10줄', cartOf(['regular'], new Array<number>(10).fill(3000))],
  ])('%s', (_name, cart) => {
    const run = () => findBestPayments(cart, testWallet(), rules, { today: '2026-12-21' });
    for (let i = 0; i < WARMUP; i++) run();

    const times = Array.from({ length: RUNS }, () => {
      const start = performance.now();
      run();
      return performance.now() - start;
    }).sort((a, b) => a - b);
    const median = times[Math.floor(RUNS / 2)];

    expect(
      median,
      `중앙값 ${median.toFixed(1)}ms (최소 ${times[0].toFixed(1)}, 최대 ${times[RUNS - 1].toFixed(1)}), 기준 ${LIMIT_MS}ms`,
    ).toBeLessThan(LIMIT_MS);
  });
});
