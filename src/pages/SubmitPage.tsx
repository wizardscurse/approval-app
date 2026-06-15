import { useState } from 'react';
import { submit, type SubmitResult } from '../api';

export function SubmitPage() {
  const [amount, setAmount] = useState('5000');
  const [requester, setRequester] = useState('alice');
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setResult(null);
    try {
      const r = await submit(Number(amount), requester);
      setResult(r);
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h2 style={{ fontSize: 18 }}>Submit a request</h2>
      <form onSubmit={onSubmit} style={{ display: 'grid', gap: 12, maxWidth: 320 }}>
        <label style={{ display: 'grid', gap: 4 }}>
          <span>Amount</span>
          <input
            type="number"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            required
            style={{ padding: 8 }}
          />
        </label>
        <label style={{ display: 'grid', gap: 4 }}>
          <span>Requester</span>
          <input
            type="text"
            value={requester}
            onChange={(e) => setRequester(e.target.value)}
            required
            style={{ padding: 8 }}
          />
        </label>
        <button type="submit" disabled={busy} style={{ padding: '8px 14px', cursor: 'pointer' }}>
          {busy ? 'Submitting…' : 'Submit'}
        </button>
      </form>

      {error && <p style={{ color: '#b91c1c' }}>Error: {error}</p>}

      {result?.kind === 'auto' && (
        <div style={{ marginTop: 16, padding: 12, background: '#ecfdf5', borderRadius: 6 }}>
          <strong>Auto-approved</strong> (amount ≤ 1000).
          <pre style={{ fontSize: 12, overflow: 'auto' }}>{JSON.stringify(result.row, null, 2)}</pre>
        </div>
      )}

      {result?.kind === 'pending' && (
        <div style={{ marginTop: 16, padding: 12, background: '#fffbeb', borderRadius: 6 }}>
          <strong>Submitted — pending approval.</strong>
          <div style={{ fontSize: 13, marginTop: 4 }}>
            Execution id: <code>{result.executionId ?? '(see Approvals)'}</code>
          </div>
          <div style={{ fontSize: 13, color: '#666' }}>Go to the Approvals tab to approve / reject.</div>
        </div>
      )}
    </div>
  );
}
