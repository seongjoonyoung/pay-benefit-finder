import { ruleSchema } from '../../schema/rule';

/** 확장 시험용 가짜 규칙. 실제 KT 혜택이 아니며 data/에 넣지 않는다. */
export const fakeKtRule = ruleSchema.parse({
  id: 'kt-test',
  provider: 'kt',
  group: 'membership',
  store: { brand: 'cu' },
  requires: { grade: ['VVIP'], activation: true },
  excludes: [],
  effect: { type: 'fixed', amount: 100, as: 'instant' },
  limits: { perDay: 1, maxPerDay: null, maxTotal: null, periodDays: null },
  stacksWith: [],
  valid: { from: null, to: null },
  rounding: 'floor',
  status: 'unverified',
  sources: [],
  verifiedAt: '2026-12-21',
});
