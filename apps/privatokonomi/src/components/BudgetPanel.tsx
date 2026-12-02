import type { Updater } from '../hooks/useFinance';
import { byCategory } from '../lib/budget';
import { EXPENSE_CATEGORIES, INCOME_CATEGORIES } from '../lib/defaults';
import { formatKr } from '../lib/format';
import type { Plan } from '../lib/plan';
import type { AppState } from '../lib/types';
import { BudgetEditor } from './BudgetEditor';
import { CategoryBars } from './CategoryBars';

interface Props {
  state: AppState;
  plan: Plan;
  update: Updater;
}

export function BudgetPanel({ state, plan, update }: Props) {
  const s = plan.summary;
  return (
    <div className="stack">
      <BudgetEditor title="Indtægter (efter skat)" items={state.incomes} categories={INCOME_CATEGORIES} onChange={(incomes) => update((d) => ({ ...d, incomes }))} />
      <BudgetEditor title="Faste og variable udgifter" items={state.expenses} categories={EXPENSE_CATEGORIES} onChange={(expenses) => update((d) => ({ ...d, expenses }))} />
      <section className="card">
        <h2>Udgifter fordelt på kategorier</h2>
        <CategoryBars data={byCategory(state.expenses)} total={s.expenses} />
        <dl className="summary-list">
          <dt>Indtægter</dt><dd>{formatKr(s.income)}</dd>
          <dt>Udgifter</dt><dd>−{formatKr(s.expenses)}</dd>
          <dt>Gældsydelser og gebyrer</dt><dd>−{formatKr(s.debtService)}</dd>
          <dt>Fast opsparing</dt><dd>−{formatKr(s.savingsDeposit)}</dd>
          <dt className="total">Rådighedsbeløb</dt>
          <dd className={s.surplus < 0 ? 'total negative' : 'total positive'}>{formatKr(s.surplus)}</dd>
        </dl>
      </section>
    </div>
  );
}
