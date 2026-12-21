import { z } from 'zod';

const benefitStateSchema = z.strictObject({
  grade: z.string().optional(),
  variant: z.string().optional(),
  activated: z.boolean().optional(),
  usedToday: z.boolean().optional(),
  startDate: z.iso.date().optional(),
  /** 지금까지 받은 누적 금액(원) */
  accumulated: z.int().nonnegative().optional(),
  eligible: z.boolean().optional(),
  incentiveRate: z.number().min(0).max(1).optional(),
});

/** provider별 내 상태. 여기 없는 provider의 혜택은 보유하지 않은 것으로 본다. */
export const walletSchema = z.record(z.string(), benefitStateSchema);

export type BenefitState = z.infer<typeof benefitStateSchema>;
export type Wallet = z.infer<typeof walletSchema>;
