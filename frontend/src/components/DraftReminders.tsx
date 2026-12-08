import { useCallback, useEffect, useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Loader2, Mail } from 'lucide-react';
import { toast } from 'sonner';
import { memberService } from '@/services/memberService';

const BATCH = 100; // matches the server default; keeps within a free SMTP plan's daily limit

// Admin card on the Approvals page: emails members who signed up but never submitted their
// application ("draft"). Each person is emailed at most once a week, in batches.
export const DraftReminders = () => {
  const [info, setInfo] = useState<{ eligible: number; emailConfigured: boolean; cooldownDays: number } | null>(null);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    try {
      setInfo(await memberService.getDraftReminderStatus());
    } catch {
      setInfo(null);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (!info || info.eligible === 0) return null;

  const handleSend = async () => {
    const n = Math.min(info.eligible, BATCH);
    if (!window.confirm(`Send a reminder email to ${n} member${n === 1 ? '' : 's'} who have not finished their application?`)) return;
    setSending(true);
    try {
      const r = await memberService.sendDraftReminders(BATCH);
      toast.success(
        `Reminders sent: ${r.sent}.` +
        (r.failed ? ` Failed: ${r.failed}.` : '') +
        (r.remaining ? ` ${r.remaining} still waiting: send again later (a free email plan allows only a limited number per day).` : '')
      );
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not send reminders.');
    } finally {
      setSending(false);
    }
  };

  return (
    <Card className="border-blue-200 bg-blue-50">
      <CardContent className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div className="flex items-start gap-3">
          <Mail className="mt-0.5 h-5 w-5 shrink-0 text-blue-600" />
          <div>
            <p className="font-semibold text-blue-900">
              {info.eligible} member{info.eligible === 1 ? '' : 's'} have not finished their application
            </p>
            <p className="text-sm text-blue-800">
              {info.emailConfigured
                ? `Send them a reminder with a link to continue. Nobody is emailed more than once every ${info.cooldownDays} days.`
                : 'Email is not configured on the server yet, so reminders cannot be sent.'}
            </p>
          </div>
        </div>
        <Button onClick={handleSend} disabled={sending || !info.emailConfigured} className="bg-blue-600 hover:bg-blue-700 text-white">
          {sending ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sending...</> : 'Send reminders'}
        </Button>
      </CardContent>
    </Card>
  );
};
