import { useState } from 'react';
import { BudgetPanel } from './components/BudgetPanel';
import { DebtPanel } from './components/DebtPanel';
import { OverviewPanel } from './components/OverviewPanel';
import { PayoffPanel } from './components/PayoffPanel';
import { SavingsPanel } from './components/SavingsPanel';
import { SaveStatus } from './components/SaveStatus';
import { SettingsPanel } from './components/SettingsPanel';
import { Tabs, type TabDef } from './components/Tabs';
import { useFinance } from './hooks/useFinance';
import { useTheme } from './hooks/useTheme';

const THEME_LABELS = { auto: 'Tema: automatisk', light: 'Tema: lyst', dark: 'Tema: mørkt' } as const;

const TABS: TabDef[] = [
  { id: 'overview', label: 'Oversigt' },
  { id: 'budget', label: 'Budget' },
  { id: 'debt', label: 'Gæld' },
  { id: 'payoff', label: 'Afvikling' },
  { id: 'savings', label: 'Opsparing' },
  { id: 'settings', label: 'Indstillinger' },
];

export default function App() {
  const { state, update, replace, reset, plan, status } = useFinance();
  const [tab, setTab] = useState(TABS[0].id);
  const { theme, cycle } = useTheme();

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>Privatøkonomi</h1>
          <p className="muted">Budget, gæld og afvikling – med justerbare parametre</p>
          <SaveStatus status={status} />
        </div>
        <button type="button" className="theme-toggle" onClick={cycle} aria-label="Skift tema">
          {THEME_LABELS[theme]}
        </button>
      </header>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <main>
        {tab === 'overview' && <OverviewPanel state={state} plan={plan} onNavigate={setTab} />}
        {tab === 'budget' && <BudgetPanel state={state} plan={plan} update={update} />}
        {tab === 'debt' && <DebtPanel state={state} plan={plan} update={update} />}
        {tab === 'payoff' && <PayoffPanel state={state} plan={plan} update={update} onNavigate={setTab} />}
        {tab === 'savings' && <SavingsPanel state={state} plan={plan} update={update} />}
        {tab === 'settings' && <SettingsPanel state={state} onReplace={replace} onReset={reset} />}
      </main>
    </div>
  );
}
