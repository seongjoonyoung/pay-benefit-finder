import { describe, expect, it } from 'vitest';
import { ruleSchema } from '../schema/rule';
import { validateRuleSet } from '../schema/ruleset';
import { loadRules } from './helpers/loadRules';

const base = {
  id: 'skt-cu-gold',
  provider: 'skt',
  group: 'membership',
  store: { brand: 'cu' },
  requires: { grade: ['VIP', 'GOLD'], minAmount: 1000, activation: false, singleTender: false },
  excludes: ['event', 'alcohol'],
  effect: { type: 'per_unit', unit: 1000, amount: 100, as: 'instant' },
  limits: { perDay: 1, maxPerDay: 20000, maxTotal: null, periodDays: null },
  stacksWith: ['gg-local-currency'],
  valid: { from: null, to: null },
  rounding: 'floor',
  status: 'confirmed',
  sources: ['https://sktmembership.tworld.co.kr/mps/pc-bff/benefitbrand/detail.do?brandId=146'],
  verifiedAt: '2026-12-21',
};

const local = {
  ...base,
  id: 'gg-local-currency',
  provider: 'gg',
  group: 'payment',
  requires: {},
  excludes: [],
  effect: {
    type: 'percent',
    rate: 'wallet',
    rateTransform: 'incentive',
    base: 'afterInstant',
    as: 'instant',
  },
  stacksWith: ['skt-cu-gold'],
  status: 'reported',
  sources: [],
};

const parse = (input: unknown) => ruleSchema.parse(input);

describe('ruleSchema', () => {
  it('SPEC 5장 예시를 받고 excludes와 effect를 정규화한다', () => {
    const rule = parse(base);
    expect(rule.excludes[0]).toEqual({ category: 'event', status: 'confirmed' });
    expect(rule.effect).toHaveLength(1);
  });

  it.each([
    ['필수 필드 누락', { ...base, provider: undefined }],
    ['잘못된 group', { ...base, group: 'card' }],
    ['잘못된 status', { ...base, status: 'maybe' }],
    ['소수 금액', { ...base, effect: { ...base.effect, amount: 100.5 } }],
    ['음수 한도', { ...base, limits: { ...base.limits, maxPerDay: -1 } }],
    ['잘못된 날짜 형식', { ...base, verifiedAt: '2026/12/21' }],
    ['없는 날짜', { ...base, verifiedAt: '2026-02-30' }],
    ['URL이 아닌 출처', { ...base, sources: ['사용자 확인'] }],
    ['출처 없는 confirmed', { ...base, sources: [] }],
    ['point 없는 적립', { ...base, effect: { type: 'percent', rate: 0.2, as: 'accrual' } }],
    ['rate 없는 percent', { ...base, effect: { type: 'percent', as: 'instant' } }],
    ['모르는 필드', { ...base, stackWith: [] }],
  ])('%s은 실패한다', (_name, input) => {
    expect(ruleSchema.safeParse(input).success).toBe(false);
  });
});

describe('checkoutLabel', () => {
  it('있으면 값을 유지한다', () => {
    expect(parse({ ...base, checkoutLabel: 'T 바코드' }).checkoutLabel).toBe('T 바코드');
  });

  it('없어도 통과한다', () => {
    expect(parse(base).checkoutLabel).toBeUndefined();
  });

  it('빈 문자열은 실패한다', () => {
    expect(ruleSchema.safeParse({ ...base, checkoutLabel: '' }).success).toBe(false);
  });
});

describe('validateRuleSet', () => {
  it('양쪽에 적힌 stacksWith는 통과한다', () => {
    expect(validateRuleSet([parse(base), parse(local)])).toEqual([]);
  });

  it('한쪽에만 있는 stacksWith는 두 id를 알려주며 실패한다', () => {
    const errors = validateRuleSet([parse(base), parse({ ...local, stacksWith: [] })]);
    expect(errors).toHaveLength(1);
    expect(errors[0]).toContain('skt-cu-gold');
    expect(errors[0]).toContain('gg-local-currency');
  });

  it.each([
    ['없는 id 참조', [parse(base)]],
    ['없는 stacksUnverified 참조', [parse({ ...base, stacksWith: [], stacksUnverified: ['x'] })]],
    ['중복 id', [parse({ ...base, stacksWith: [] }), parse({ ...base, stacksWith: [] })]],
    ['같은 그룹끼리 stacksWith', [parse(base), parse({ ...local, group: 'membership' as const })]],
  ])('%s는 실패한다', (_name, rules) => {
    expect(validateRuleSet(rules).length).toBeGreaterThan(0);
  });

  it('data/providers의 규칙은 모두 통과한다', () => {
    const rules = loadRules();
    expect(rules).toHaveLength(5);
    expect(validateRuleSet(rules)).toEqual([]);
  });
});
