import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Loader2, Save, PenLine } from 'lucide-react';
import { toast } from 'sonner';
import { MembershipRenewalsCard, FinancialSettingsCard, SecurityPolicyCard } from '@/components/settings/OrgSettingsCards';

interface CertConfig {
  signatory1Name: string;
  signatory1Title: string;
  signatory1Script: string;
  signatory2Name: string;
  signatory2Title: string;
  signatory2Script: string;
}

// Empty until loaded: the names come only from the server (Settings), never from code.
const DEFAULTS: CertConfig = {
  signatory1Name: '', signatory1Title: '', signatory1Script: '',
  signatory2Name: '', signatory2Title: '', signatory2Script: '',
};

const Section = ({ title, children }: { title: string; children: React.ReactNode }) => (
  <section className="space-y-4">
    <h3 className="text-xs font-semibold uppercase tracking-wider text-gray-500">{title}</h3>
    {children}
  </section>
);

import { PaymentMethodCard } from './PaymentMethodCard';
import { PaymentAccountsCard } from '@/components/payments/PaymentAccountsCard';

export const SettingsTab = () => {
  const [config, setConfig] = useState<CertConfig>(DEFAULTS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch('/api/config/certificate')
      .then((r) => r.json())
      .then((data) => setConfig({ ...DEFAULTS, ...data }))
      .catch(() => toast.error('Could not load certificate settings'))
      .finally(() => setLoading(false));
  }, []);

  const update = (key: keyof CertConfig, value: string) =>
    setConfig((prev) => ({ ...prev, [key]: value }));

  const handleSave = async () => {
    setSaving(true);
    try {
      const token = localStorage.getItem('authToken');
      const res = await fetch('/api/config/certificate', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify(config),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || 'Save failed');
      }
      toast.success('Certificate signatories saved');
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-16 text-gray-400">
        <Loader2 className="h-6 w-6 animate-spin mr-2" /> Loading settings...
      </div>
    );
  }

  const fields = (n: 1 | 2) => {
    const nameKey = `signatory${n}Name` as keyof CertConfig;
    const titleKey = `signatory${n}Title` as keyof CertConfig;
    const scriptKey = `signatory${n}Script` as keyof CertConfig;
    return (
      <div className="space-y-4">
        <div className="space-y-1.5">
          <Label className="text-sm">Full name</Label>
          <Input value={config[nameKey]} onChange={(e) => update(nameKey, e.target.value)} placeholder="e.g. Austin Kayanda" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-sm">Title</Label>
          <Input value={config[titleKey]} onChange={(e) => update(titleKey, e.target.value)} placeholder="e.g. National Director" />
        </div>
        <div className="space-y-1.5">
          <Label className="text-sm">Signature name</Label>
          <Input value={config[scriptKey]} onChange={(e) => update(scriptKey, e.target.value)} placeholder="Handwritten-style name" />
          <p className="text-xs text-gray-500">Appears as the handwritten-style signature on the certificate.</p>
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-8 min-w-0 max-w-3xl">
      <div>
        <h2 className="text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Organisation settings</h2>
        <p className="text-gray-600 mt-1">Rules and details for the whole platform. Every change is recorded in the audit log. Your own password, two-step sign-in and e-mails are in My account; tiers and fees are in Membership tiers.</p>
      </div>
      <Section title="Membership">
        <MembershipRenewalsCard />
      </Section>
      <Section title="Payments">
        <PaymentMethodCard />
        <PaymentAccountsCard />
        <FinancialSettingsCard />
      </Section>
      <Section title="Certificate">
      <Card>
        <CardHeader>
          <div className="flex items-center gap-2">
            <PenLine className="h-5 w-5 text-blue-600" />
            <CardTitle className="text-base sm:text-lg">Certificate signatories</CardTitle>
          </div>
          <CardDescription>This name and title appear at the bottom of every membership certificate.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <div>
            <p className="text-sm font-semibold text-gray-700 mb-3">Certificate Signatory</p>
            {fields(1)}
          </div>
          <div className="flex justify-end pt-2">
            <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 text-white">
              {saving ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Saving...</> : <><Save className="mr-2 h-4 w-4" />Save changes</>}
            </Button>
          </div>
        </CardContent>
      </Card>
      </Section>
      <Section title="Security">
        <SecurityPolicyCard />
      </Section>
    </div>
  );
};
