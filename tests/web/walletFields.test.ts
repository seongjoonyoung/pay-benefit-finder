import { describe, expect, it } from 'vitest';
import { rules } from '../../web/src/rules';
import { deriveWalletFields } from '../../web/src/walletFields';

const keys = (input = rules) =>
  Object.fromEntries(
    deriveWalletFields(input).map((p) => [p.provider, p.fields.map((f) => f.key).sort()]),
  );

describe('deriveWalletFields', () => {
  it('규칙 조건에서 입력칸을 만든다', () => {
    expect(keys()).toEqual({
      cu: ['activated', 'usedToday'],
      gg: ['incentiveRate'],
      kakaopay: ['eligible'],
      skt: ['grade', 'usedToday', 'variant'],
      toss: ['accumulated', 'eligible', 'startDate', 'usedToday'],
    });
  });

  it('규칙이 바뀌면 코드 수정 없이 입력칸이 바뀐다', () => {
    const changed = rules.map((r) =>
      r.provider === 'kakaopay' ? { ...r, limits: { ...r.limits, perDay: 1 } } : r,
    );
    expect(keys(changed).kakaopay).toEqual(['eligible', 'usedToday']);
  });
});
