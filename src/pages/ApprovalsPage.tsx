import { useEffect, useState } from 'react';
import { list, decide, type RequestRow, type Decision } from '../api';

export function ApprovalsPage() {
  const [rows, setRows] = useState<RequestRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actingOn, setActingOn] = useState<string | null>(null);

  async function refresh() {
    setLoading(true);
    setError(null);
    try {
      const all = await list();
      setRows(all.filter((r) => r.status === 'pending'));
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    refresh();
  }, []);

  async function onDecide(row: RequestRow, decision: Decision) {
    setActingOn(row.execution_id);
    setError(null);
    try {
      await decide(row.execution_id, decision);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setActingOn(null);
    }
  }

  return (
    <div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
        <h2 style={{ fontSize: 18 }}>Pending approvals</h2>
        <button onClick={refresh} disabled={loading} style={{ cursor: 'pointer' }}>
          {loading ? 'Loading…' : 'Refresh'}
        </button>
      </div>

      {error && <p style={{ color: '#b91c1c' }}>Error: {error}</p>}

      {rows.length === 0 && !loading && <p style={{ color: '#666' }}>No pending requests.</p>}

      <ul style={{ listStyle: 'none', padding: 0, display: 'grid', gap: 8 }}>
        {rows.map((row) => (
          <li
            key={row.id}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              padding: 12,
              border: '1px solid #e5e7eb',
              borderRadius: 6,
            }}
          >
            <div>
              <strong>{row.requester}</strong> — {row.amount}
              <div style={{ fontSize: 12, color: '#999' }}>{row.execution_id}</div>
            </div>
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={() => onDecide(row, 'approved')}
                disabled={actingOn === row.execution_id}
                style={{ padding: '6px 12px', cursor: 'pointer', background: '#16a34a', color: '#fff', border: 'none', borderRadius: 4 }}
              >
                Approve
              </button>
              <button
                onClick={() => onDecide(row, 'rejected')}
                disabled={actingOn === row.execution_id}
                style={{ padding: '6px 12px', cursor: 'pointer', background: '#dc2626', color: '#fff', border: 'none', borderRadius: 4 }}
              >
                Reject
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
