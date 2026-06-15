import { useState } from 'react';
import { SubmitPage } from './pages/SubmitPage';
import { ApprovalsPage } from './pages/ApprovalsPage';
import { HistoryPage } from './pages/HistoryPage';

type Tab = 'submit' | 'approvals' | 'history';

const tabs: { id: Tab; label: string }[] = [
  { id: 'submit', label: 'Submit' },
  { id: 'approvals', label: 'Approvals' },
  { id: 'history', label: 'History' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('submit');

  return (
    <div style={{ fontFamily: 'system-ui, sans-serif', maxWidth: 720, margin: '0 auto', padding: 24 }}>
      <h1 style={{ fontSize: 22 }}>Approval App</h1>
      <p style={{ color: '#666', marginTop: -8, fontSize: 13 }}>
        Backed entirely by platform workflows (Lab4_ApprovalAppSubmit / Lab4_ApprovalAppList) via the dev-proxy.
      </p>
      <nav style={{ display: 'flex', gap: 8, margin: '16px 0', borderBottom: '1px solid #ddd' }}>
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            style={{
              padding: '8px 14px',
              border: 'none',
              borderBottom: tab === t.id ? '2px solid #2563eb' : '2px solid transparent',
              background: 'none',
              cursor: 'pointer',
              fontWeight: tab === t.id ? 600 : 400,
              color: tab === t.id ? '#2563eb' : '#333',
            }}
          >
            {t.label}
          </button>
        ))}
      </nav>
      {tab === 'submit' && <SubmitPage />}
      {tab === 'approvals' && <ApprovalsPage />}
      {tab === 'history' && <HistoryPage />}
    </div>
  );
}
