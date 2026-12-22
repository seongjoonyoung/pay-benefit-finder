import { describe, expect, it } from 'vitest';
import { findBestPayments, type CartLine } from '../../engine';
import { applyPayment } from '../../web/src/applyPayment';
import { rules } from '../../web/src/rules';
import { testWallet } from '../helpers/wallet';

const cart: CartLine[] = [{ name: '일반', category: 'regular', amount: 5000 }];
const [first, second] = findBestPayments(cart, testWallet(), rules, { today: '2026-12-21' }).plans;

describe('applyPayment', () => {
  it('토스를 쓰면 오늘 사용 여부와 누적 적립이 바뀐다', () => {
    const wallet = testWallet();
    const next = applyPayment(wallet, first, rules);
    expect(next.toss).toMatchObject({ usedToday: true, accumulated: 1000 });
    expect(next.skt).toEqual(wallet.skt);
  });

  it('T+지역화폐는 T 사용 여부만 바꾼다', () => {
    const wallet = testWallet();
    const next = applyPayment(wallet, second, rules);
    expect(next).toEqual({ ...wallet, skt: { ...wallet.skt, usedToday: true } });
  });

  it('원래 지갑은 바꾸지 않는다', () => {
    const wallet = testWallet();
    applyPayment(wallet, first, rules);
    expect(wallet).toEqual(testWallet());
  });
});
