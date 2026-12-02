import { useState } from 'react';
import { SettingsPanel } from './components/SettingsPanel';
import { Tabs, type TabDef } from './components/Tabs';
import { useFinance } from './hooks/useFinance';

const TABS: TabDef[] = [{ id: 'settings', label: 'Indstillinger' }];

export default function App() {
  const { state, replace, reset } = useFinance();
  const [tab, setTab] = useState(TABS[0].id);

  return (
    <div className="app">
      <header className="header">
        <h1>Privatøkonomi</h1>
        <p className="muted">Budget, gæld og afvikling – med justerbare parametre</p>
      </header>
      <Tabs tabs={TABS} active={tab} onChange={setTab} />
      <main>
        {tab === 'settings' && <SettingsPanel state={state} onReplace={replace} onReset={reset} />}
      </main>
    </div>
  );
}
