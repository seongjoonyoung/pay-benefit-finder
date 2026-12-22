import { useId, useMemo, type ReactNode } from 'react';
import { findBestPayments } from '../../../engine';
import type { CartLine, Payment, Plan } from '../../../engine/types';
import type { Rule } from '../../../schema/rule';
import type { Wallet } from '../../../schema/wallet';
import { paymentText, STATUS_LABEL, won } from '../format';
import { walletHints } from '../walletHints';

function Section({ title, children }: { title: string; children: ReactNode }) {
  const id = useId();
  return (
    <section className="card" aria-labelledby={id}>
      <h2 id={id}>{title}</h2>
      {children}
    </section>
  );
}

function Notes({ title, items }: { title: string; items: string[] }) {
  if (items.length === 0) return null;
  return (
    <Section title={title}>
      <ul>
        {items.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </ul>
    </Section>
  );
}

function PlanCard({
  title,
  plan,
  rules,
  onPay,
}: {
  title: string;
  plan: Plan;
  rules: Rule[];
  onPay: (plan: Plan) => void;
}) {
  const key = (payment: Payment, index: number) => `${index}-${payment.ruleIds.join('+')}`;
  return (
    <Section title={title}>
      <ol className="payments">
        {plan.payments.map((payment, index) => (
          <li key={key(payment, index)}>{paymentText(payment, index, rules)}</li>
        ))}
      </ol>
      <p className="total">총이득 {won(plan.total)}</p>
      <p>
        즉시할인 {won(plan.instant)} · 적립 {won(plan.accrual)}
      </p>
      {plan.todos.length > 0 && (
        <>
          <h3>미리 할 일</h3>
          <ul>
            {plan.todos.map((todo) => (
              <li key={todo}>{todo}</li>
            ))}
          </ul>
        </>
      )}
      {plan.dailyNotices.map((notice) => (
        <p key={notice}>{notice}</p>
      ))}
      <button
        type="button"
        className="pay"
        aria-label={`${title} 방법으로 결제함`}
        onClick={() => onPay(plan)}
      >
        이 방법으로 결제함
      </button>
    </Section>
  );
}

interface Props {
  rules: Rule[];
  wallet: Wallet;
  lines: CartLine[];
  today: string;
  onPay: (plan: Plan) => void;
}

export function ResultView({ rules, wallet, lines, today, onPay }: Props) {
  const result = useMemo(
    () => (lines.length > 0 ? findBestPayments(lines, wallet, rules, { today }) : null),
    [rules, wallet, lines, today],
  );

  if (!result) return <p>장바구니에 품목을 넣으면 결제법을 알려드려요.</p>;

  const usedIds = new Set(
    result.plans.flatMap((p) => p.payments.flatMap((x) => x.benefits.map((b) => b.ruleId))),
  );
  const used = rules.filter((r) => usedIds.has(r.id));

  return (
    <>
      {used.length === 0 && <p>받을 수 있는 혜택이 없어요. 지갑 설정을 확인하세요.</p>}
      {result.plans.map((plan, index) => (
        <PlanCard key={index} title={`${index + 1}순위`} plan={plan} rules={rules} onPay={onPay} />
      ))}
      <Notes
        title="확인 필요"
        items={[...result.needsCheck, ...walletHints(rules, wallet, lines)]}
      />
      <Notes title="다시 확인 필요" items={result.stale} />
      <Notes title="확인되면 더 받을 수 있는 조합" items={result.potential} />
      {used.length > 0 && (
        <Section title="규칙별 확인일">
          <ul>
            {used.map((rule) => (
              <li key={rule.id}>
                {rule.name ?? rule.id} · {STATUS_LABEL[rule.status]} · {rule.verifiedAt} 확인
                {rule.sources.map((source, i) => (
                  <a key={source} href={source} target="_blank" rel="noreferrer">
                    {rule.name ?? rule.id} 출처 {i + 1}
                  </a>
                ))}
              </li>
            ))}
          </ul>
        </Section>
      )}
    </>
  );
}
