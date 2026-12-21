import type { Wallet } from '../../schema/wallet';

/** SPEC 8장 공통 가정. 값은 테스트용 가짜 값이다. */
export function testWallet(overrides: Wallet = {}): Wallet {
  return {
    skt: { grade: 'GOLD', variant: 'discount', usedToday: false },
    cu: { activated: true, usedToday: false },
    gg: { incentiveRate: 0.1 },
    toss: { eligible: true, startDate: '2026-12-01', usedToday: false, accumulated: 0 },
    kakaopay: { eligible: true },
    ...overrides,
  };
}

export const tossUsed = {
  toss: { eligible: true, startDate: '2026-12-01', usedToday: true, accumulated: 0 },
};
