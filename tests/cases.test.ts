import { describe, expect, it } from 'vitest';
import { findBestPayments, type CartLine, type Plan } from '../engine';
import { loadRules } from './helpers/loadRules';
import { testWallet, tossUsed } from './helpers/wallet';

const rules = loadRules();
const today = '2026-12-21';

const regular = (amount: number): CartLine => ({
  name: `일반 ${amount}`,
  category: 'regular',
  amount,
});
const event = (amount: number): CartLine => ({ name: `행사 ${amount}`, category: 'event', amount });
const alcohol = (amount: number): CartLine => ({
  name: `주류 ${amount}`,
  category: 'alcohol',
  amount,
});

const TOSS = 'toss-cu';
const LOCAL = 'gg-local-currency';
const T_LOCAL = 'gg-local-currency+skt-cu-gold';
const OO = 'cu-oo';

/** 결제 건마다 "규칙 조합: 금액들" 문자열로 만든다. */
function summarize(plan: Plan): string[] {
  return plan.payments
    .map((payment) => {
      const amounts = payment.lines.map((line) => `${line.category}${line.amount}`).sort();
      return `${[...payment.ruleIds].sort().join('+')}: ${amounts.join(',')}`;
    })
    .sort();
}

const mixed = [regular(5000), event(3000), alcohol(8000)];

describe('SPEC 8장', () => {
  it.each([
    [1, {}, today, [regular(5000)], [`${TOSS}: regular5000`], 1000],
    [2, {}, today, [event(3000)], [`${TOSS}: event3000`], 600],
    [3, {}, today, [alcohol(8000)], [`${LOCAL}: alcohol8000`], 727],
    [4, {}, today, mixed, [`${LOCAL}: alcohol8000`, `${TOSS}: event3000,regular5000`], 2327],
    [5, tossUsed, today, mixed, [`${T_LOCAL}: alcohol8000,event3000,regular5000`], 1909],
    [6, tossUsed, today, [regular(900)], [`${OO}: regular900`], 87],
    [
      7,
      {},
      today,
      [regular(4000), regular(4000), event(6000)],
      [`${T_LOCAL}: regular4000`, `${TOSS}: event6000,regular4000`],
      2727,
    ],
    [8, {}, '2027-01-05', [regular(5000)], [`${T_LOCAL}: regular5000`], 909],
  ])('%i번', (_no, overrides, date, cart, payments, total) => {
    const [best] = findBestPayments(cart, testWallet(overrides), rules, { today: date }).plans;
    expect(summarize(best)).toEqual(payments);
    expect(best.total).toBe(total);
  });

  it('1번: 2순위는 T+지역화폐 909이고, 토스 1회 사용을 알려준다', () => {
    const { plans } = findBestPayments([regular(5000)], testWallet(), rules, { today });
    expect(plans[0].dailyNotices).toEqual(['오늘 토스 1회를 사용해요']);
    expect(summarize(plans[1])).toEqual([`${T_LOCAL}: regular5000`]);
    expect(plans[1].total).toBe(909);
  });
});

describe('옵션과 안내', () => {
  const best = (cart: CartLine[], options = {}, wallet = testWallet()) =>
    findBestPayments(cart, wallet, rules, { today, ...options }).plans[0];

  it('포인트 적립가치를 낮추면 순위가 바뀐다', () => {
    const plan = best([regular(5000)], { accrualValue: { 'toss-point': 0.5 } });
    expect(summarize(plan)).toEqual([`${T_LOCAL}: regular5000`]);
  });

  it('참여하기를 안 눌렀으면 할 일로 알려준다', () => {
    const wallet = testWallet({ ...tossUsed, cu: { activated: false } });
    const plan = best([regular(900)], {}, wallet);
    expect(plan.todos).toContain("오!오!혜택: '참여하기' 누르기");
    expect(plan.todos).toContain('오!오!혜택: 다른 결제수단 섞지 않기');
  });

  it('미확인 제외 때문에 빠진 혜택은 확인 필요로 알려준다', () => {
    const { needsCheck } = findBestPayments([alcohol(8000)], testWallet(), rules, { today });
    expect(needsCheck).toContain('토스: 주류 제외 여부');
  });

  it('확인되면 중복될 수 있는 조합은 안내만 한다', () => {
    const result = findBestPayments([regular(5000)], testWallet(), rules, { today });
    expect(result.potential).toContain('토스 + T멤버십');
    expect(result.plans[0].total).toBe(1000);
  });

  it('확인일이 30일 넘으면 다시 확인 필요를 붙인다', () => {
    const fresh = findBestPayments([regular(5000)], testWallet(), rules, { today: '2027-01-20' });
    expect(fresh.stale).toEqual([]);
    const old = findBestPayments([regular(5000)], testWallet(), rules, { today: '2027-01-21' });
    expect(old.stale).toContain('T멤버십: 다시 확인 필요');
  });

  it('누적 한도가 남은 만큼만 적립한다', () => {
    const wallet = { toss: { eligible: true, startDate: '2026-12-01', accumulated: 59500 } };
    expect(best([event(8000)], {}, wallet).total).toBe(500);
  });

  it('지역화폐 인센티브가 낮으면 T+굿딜이 1순위다', () => {
    const wallet = testWallet({
      ...tossUsed,
      cu: { usedToday: true },
      gg: { incentiveRate: 0.05 },
    });
    const plan = best([regular(5000)], {}, wallet);
    expect(summarize(plan)).toEqual(['kakaopay-gooddeal+skt-cu-gold: regular5000']);
    // T 500 + floor(4500 × 6%) 270
    expect(plan.total).toBe(770);
  });

  it('굿딜은 행사상품과 주류에 적용되고, 주류는 확인 필요를 붙인다', () => {
    const wallet = { kakaopay: { eligible: true } };
    const result = findBestPayments([event(3000), alcohol(8000)], wallet, rules, { today });
    expect(result.plans[0].total).toBe(660);
    expect(result.needsCheck).toContain('카카오페이 굿딜: 주류 적용 여부');
  });

  it('빈 장바구니는 결과가 없고, 11줄은 거절한다', () => {
    expect(findBestPayments([], testWallet(), rules, { today }).plans).toEqual([]);
    const many = Array.from({ length: 11 }, () => regular(1000));
    expect(() => findBestPayments(many, testWallet(), rules, { today })).toThrow();
  });
});
