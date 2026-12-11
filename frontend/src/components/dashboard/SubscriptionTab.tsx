import { useState, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
  CheckCircle, Smartphone, Loader2, Pencil, Plus, Trash2, Save, X
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { User, MembershipTier, Subscription, Payment, MemberStats, PaymentsModeInfo } from '@/types';
import { MemberPaymentFlow } from '@/components/subscription/MemberPaymentFlow';
import { PaymentHistory } from '@/components/subscription/PaymentHistory';
import { toast } from 'sonner';
import { useAuth } from '@/contexts/AuthContext';

interface SubscriptionTabProps {
  user: User;
  currentSubscription: Subscription | null;
  userPayments: Payment[];
  loadSubscriptionData: () => Promise<void>;
  setStats: (stats: MemberStats) => void;
  setActiveTab: (tab: string) => void;
}

const periodWord = (p: string) => ({ yearly: 'year', annual: 'year', monthly: 'month' } as Record<string, string>)[(p || '').toLowerCase()] || p;

interface TierConfig {
  tier: string;
  name: string;
  price: number;
  currency: string;
  billingPeriod: string;
  features: string[];
  isActive: boolean;
}



export const SubscriptionTab = ({
  user,
  currentSubscription,
  userPayments,
  loadSubscriptionData,
  setStats,
  setActiveTab
}: SubscriptionTabProps) => {
  const { refreshUser } = useAuth();
  const isAdmin = user.role === 'admin';
  const associateFactor = user.isAssociate ? 0.5 : 1;
  const applyAssoc = (p: number) => Math.round(p * associateFactor);
  const [tiers, setTiers] = useState<TierConfig[]>([]);
  const [loadingTiers, setLoadingTiers] = useState(true);
  const [editingTier, setEditingTier] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<Partial<TierConfig>>({});
  const [showAddForm, setShowAddForm] = useState(false);
  const [newTier, setNewTier] = useState({ tier: '', name: '', price: 0, billingPeriod: 'yearly', features: '' });
  const [mobileMoneyNumbers, setMobileMoneyNumbers] = useState<Record<string, string>>({});
  const [processingTier, setProcessingTier] = useState<MembershipTier | null>(null);
  // Card payment disabled — retained for future re-enable
  // const [cardDetails, setCardDetails] = useState<Record<string, { number: string; month: string; year: string; cvn: string }>>({});
  // const [cardPaymentUrl, setCardPaymentUrl] = useState<string | null>(null);
  // How members pay right now (set by the administrator): manual, online or both. Unknown until loaded, so nothing flashes.
  const [payMode, setPayMode] = useState<PaymentsModeInfo | null>(null);
  useEffect(() => {
    if (user.role === 'admin') return;
    memberService.getPaymentsMode().then(setPayMode).catch(() => setPayMode(null));
  }, [user.role]);
  const onlineAllowed = !!payMode?.rules.primePayAllowed;
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const isApproved = user.registrationStatus === 'approved';
  const isDraft = !user.registrationStatus || user.registrationStatus === 'draft';
  const isPendingApproval = user.registrationStatus === 'submitted' || user.registrationStatus === 'under_review';
  const isPendingActivation = isApproved && (user.membershipStatus === 'pending' || !currentSubscription);

  const loadTiers = async () => {
    try {
      setLoadingTiers(true);
      const data = await memberService.getMembershipConfig();
      // Prices and tiers come only from Settings (membership-config); there is no built-in price list to go stale.
      setTiers(data || []);
    } catch {
      setTiers([]);
      toast.error('Membership plans could not be loaded. Refresh the page to try again.');
    } finally {
      setLoadingTiers(false);
    }
  };

  useEffect(() => { loadTiers(); }, []);

  const currentTier = tiers.find(t => t.tier === (currentSubscription?.tier || user.membershipTier));

  // ============ ADMIN HANDLERS ============
  const handleEditTier = (tier: TierConfig) => {
    setEditingTier(tier.tier);
    setEditForm({ ...tier, features: tier.features });
  };

  const handleSaveTier = async () => {
    if (!editingTier) return;
    try {
      await memberService.updateMembershipTierConfig(editingTier, {
        name: editForm.name,
        price: editForm.price,
        billingPeriod: editForm.billingPeriod,
        features: editForm.features as string[],
        isActive: editForm.isActive
      });
      toast.success('Tier updated successfully');
      setEditingTier(null);
      loadTiers();
    } catch {
      toast.error('Failed to update tier');
    }
  };

  const handleDeleteTier = async (tier: string) => {
    if (!confirm(`Delete the ${tier} tier? This cannot be undone.`)) return;
    try {
      await memberService.deleteMembershipTierConfig(tier);
      toast.success('Tier deleted');
      loadTiers();
    } catch {
      toast.error('Failed to delete tier');
    }
  };

  const handleAddTier = async () => {
    if (!newTier.tier || !newTier.name || !newTier.price) {
      toast.error('Tier ID, name and price are required');
      return;
    }
    try {
      await memberService.createMembershipTierConfig({
        ...newTier,
        features: newTier.features.split('\n').filter(f => f.trim())
      });
      toast.success('New tier added');
      setShowAddForm(false);
      setNewTier({ tier: '', name: '', price: 0, billingPeriod: 'yearly', features: '' });
      loadTiers();
    } catch {
      toast.error('Failed to add tier');
    }
  };

  // ============ MEMBER HANDLERS ============
  const handlePayWithMobileMoney = async (tier: MembershipTier) => {
    const tierConfig = tiers.find((t) => t.tier === tier);
    if (!tierConfig || !user) return;
    const accountNumber = (mobileMoneyNumbers[tier] || '').trim();
    if (!accountNumber) { toast.error(`Enter a mobile money number for ${tierConfig.name}`); return; }
    setProcessingTier(tier);
    const loadingToastId = toast.loading('Initiating mobile money payment...');
    try {
      const result = await memberService.initiateMobileMoneyCollection({
        userId: user.id, amount: applyAssoc(tierConfig.price), accountNumber,
        currency: 'ZMW', narration: `${tierConfig.name} Membership (${tierConfig.billingPeriod})`,
        email: user.email, tier: tierConfig.tier as MembershipTier, billingPeriod: tierConfig.billingPeriod as 'monthly' | 'yearly'
      });
      if (!result?.provider?.referenceId) {
        toast.error('Failed to initiate payment.', { id: loadingToastId }); setProcessingTier(null); return;
      }
      const referenceId = result.provider.referenceId;
      toast.success('Check your phone and approve the payment prompt. You may receive it more than once until you approve, cancel, or it times out.', { id: loadingToastId, duration: 10000 });
      setProcessingTier(null);
      let completed = false;
      let failedReported = false;
      for (let attempt = 0; attempt < 24; attempt++) {
        await sleep(5000);
        const statusResult = await memberService.getMobileMoneyCollectionStatus(referenceId);
        if (statusResult?.status === 'completed') {
          await memberService.activateSubscriptionFromMobileMoney({ userId: user.id, tier, billingPeriod: tierConfig.billingPeriod as 'monthly' | 'yearly', referenceId });
          completed = true;
          await Promise.all([loadSubscriptionData(), refreshUser()]);
          setStats(await memberService.getMemberStats());
          toast.success(`${tierConfig.name} plan activated!`);
          break;
        }
        if (statusResult?.status === 'failed') { toast.error(statusResult.message || 'Payment failed or cancelled.', { duration: 12000 }); failedReported = true; break; }
      }
      if (!completed && !failedReported) toast.info('No confirmation yet. If you approved it, your plan will activate automatically once the payment clears. If you cancelled, you can simply try again.');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Payment error', { id: loadingToastId });
    } finally { setProcessingTier(null); }
  };

  // (Card payments are disabled: Mobile Money only. The old card handler was removed.)

  const handleCheckPaymentStatus = async (referenceId: string, payment: Payment) => {
    const loadingToastId = toast.loading('Checking payment status...');
    try {
      const statusResult = await memberService.getMobileMoneyCollectionStatus(referenceId);
      if (statusResult?.status === 'completed') {
        const planByDescription = tiers.find((tier) => (payment.description || '').toLowerCase().includes(`${tier.name.toLowerCase()} membership`));
        const billingPeriod: 'monthly' | 'yearly' = (payment.description || '').toLowerCase().includes('yearly') ? 'yearly' : 'monthly';
        if (planByDescription) {
          await memberService.activateSubscriptionFromMobileMoney({ userId: user.id, tier: planByDescription.tier as MembershipTier, billingPeriod, referenceId });
        }
        toast.success('Payment confirmed! Subscription active.', { id: loadingToastId });
        await Promise.all([loadSubscriptionData(), refreshUser()]);
        setStats(await memberService.getMemberStats());
      } else if (statusResult?.status === 'failed') {
        toast.error(statusResult.message || 'Payment failed.', { id: loadingToastId, duration: 12000 });
      } else {
        toast.info('Still pending. Approve on your phone.', { id: loadingToastId });
      }
    } catch { toast.error('Could not verify payment.', { id: loadingToastId }); }
  };

  // ============ ADMIN VIEW ============
  if (isAdmin) {
    return (
      <div className="space-y-6 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Membership Tier Management</h2>
          <Button onClick={() => setShowAddForm(true)} className="bg-blue-600 hover:bg-blue-700 text-white">
            <Plus className="mr-2 h-4 w-4" /> Add Tier
          </Button>
        </div>

        {showAddForm && (
          <Card className="border-2 border-blue-300">
            <CardHeader><CardTitle>Add New Tier</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <Label>Tier ID (e.g. bronze)</Label>
                  <Input value={newTier.tier} onChange={e => setNewTier(p => ({ ...p, tier: e.target.value }))} placeholder="bronze" />
                </div>
                <div>
                  <Label>Display Name</Label>
                  <Input value={newTier.name} onChange={e => setNewTier(p => ({ ...p, name: e.target.value }))} placeholder="Bronze" />
                </div>
                <div>
                  <Label>Price (ZMW)</Label>
                  <Input type="number" value={newTier.price} onChange={e => setNewTier(p => ({ ...p, price: parseFloat(e.target.value) }))} />
                </div>
                <div>
                  <Label>Billing Period</Label>
                  <Input value={newTier.billingPeriod} onChange={e => setNewTier(p => ({ ...p, billingPeriod: e.target.value }))} placeholder="yearly" />
                </div>
              </div>
              <div>
                <Label>Features (one per line)</Label>
                <Textarea rows={4} value={newTier.features} onChange={e => setNewTier(p => ({ ...p, features: e.target.value }))} placeholder="Feature 1&#10;Feature 2" />
              </div>
              <div className="flex gap-2">
                <Button onClick={handleAddTier} className="bg-green-600 hover:bg-green-700 text-white"><Save className="mr-2 h-4 w-4" />Save</Button>
                <Button variant="outline" onClick={() => setShowAddForm(false)}><X className="mr-2 h-4 w-4" />Cancel</Button>
              </div>
            </CardContent>
          </Card>
        )}

        {loadingTiers ? (
          <div className="flex justify-center py-12"><Loader2 className="h-8 w-8 animate-spin text-blue-600" /></div>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {tiers.map((tier) => (
              <Card key={tier.tier} className={`border-2 ${!tier.isActive ? 'opacity-50 border-gray-200' : 'border-gray-200'}`}>
                <CardHeader className="pb-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <CardTitle className="text-base">{tier.name}</CardTitle>
                    <div className="flex gap-2">
                      <Badge className={tier.isActive ? 'bg-green-100 text-green-800' : 'bg-gray-100 text-gray-600'}>
                        {tier.isActive ? 'Active' : 'Inactive'}
                      </Badge>
                      <Button size="sm" variant="outline" onClick={() => handleEditTier(tier)}>
                        <Pencil className="h-3 w-3" />
                      </Button>
                      <Button size="sm" variant="outline" className="text-red-600 hover:bg-red-50" onClick={() => handleDeleteTier(tier.tier)}>
                        <Trash2 className="h-3 w-3" />
                      </Button>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  {editingTier === tier.tier ? (
                    <div className="space-y-3">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <Label>Display Name</Label>
                          <Input value={editForm.name || ''} onChange={e => setEditForm(p => ({ ...p, name: e.target.value }))} />
                        </div>
                        <div>
                          <Label>Price (ZMW)</Label>
                          <Input type="number" value={editForm.price || 0} onChange={e => setEditForm(p => ({ ...p, price: parseFloat(e.target.value) }))} />
                        </div>
                        <div>
                          <Label>Billing Period</Label>
                          <Input value={editForm.billingPeriod || ''} onChange={e => setEditForm(p => ({ ...p, billingPeriod: e.target.value }))} />
                        </div>
                        <div className="flex items-center gap-2 pt-5">
                          <input type="checkbox" checked={editForm.isActive ?? true} onChange={e => setEditForm(p => ({ ...p, isActive: e.target.checked }))} />
                          <Label>Active</Label>
                        </div>
                      </div>
                      <div>
                        <Label>Features (one per line)</Label>
                        <Textarea
                          rows={5}
                          value={Array.isArray(editForm.features) ? editForm.features.join('\n') : ''}
                          onChange={e => setEditForm(p => ({ ...p, features: e.target.value.split('\n') }))}
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button onClick={handleSaveTier} className="bg-green-600 hover:bg-green-700 text-white"><Save className="mr-2 h-4 w-4" />Save</Button>
                        <Button variant="outline" onClick={() => setEditingTier(null)}><X className="mr-2 h-4 w-4" />Cancel</Button>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      <p className="text-2xl font-semibold tabular-nums tracking-tight text-blue-600">ZMW {tier.price} <span className="text-sm font-normal text-gray-500">/ {tier.billingPeriod}</span></p>
                      <Separator />
                      <ul className="space-y-1">
                        {tier.features.map((f, i) => (
                          <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                            <CheckCircle className="w-3 h-3 text-green-500 mt-0.5 shrink-0" />
                            <span>{f}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    );
  }

  // ============ MEMBER VIEW ============
  // Membership state, fee, dates, reference and payment details all come from the server (MemberPaymentFlow).
  const memberTiers = tiers.filter(t => t.tier === (user.membershipTier || '').toLowerCase() && t.isActive);
  const hasActiveSubscription = !!currentSubscription && currentSubscription.status === 'active' && new Date(currentSubscription.endDate) >= new Date();
  const refreshAll = async () => {
    await Promise.all([loadSubscriptionData(), refreshUser()]);
    try { setStats(await memberService.getMemberStats()); } catch { /* the overview refreshes on its own */ }
  };

  return (
    <div className="space-y-4 min-w-0">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="text-xl sm:text-2xl font-semibold tracking-tight text-misa-ink">Subscription</h2>
          <p className="text-sm text-misa-muted">Manage your MISA Zambia membership.</p>
        </div>
        {isApproved ? (
          <Badge className="bg-green-100 text-green-800 border-green-200">KYC Verified</Badge>
        ) : (
          <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">KYC Pending</Badge>
        )}
      </div>

      {isDraft && !currentSubscription && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTitle className="text-amber-900 font-bold">Complete your membership application</AlertTitle>
          <AlertDescription className="text-amber-800 text-sm">
            Submit your application first. Once MISA approves it, the fee and how to pay appear here.
          </AlertDescription>
        </Alert>
      )}

      {isPendingApproval && !currentSubscription && (
        <Alert className="border-blue-200 bg-blue-50">
          <div className="flex items-center gap-3">
            <Loader2 className="h-6 w-6 text-blue-600 animate-spin shrink-0" />
            <div>
              <AlertTitle className="text-blue-900 font-bold">Application under review</AlertTitle>
              <AlertDescription className="text-blue-800 text-sm">MISA is reviewing your application. Once it is approved, the fee and how to pay appear here.</AlertDescription>
            </div>
          </div>
        </Alert>
      )}

      {(isApproved || !!currentSubscription) && (
        <MemberPaymentFlow
          payments={userPayments}
          mode={payMode}
          planName={currentTier?.name}
          onChanged={refreshAll}
          onOpenCertificate={() => setActiveTab('certificate')}
        />
      )}

      {/* Online payment for the member's OWN plan, only when MISA has switched online payments on. */}
      {isApproved && onlineAllowed && (!hasActiveSubscription || isPendingActivation) && (
        <Card className="border-misa-line">
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">Pay online with mobile money</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTiers ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {memberTiers.map((tier) => (
                  <div key={tier.tier} className="space-y-3 rounded-xl border border-misa-line p-4">
                    <div>
                      <h4 className="text-sm font-semibold text-misa-ink">{tier.name}</h4>
                      <p className="text-lg font-semibold tabular-nums text-misa-ink">ZMW {applyAssoc(tier.price)}{user.isAssociate && <span className="text-xs font-normal text-misa-muted"> (associate 50%)</span>}</p>
                      <p className="text-xs text-misa-muted">per {periodWord(tier.billingPeriod)}</p>
                    </div>
                    <Input
                      placeholder="Mobile money number"
                      aria-label="Mobile money number"
                      inputMode="tel"
                      value={mobileMoneyNumbers[tier.tier] || ''}
                      onChange={(e) => setMobileMoneyNumbers(prev => ({ ...prev, [tier.tier]: e.target.value }))}
                      disabled={processingTier === tier.tier}
                    />
                    <Button className="w-full" onClick={() => handlePayWithMobileMoney(tier.tier as MembershipTier)} disabled={processingTier === tier.tier}>
                      {processingTier === tier.tier ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" />Processing…</> : <><Smartphone className="mr-2 h-4 w-4" />Pay with mobile money</>}
                    </Button>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-5">
        <Card className="border-misa-line lg:col-span-2">
          <CardHeader className="pb-3">
            <CardTitle className="flex flex-wrap items-center justify-between gap-2 text-base sm:text-lg">
              Your plan
              <Badge className="capitalize text-xs">{currentSubscription?.tier || user.membershipTier || 'None'}</Badge>
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div>
              <h4 className="font-semibold text-misa-ink">{currentTier?.name || 'No plan yet'}</h4>
              <p className="text-sm text-misa-muted">{currentTier ? `ZMW ${applyAssoc(currentTier.price)} per ${periodWord(currentTier.billingPeriod)}${user.isAssociate ? ' (associate rate)' : ''}` : 'MISA assigns your plan when it approves your application.'}</p>
            </div>
            {currentTier && currentTier.features.length > 0 && (
              <>
                <Separator />
                <ul className="space-y-1.5">
                  {currentTier.features.map((f, i) => (
                    <li key={i} className="flex items-start gap-2 text-sm text-misa-muted">
                      <CheckCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-misa-success" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </CardContent>
        </Card>
        <div className="min-w-0 lg:col-span-3">
          <PaymentHistory payments={userPayments} onRecheck={(p) => p.transactionId && handleCheckPaymentStatus(p.transactionId, p)} />
        </div>
      </div>
    </div>
  );
};
