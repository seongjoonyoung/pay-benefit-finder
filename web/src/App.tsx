import { useEffect, useState, type KeyboardEvent } from 'react';
import type { CartLine, Plan } from '../../engine/types';
import type { Rule } from '../../schema/rule';
import type { Wallet } from '../../schema/wallet';
import { applyPayment } from './applyPayment';
import { CartEditor } from './components/CartEditor';
import { ResultView } from './components/ResultView';
import { WalletForm } from './components/WalletForm';
import { monthDay } from './format';
import { rules as defaultRules } from './rules';
import { isStaleCart, loadState, resetDaily, saveState, type StoredState } from './storage';
import { seoulToday } from './today';

const TABS = { wallet: '지갑', cart: '장바구니', result: '결과' } as const;
type Tab = keyof typeof TABS;
const TAB_IDS = Object.keys(TABS) as Tab[];

type Snapshot = Pick<StoredState, 'wallet' | 'cart'>;

/** 날짜가 바뀌었으면 오늘 사용 여부를 초기화한다. */
function rollOver(state: StoredState, today: string): StoredState {
  return state.walletDate === today
    ? state
    : { ...state, walletDate: today, wallet: resetDaily(state.wallet) };
}

export function App({ rules = defaultRules }: { rules?: Rule[] }) {
  const [state, setState] = useState(() => loadState(seoulToday()).state);
  const [tab, setTab] = useState<Tab>(() =>
    Object.keys(state.wallet).length === 0 ? 'wallet' : 'cart',
  );
  const [undo, setUndo] = useState<Snapshot | null>(null);
  const [message, setMessage] = useState('');

  useEffect(() => saveState(state), [state]);

  useEffect(() => {
    const check = () => {
      const today = seoulToday();
      if (today === state.walletDate) return;
      setState(rollOver(state, today));
      // 어제의 되돌리기를 적용하면 사용 여부가 다시 살아난다.
      setUndo(null);
      setMessage('');
    };
    document.addEventListener('visibilitychange', check);
    return () => document.removeEventListener('visibilitychange', check);
  }, [state]);

  const change = (patch: Partial<Snapshot>) => {
    setState({ ...state, ...patch });
    setUndo(null);
    setMessage('');
  };
  const setWallet = (wallet: Wallet) => change({ wallet });
  const setLines = (lines: CartLine[]) => change({ cart: { date: seoulToday(), lines } });

  const pay = (plan: Plan) => {
    const today = seoulToday();
    if (today !== state.walletDate) {
      setState(rollOver(state, today));
      setUndo(null);
      setMessage('날짜가 바뀌어 다시 계산했어요. 확인하고 다시 눌러 주세요.');
      return;
    }
    setUndo({ wallet: state.wallet, cart: state.cart });
    setMessage('결제를 지갑에 반영했어요.');
    setState({
      ...state,
      wallet: applyPayment(state.wallet, plan, rules),
      cart: { date: today, lines: [] },
    });
  };

  const revert = () => {
    if (!undo) return;
    const today = seoulToday();
    if (today === state.walletDate) change(undo);
    else {
      setState(rollOver(state, today));
      setUndo(null);
      setMessage('날짜가 바뀌어 되돌릴 수 없어요.');
    }
  };

  const moveTab = (event: KeyboardEvent) => {
    const step = { ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const next = TAB_IDS[(TAB_IDS.indexOf(tab) + step + TAB_IDS.length) % TAB_IDS.length];
    setTab(next);
    document.getElementById(`tab-${next}`)?.focus();
  };

  return (
    <main>
      <h1>CU 최적 결제법 찾기</h1>

      <div role="tablist" aria-label="화면" className="tabs" onKeyDown={moveTab}>
        {TAB_IDS.map((id) => (
          <button
            key={id}
            id={`tab-${id}`}
            type="button"
            role="tab"
            aria-selected={tab === id}
            aria-controls="panel"
            tabIndex={tab === id ? 0 : -1}
            onClick={() => setTab(id)}
          >
            {TABS[id]}
            {id === 'cart' && state.cart.lines.length > 0 && ` (${state.cart.lines.length})`}
          </button>
        ))}
      </div>

      {isStaleCart(state) && (
        <div role="alertdialog" aria-labelledby="stale-title" className="card notice">
          <p id="stale-title">{monthDay(state.cart.date)} 장바구니가 있어요. 비울까요?</p>
          <button type="button" onClick={() => setLines([])}>
            비우기
          </button>
          <button type="button" onClick={() => setLines(state.cart.lines)}>
            그대로 두기
          </button>
        </div>
      )}

      <div role="status" className="status">
        {message && <p>{message}</p>}
        {undo && (
          <button type="button" onClick={revert}>
            되돌리기
          </button>
        )}
      </div>

      <div role="tabpanel" id="panel" aria-labelledby={`tab-${tab}`}>
        {tab === 'wallet' && (
          <>
            {Object.keys(state.wallet).length === 0 && (
              <p>먼저 내 혜택을 설정하세요. 값은 이 기기에만 저장돼요.</p>
            )}
            <WalletForm rules={rules} wallet={state.wallet} onChange={setWallet} />
          </>
        )}
        {tab === 'cart' && (
          <>
            <CartEditor lines={state.cart.lines} onChange={setLines} />
            {state.cart.lines.length > 0 && (
              <button type="button" className="primary" onClick={() => setTab('result')}>
                결제법 보기
              </button>
            )}
          </>
        )}
        {tab === 'result' && (
          <ResultView
            rules={rules}
            wallet={state.wallet}
            lines={state.cart.lines}
            today={state.walletDate}
            onPay={pay}
          />
        )}
      </div>
    </main>
  );
}
