import { useEffect, useState } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Coins } from 'lucide-react';
import { memberService } from '@/services/memberService';

interface PaymentRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  paymentMethod: string;
  transactionId?: string | null;
  createdAt: string;
  tier?: string | null;
  user?: { firstName?: string; lastName?: string; email?: string; memberNumber?: string | null } | null;
}

const statusBadge = (status: string) => {
  const s = (status || '').toLowerCase();
  if (s === 'completed') return <Badge className="bg-green-100 text-green-800 border-green-200">Completed</Badge>;
  if (s === 'pending') return <Badge className="bg-amber-100 text-amber-800 border-amber-200">Pending</Badge>;
  if (s === 'failed') return <Badge className="bg-red-100 text-red-800 border-red-200">Failed</Badge>;
  if (s === 'refunded') return <Badge className="bg-gray-100 text-gray-700 border-gray-200">Refunded</Badge>;
  return <Badge variant="outline">{status}</Badge>;
};

export const PaymentsTab = () => {
  const [payments, setPayments] = useState<PaymentRow[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    memberService.getPayments(undefined, 'completed')
      .then((rows: any[]) => setPayments(rows || []))
      .catch(() => setPayments([]))
      .finally(() => setLoading(false));
  }, []);

  const completed = payments;
  const totalReceived = completed.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Payments</h2>
          <p className="text-gray-500 mt-1">All membership payments, most recent first.</p>
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium text-gray-700">Total Received</CardTitle>
            <Coins className="h-4 w-4 text-green-600" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">ZMW {totalReceived.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</div>
            <p className="text-xs text-gray-500">{completed.length} completed payment{completed.length === 1 ? '' : 's'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-gray-700">Total Records</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{payments.length}</div></CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2"><CardTitle className="text-sm font-medium text-gray-700">Pending</CardTitle></CardHeader>
          <CardContent><div className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">{payments.filter((p) => (p.status || '').toLowerCase() === 'pending').length}</div></CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader><CardTitle>Payment History</CardTitle></CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-gray-500 py-4">Loading payments...</p>
          ) : completed.length === 0 ? (
            <p className="text-sm text-gray-500 py-4">No payments recorded yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b text-left text-gray-500">
                    <th className="py-2 pr-4 font-medium">Member</th>
                    <th className="py-2 pr-4 font-medium">Amount</th>
                    <th className="py-2 pr-4 font-medium">Method</th>
                    <th className="py-2 pr-4 font-medium">Status</th>
                    <th className="py-2 pr-4 font-medium">Transaction ID</th>
                    <th className="py-2 pr-4 font-medium">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {completed.map((p) => {
                    const name = [p.user?.firstName, p.user?.lastName].filter(Boolean).join(' ') || '\u2014';
                    return (
                      <tr key={p.id} className="border-b last:border-0 hover:bg-gray-50">
                        <td className="py-3 pr-4">
                          <div className="font-medium text-gray-900">{name}</div>
                          <div className="text-xs text-gray-500">{p.user?.memberNumber || p.user?.email || ''}</div>
                        </td>
                        <td className="py-3 pr-4 whitespace-nowrap">{p.currency} {Number(p.amount).toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}</td>
                        <td className="py-3 pr-4 whitespace-nowrap">{p.paymentMethod}</td>
                        <td className="py-3 pr-4">{statusBadge(p.status)}</td>
                        <td className="py-3 pr-4 font-mono text-xs text-gray-600">{p.transactionId || '\u2014'}</td>
                        <td className="py-3 pr-4 whitespace-nowrap text-gray-600">{new Date(p.createdAt).toLocaleDateString()} {new Date(p.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
