import type { BenefitState } from '../../schema/wallet';

export interface ProviderLabels {
  title?: string;
  fields?: Partial<
    Record<keyof BenefitState, { label?: string; options?: Record<string, string> }>
  >;
}

/**
 * 표시 문구 덮어쓰기. 입력칸이 생길지는 규칙 데이터가 정한다.
 * options에는 규칙에 없는 선택지(예: 적립형)를 덧붙일 수 있다.
 */
export const walletLabels: Record<string, ProviderLabels> = {
  skt: {
    title: 'T멤버십',
    fields: { variant: { options: { discount: '할인형', accrual: '적립형' } } },
  },
  cu: { title: '오!오!혜택' },
  gg: { title: '경기지역화폐' },
  toss: { title: '토스' },
  kakaopay: { title: '카카오페이 굿딜', fields: { eligible: { label: '대학생 굿딜 대상' } } },
};
