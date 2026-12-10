import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { memberService } from '@/services/memberService';
import { ManualChange } from '@/types';

const ACTION_LABELS: Record<string, string> = {
  'subscription.validity.updated': 'Valid-until date changed',
  'subscription.override': 'Tier or category set without a payment',
  'subscription.complimentary': 'Member added without a payment',
};

/** Admin only: every use of the tools that start or change a membership without a payment. Read-only. */
export const ManualChangesTab = () => {
  const [rows, setRows] = useState<ManualChange[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setError('');
    try { setRows(await memberService.getManualChanges()); }
    catch (e) { setError(e instanceof Error ? e.message : 'The list could not be loaded.'); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { load(); }, [load]);

  return (
    <div className="min-w-0 space-y-5 sm:space-y-6">
      <div>
        <h1 className="text-2xl font-semibold leading-tight tracking-[-0.02em] text-misa-ink">Manual changes</h1>
        <p className="mt-1 text-sm text-misa-muted">Times a membership was started or changed without a recorded payment: who did it, when, and why. This is also in the audit log.</p>
      </div>
      <Card className="border-misa-line bg-white">
        <CardHeader className="pb-3"><CardTitle className="text-base font-semibold text-misa-ink">Most recent first</CardTitle></CardHeader>
        <CardContent>
          {loading ? <p role="status" className="text-sm text-misa-muted">Loading…</p>
            : error ? <div role="alert" className="rounded-md border border-misa-danger/25 bg-misa-danger-tint px-3 py-2 text-sm text-misa-danger">{error} <Button size="sm" variant="outline" className="ml-2 bg-white" onClick={load}>Try again</Button></div>
            : rows.length === 0 ? <p className="py-3 text-center text-sm text-misa-muted">No manual changes have been made.</p>
            : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[40rem] text-sm">
                  <thead><tr className="border-b border-misa-line text-left text-misa-muted">{['When', 'Who', 'Member', 'What', 'Reason'].map((h) => <th key={h} className="py-2 pr-4 font-medium">{h}</th>)}</tr></thead>
                  <tbody>
                    {rows.map((r) => (
                      <tr key={r.id} className="border-b border-misa-line align-top last:border-0">
                        <td className="whitespace-nowrap py-3 pr-4">{new Date(r.timestamp).toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })}</td>
                        <td className="py-3 pr-4"><div className="font-medium text-misa-ink">{r.who}</div><div className="text-xs text-misa-muted [overflow-wrap:anywhere]">{r.whoEmail}</div></td>
                        <td className="py-3 pr-4">{r.member || '—'}</td>
                        <td className="py-3 pr-4">{ACTION_LABELS[r.action] || r.action}<div className="text-xs text-misa-muted">{r.description}</div></td>
                        <td className="py-3 pr-4">{r.reason || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
        </CardContent>
      </Card>
    </div>
  );
};
