import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import type { CartLine } from '../../engine/types';
import type { Wallet } from '../../schema/wallet';
import { ResultView } from '../../web/src/components/ResultView';
import { rules } from '../../web/src/rules';
import { testWallet, tossUsed } from '../helpers/wallet';

const regular: CartLine = { name: '일반', category: 'regular', amount: 5000 };
const event: CartLine = { name: '행사', category: 'event', amount: 3000 };
const alcohol: CartLine = { name: '주류', category: 'alcohol', amount: 8000 };

function show(lines: CartLine[], wallet: Wallet = testWallet(), today = '2026-12-21') {
  render(<ResultView rules={rules} wallet={wallet} lines={lines} today={today} onPay={() => {}} />);
}

const plan = (name: string) => within(screen.getByRole('region', { name }));

describe('ResultView', () => {
  it('1순위와 2순위를 계산대 문구와 총이득으로 보여준다', () => {
    show([regular]);

    const first = plan('1순위');
    expect(
      first.getByText('결제 1: 일반 5,000원 → 토스 페이스페이(얼굴 결제)'),
    ).toBeInTheDocument();
    expect(first.getByText('총이득 1,000원')).toBeInTheDocument();
    expect(first.getByText('즉시할인 0원 · 적립 1,000원')).toBeInTheDocument();
    expect(first.getByText('오늘 토스 1회를 사용해요')).toBeInTheDocument();

    const second = plan('2순위');
    expect(
      second.getByText('결제 1: 일반 5,000원 → T 바코드 + 경기지역화폐 카드로 결제'),
    ).toBeInTheDocument();
    expect(second.getByText('총이득 909원')).toBeInTheDocument();
    expect(second.getByText('즉시할인 909원 · 적립 0원')).toBeInTheDocument();
  });

  it('확인 필요, 확인되면 더 받는 조합, 규칙별 확인일을 보여준다', () => {
    show([regular]);
    expect(plan('확인 필요').getByText('토스: 종료일')).toBeInTheDocument();
    expect(plan('확인되면 더 받을 수 있는 조합').getByText('토스 + T멤버십')).toBeInTheDocument();
    const dates = plan('규칙별 확인일');
    expect(dates.getByText(/토스 · 기사·사용자 확인 · 2026-12-21 확인/)).toBeInTheDocument();
    expect(dates.getByRole('link', { name: '토스 출처 1' })).toHaveAttribute(
      'href',
      expect.stringContaining('enewstoday'),
    );
  });

  it('확인일이 30일 넘으면 다시 확인 필요를 보여준다', () => {
    show([regular], testWallet(), '2027-02-01');
    expect(plan('다시 확인 필요').getByText('T멤버십: 다시 확인 필요')).toBeInTheDocument();
  });

  it('나눠 결제는 결제 순서대로 번호를 붙인다', () => {
    show([regular, event, alcohol]);
    const items = plan('1순위').getAllByText(/^결제 \d:/);
    expect(items.map((i) => i.textContent?.slice(0, 5))).toEqual(['결제 1:', '결제 2:']);
  });

  it('혜택이 0원인 멤버십은 안내하지 않는다', () => {
    show([alcohol], testWallet(tossUsed));
    expect(
      plan('1순위').getByText('결제 1: 주류 8,000원 → 경기지역화폐 카드로 결제'),
    ).toBeInTheDocument();
  });

  it('미리 할 일을 보여준다', () => {
    show([{ ...regular, amount: 900 }], testWallet({ ...tossUsed, cu: {} }));
    const first = plan('1순위');
    expect(first.getByText("오!오!혜택: '참여하기' 누르기")).toBeInTheDocument();
    expect(first.getByText('오!오!혜택: 다른 결제수단 섞지 않기')).toBeInTheDocument();
  });

  it('장바구니가 비면 안내한다', () => {
    show([]);
    expect(screen.getByText(/장바구니에 품목을 넣으면/)).toBeInTheDocument();
  });

  describe('T 유형·등급 안내', () => {
    const hint = 'T 유형·등급을 설정하면 일반 상품에서 더 받을 수 있어요';
    const withSkt = (skt: Wallet[string]) => testWallet({ skt });

    it.each([
      ['유형이 모름', { grade: 'GOLD', usedToday: false }],
      ['등급이 없음', { variant: 'discount', usedToday: false }],
      ['둘 다 없음', {}],
    ])('%s이면 확인 필요에 보여준다', (_name, skt) => {
      show([regular], withSkt(skt));
      expect(plan('확인 필요').getByText(hint)).toBeInTheDocument();
    });

    it('유형과 등급이 모두 있으면 보여주지 않는다', () => {
      show([regular]);
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
    });

    it('"그 외 등급"처럼 직접 고른 값이면 보여주지 않는다', () => {
      show([regular], withSkt({ grade: 'other', variant: 'accrual' }));
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
    });

    it('T멤버십을 지갑에 넣지 않았으면 보여주지 않는다', () => {
      const wallet = testWallet();
      delete wallet.skt;
      show([regular], wallet);
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
    });

    it('일반 상품이 없으면 보여주지 않는다', () => {
      show([event, alcohol], withSkt({}));
      expect(screen.queryByText(hint)).not.toBeInTheDocument();
    });

    it('엔진의 확인 필요가 없어도 이 안내만으로 영역이 생긴다', () => {
      show([regular], withSkt({}));
      expect(plan('확인 필요').getByText(hint)).toBeInTheDocument();
    });
  });
});
