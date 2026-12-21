import type { Category } from '../../schema/rule';

export const CATEGORY_LABEL: Record<Category, string> = {
  regular: '일반',
  event: '행사(1+1·2+1)',
  alcohol: '주류',
};

export const won = (amount: number) => `${amount.toLocaleString('ko-KR')}원`;
