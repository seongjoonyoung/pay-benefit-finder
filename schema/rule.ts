import { z } from 'zod';

export const categorySchema = z.enum(['regular', 'event', 'alcohol']);
export const statusSchema = z.enum(['confirmed', 'reported', 'unverified']);

const won = z.int().nonnegative();
const date = z.iso.date();

// 문자열만 쓰면 확인된 제외로 본다.
const excludeSchema = z.union([
  categorySchema.transform((category) => ({ category, status: 'confirmed' as const })),
  z.strictObject({ category: categorySchema, status: statusSchema }),
]);

const effectSchema = z
  .strictObject({
    type: z.enum(['percent', 'per_unit', 'fixed', 'gift']),
    as: z.enum(['instant', 'accrual']),
    rate: z.union([z.number().min(0).max(1), z.literal('wallet')]).optional(),
    /** incentive: 충전 인센티브율 i를 실질 할인율 i/(1+i)로 바꾼다. */
    rateTransform: z.literal('incentive').optional(),
    unit: z.int().positive().optional(),
    amount: won.optional(),
    base: z.enum(['target', 'afterInstant']).default('target'),
    point: z.string().min(1).optional(),
  })
  .superRefine((effect, ctx) => {
    const required = {
      percent: ['rate'],
      per_unit: ['unit', 'amount'],
      fixed: ['amount'],
      gift: ['amount'],
    } as const;
    for (const key of required[effect.type]) {
      if (effect[key] === undefined) {
        ctx.addIssue({ code: 'custom', path: [key], message: `${effect.type}에는 ${key} 필요` });
      }
    }
    if (effect.as === 'accrual' && effect.point === undefined) {
      ctx.addIssue({ code: 'custom', path: ['point'], message: '적립에는 point 필요' });
    }
  });

export const ruleSchema = z
  .strictObject({
    id: z.string().min(1),
    name: z.string().min(1).optional(),
    /** 계산대에서 내밀 결제수단·바코드 이름. 화면 표시에만 쓴다. */
    checkoutLabel: z.string().min(1).optional(),
    provider: z.string().min(1),
    group: z.enum(['membership', 'payment']),
    store: z.strictObject({ brand: z.string().min(1) }),
    requires: z.strictObject({
      grade: z.array(z.string().min(1)).optional(),
      variant: z.string().min(1).optional(),
      minAmount: won.optional(),
      activation: z.boolean().optional(),
      singleTender: z.boolean().optional(),
      eligibility: z.boolean().optional(),
    }),
    excludes: z.array(excludeSchema),
    excludeNotes: z.string().optional(),
    effect: z
      .union([effectSchema.transform((effect) => [effect]), z.array(effectSchema).min(1)])
      .describe('객체 하나 또는 배열'),
    limits: z.strictObject({
      perDay: z.int().positive().nullable(),
      maxPerDay: won.nullable(),
      maxTotal: won.nullable(),
      periodDays: z.int().positive().nullable(),
    }),
    stacksWith: z.array(z.string()),
    stacksUnverified: z.array(z.string()).default([]),
    valid: z.strictObject({ from: date.nullable(), to: date.nullable() }),
    rounding: z.literal('floor'),
    status: statusSchema,
    sources: z.array(z.url()),
    verifiedAt: date,
    unverified: z.array(z.string()).default([]),
  })
  .superRefine((rule, ctx) => {
    if (rule.status === 'confirmed' && rule.sources.length === 0) {
      ctx.addIssue({ code: 'custom', path: ['sources'], message: 'confirmed에는 출처 필요' });
    }
  });

export type Rule = z.output<typeof ruleSchema>;
export type Effect = Rule['effect'][number];
export type Category = z.infer<typeof categorySchema>;
