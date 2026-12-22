import type { Rule } from '../../schema/rule';
import type { BenefitState } from '../../schema/wallet';
import { walletLabels, type ProviderLabels } from './walletLabels';

export const OTHER_GRADE = 'other';

export interface Choice {
  value: string;
  label: string;
}

export type Field =
  | { key: 'grade'; type: 'select'; label: string; options: Choice[] }
  | { key: 'variant'; type: 'radio'; label: string; options: Choice[] }
  | { key: 'activated' | 'eligible' | 'usedToday'; type: 'checkbox'; label: string }
  | { key: 'incentiveRate'; type: 'percent'; label: string }
  | { key: 'startDate'; type: 'date'; label: string }
  | { key: 'accumulated'; type: 'won'; label: string };

export interface ProviderFields {
  provider: string;
  title: string;
  fields: Field[];
}

function fieldsFor(rules: Rule[], labels: ProviderLabels): Field[] {
  const label = (key: keyof BenefitState, fallback: string) =>
    labels.fields?.[key]?.label ?? fallback;
  const choices = (key: 'grade' | 'variant', values: string[]): Choice[] => {
    const names = labels.fields?.[key]?.options ?? {};
    return [...new Set([...values, ...Object.keys(names)])].map((value) => ({
      value,
      label: names[value] ?? value,
    }));
  };

  const fields: Field[] = [];
  const grades = rules.flatMap((r) => r.requires.grade ?? []);
  if (grades.length > 0) {
    fields.push({
      key: 'grade',
      type: 'select',
      label: label('grade', '등급'),
      options: [...choices('grade', grades), { value: OTHER_GRADE, label: '그 외 등급' }],
    });
  }
  const variants = rules.flatMap((r) => r.requires.variant ?? []);
  if (variants.length > 0) {
    fields.push({
      key: 'variant',
      type: 'radio',
      label: label('variant', '유형'),
      options: choices('variant', variants),
    });
  }
  if (rules.some((r) => r.requires.activation)) {
    fields.push({ key: 'activated', type: 'checkbox', label: label('activated', '참여하기 누름') });
  }
  if (rules.some((r) => r.requires.eligibility)) {
    fields.push({ key: 'eligible', type: 'checkbox', label: label('eligible', '혜택 대상자') });
  }
  if (rules.some((r) => r.effect.some((e) => e.rate === 'wallet'))) {
    fields.push({
      key: 'incentiveRate',
      type: 'percent',
      label: label('incentiveRate', '충전 인센티브율(%)'),
    });
  }
  if (rules.some((r) => r.limits.periodDays !== null)) {
    fields.push({ key: 'startDate', type: 'date', label: label('startDate', '혜택 시작일') });
  }
  if (rules.some((r) => r.limits.maxTotal !== null)) {
    fields.push({
      key: 'accumulated',
      type: 'won',
      label: label('accumulated', '지금까지 받은 금액(원)'),
    });
  }
  if (rules.some((r) => r.limits.perDay !== null)) {
    fields.push({
      key: 'usedToday',
      type: 'checkbox',
      label: label('usedToday', '오늘 이미 사용함'),
    });
  }
  return fields;
}

/** 규칙이 요구하는 조건에서 지갑 입력칸을 만든다. */
export function deriveWalletFields(rules: Rule[], labels = walletLabels): ProviderFields[] {
  const providers = [...new Set(rules.map((r) => r.provider))];
  return providers.map((provider) => {
    const own = rules.filter((r) => r.provider === provider);
    const override = labels[provider] ?? {};
    return {
      provider,
      title: override.title ?? own[0].name ?? provider,
      fields: fieldsFor(own, override),
    };
  });
}
