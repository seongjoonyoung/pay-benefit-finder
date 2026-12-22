import type { BenefitState } from '../../schema/wallet';

export interface ProviderLabels {
  title?: string;
  /** 등급·유형을 안 정했을 때 결과의 '확인 필요'에 보일 안내 */
  unsetHint?: string;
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
    unsetHint: 'T 유형·등급을 설정하면 일반 상품에서 더 받을 수 있어요',
    fields: { variant: { options: { discount: '할인형', accrual: '적립형' } } },
  },
  cu: { title: '오!오!혜택' },
  gg: { title: '경기지역화폐' },
  toss: { title: '토스' },
  kakaopay: { title: '카카오페이 굿딜', fields: { eligible: { label: '대학생 굿딜 대상' } } },
};
