import { useState, useRef, useEffect } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Textarea } from '@/components/ui/textarea';
import {
  CheckCircle, RefreshCw, Smartphone, Loader2, Building,
  Phone, Pencil, Plus, Trash2, Save, X
} from 'lucide-react';
import { memberService } from '@/services/memberService';
import { User, MembershipTier, Subscription, Payment, MemberStats, PaymentsModeInfo } from '@/types';
import { ManualPaymentSection } from './ManualPaymentSection';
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

interface TierConfig {
  tier: string;
  name: string;
  price: number;
  currency: string;
  billingPeriod: string;
  features: string[];
  isActive: boolean;
}


const DEFAULT_TIERS: TierConfig[] = [
  { tier: 'student', name: 'Student', price: 100, currency: 'ZMW', billingPeriod: 'yearly', features: ['For journalism/media studies students', 'Must be endorsed by institution', 'Access to MISA events', 'Digital membership card'], isActive: true },
  { tier: 'bronze', name: 'Bronze', price: 200, currency: 'ZMW', billingPeriod: 'yearly', features: ['Under 5 years experience with MISA Zambia', 'Access to MISA events', 'Newsletter subscription', 'Digital membership card'], isActive: true },
  { tier: 'silver', name: 'Silver', price: 300, currency: 'ZMW', billingPeriod: 'yearly', features: ['5-9 years experience with MISA Zambia', 'Access to all MISA events', 'Newsletter subscription', 'Digital membership card', 'Voting rights'], isActive: true },
  { tier: 'gold', name: 'Gold', price: 500, currency: 'ZMW', billingPeriod: 'yearly', features: ['10+ years experience with MISA Zambia', 'Full access to all MISA events', 'Newsletter subscription', 'Digital membership card', 'Voting rights', 'Priority support'], isActive: true },
  { tier: 'institutional', name: 'Institutional', price: 2000, currency: 'ZMW', billingPeriod: 'yearly', features: ['Radio stations, newspapers, online publishers', 'No state media', 'Full institutional access', 'Multiple staff memberships', 'Priority support'], isActive: true },
];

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
  const [isActivationMode, setIsActivationMode] = useState(false);
  const availablePlansRef = useRef<HTMLDivElement | null>(null);
  // How members pay right now (set by the administrator): manual, online or both. Unknown until loaded, so nothing flashes.
  const [payMode, setPayMode] = useState<PaymentsModeInfo | null>(null);
  useEffect(() => {
    if (user.role === 'admin') return;
    memberService.getPaymentsMode().then(setPayMode).catch(() => setPayMode(null));
  }, [user.role]);
  const onlineAllowed = !!payMode?.rules.primePayAllowed;
  const manualAllowed = !!payMode?.rules.memberReportAllowed;
  const manualOnly = manualAllowed && !onlineAllowed;
  const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

  const isApproved = user.registrationStatus === 'approved';
  const isDraft = !user.registrationStatus || user.registrationStatus === 'draft';
  const isPendingApproval = user.registrationStatus === 'submitted' || user.registrationStatus === 'under_review';
  const isPendingActivation = isApproved && (user.membershipStatus === 'pending' || !currentSubscription);

  const loadTiers = async () => {
    try {
      setLoadingTiers(true);
      const data = await memberService.getMembershipConfig();
      setTiers(data && data.length > 0 ? data : DEFAULT_TIERS);
    } catch {
      setTiers(DEFAULT_TIERS);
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
  const memberTiers = tiers.filter(t => t.tier === (user.membershipTier || '').toLowerCase() && t.isActive);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-xl sm:text-2xl font-semibold tabular-nums tracking-tight text-gray-900">Subscription & Membership</h2>
        {isApproved ? (
          <Badge className="bg-green-100 text-green-800 border-green-200">KYC Verified</Badge>
        ) : (
          <Badge variant="outline" className="text-amber-600 border-amber-200 bg-amber-50">KYC Pending</Badge>
        )}
      </div>

      {isDraft && (
        <Alert className="border-amber-200 bg-amber-50">
          <AlertTitle className="text-amber-900 font-bold">Complete Your KYC Application</AlertTitle>
          <AlertDescription className="text-amber-800 text-sm">
            Please submit your KYC application first. Go to <strong>Profile → Documents</strong> and upload required documents. An admin will review and approve your application.
          </AlertDescription>
        </Alert>
      )}

      {isPendingApproval && (
        <Alert className="border-blue-200 bg-blue-50">
          <div className="flex items-center gap-3">
            <Loader2 className="h-6 w-6 text-blue-600 animate-spin shrink-0" />
            <div>
              <AlertTitle className="text-blue-900 font-bold">Application Under Review</AlertTitle>
              <AlertDescription className="text-blue-800 text-sm">Your KYC is being reviewed. You can select a plan once approved.</AlertDescription>
            </div>
          </div>
        </Alert>
      )}

      {isPendingActivation && (
        <Alert className="border-green-200 bg-green-50">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-6 w-6 text-green-600 shrink-0" />
            <div>
              <AlertTitle className="text-green-900 font-bold">Application Approved!</AlertTitle>
              <AlertDescription className="text-green-800 text-sm">
                {manualOnly
                  ? 'Pay the fee shown below to MISA Zambia, then tell us you have paid and upload your proof of payment. Your membership starts once our finance team confirms it.'
                  : 'Select a membership plan below and complete payment to activate your membership.'}
              </AlertDescription>
            </div>
          </div>
        </Alert>
      )}

      {payMode && manualAllowed && (isApproved || !!currentSubscription) && (
        <ManualPaymentSection user={user} mode={payMode} payments={userPayments} onReported={loadSubscriptionData} />
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Current Plan */}
        <Card className={isPendingActivation ? 'border-2 border-green-200' : ''}>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg flex flex-wrap justify-between items-center gap-2">
              Current Plan
              {isPendingActivation && <Badge className="bg-amber-100 text-amber-800 border-amber-200 text-xs">Awaiting Payment</Badge>}
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-semibold text-gray-900">{currentTier?.name || 'N/A'} Plan</h3>
                <p className="text-sm text-gray-600">{currentTier ? `ZMW ${currentTier.price}/${currentTier.billingPeriod}` : 'No active tier'}</p>
              </div>
              <Badge className="capitalize text-xs">{currentSubscription?.tier || user.membershipTier || 'None'}</Badge>
            </div>
            <Separator />
            <ul className="space-y-1">
              {currentTier?.features.map((f, i) => (
                <li key={i} className="flex items-start gap-2 text-sm text-gray-600">
                  <CheckCircle className="w-3 h-3 text-green-500 mt-0.5 shrink-0" />
                  <span>{f}</span>
                </li>
              ))}
              {!currentTier && <li className="text-sm text-gray-500 italic">No features available</li>}
            </ul>
            {currentSubscription ? (
              <p className="text-xs text-gray-500">Valid until: {new Date(currentSubscription.endDate).toLocaleDateString()}</p>
            ) : (
              <Button
                disabled={!isApproved}
                className={`w-full text-sm ${isApproved ? 'bg-blue-600 hover:bg-blue-700' : 'bg-gray-200 text-gray-500'}`}
                onClick={() => {
                  setIsActivationMode(true);
                  if (manualOnly) {
                    document.getElementById('manual-payment')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    toast.info('Pay using the details shown, then tell us you have paid.');
                    return;
                  }
                  availablePlansRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  toast.info('Choose a plan below and complete payment.');
                }}
              >
                {isApproved ? (manualOnly ? 'How to pay' : 'Activate & Pay Now') : 'Awaiting KYC Approval'}
              </Button>
            )}
          </CardContent>
        </Card>

        {/* Billing Info: where you stand now. (Payment History below lists every attempt.) */}
        <Card>
          <CardHeader><CardTitle className="text-base sm:text-lg">Billing Information</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {(() => {
              const paid = userPayments.filter((p) => p.status === 'completed').sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime())[0];
              const active = currentSubscription && currentSubscription.status === 'active' && new Date(currentSubscription.endDate) >= new Date();
              return (
                <>
                  <div>
                    <Label className="text-xs text-gray-500">Membership</Label>
                    <p className="text-sm font-medium capitalize text-gray-900">{currentSubscription?.tier || user.membershipTier || 'None'}{active ? '' : ' (not active)'}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">{active ? 'Renews / expires' : 'Expired on'}</Label>
                    <p className="text-sm font-medium text-gray-900">{currentSubscription ? new Date(currentSubscription.endDate).toLocaleDateString() : 'No subscription yet'}</p>
                  </div>
                  <div>
                    <Label className="text-xs text-gray-500">Last successful payment</Label>
                    <p className="text-sm font-medium text-gray-900">
                      {paid ? `ZMW ${paid.amount} on ${new Date(paid.createdAt).toLocaleDateString()}` : 'No completed payment yet'}
                    </p>
                    {paid && <p className="text-xs text-gray-500">{paid.paymentMethod === 'MobileMoney' ? 'Mobile Money' : paid.paymentMethod}{paid.transactionId ? ` · Ref ${paid.transactionId}` : ''}</p>}
                  </div>
                </>
              );
            })()}
            {/* Auto-renewal: disabled for now. Mobile money requires the member to approve each payment on their phone,
                so silent auto-renewal is not possible. Restore it when card-on-file recurring billing is enabled. */}
          </CardContent>
        </Card>

        {/* Payment History: every attempt, including pending and failed ones */}
        <Card>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">Payment History</CardTitle>
            <p className="text-xs text-gray-500">Every payment attempt, newest first, including pending and failed ones.</p>
          </CardHeader>
          <CardContent>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {userPayments.length > 0 ? [...userPayments].sort((x, y) => new Date(y.createdAt).getTime() - new Date(x.createdAt).getTime()).map((payment) => (
                <div key={payment.id} className="flex flex-wrap justify-between items-start gap-1 text-sm border-b pb-2">
                  <div className="min-w-0">
                    <p className="font-medium text-xs truncate max-w-[180px]">{payment.description}</p>
                    <div className="flex flex-wrap items-center gap-2 mt-0.5">
                      <p className="text-[10px] text-gray-500">{new Date(payment.createdAt).toLocaleDateString()}</p>
                      {payment.status === 'pending' && payment.paymentMethod === 'MobileMoney' && (
                        <button onClick={() => payment.transactionId && handleCheckPaymentStatus(payment.transactionId, payment)}
                          className="text-[10px] text-blue-600 font-bold flex items-center gap-0.5">
                          <RefreshCw className="w-2.5 h-2.5" /> Re-check
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Badge variant="outline" className={`text-[9px] ${payment.status === 'completed' ? 'bg-green-50 text-green-700' : payment.status === 'pending' || payment.status === 'reported' ? 'bg-yellow-50 text-yellow-700' : payment.status === 'cancelled' ? 'bg-gray-50 text-gray-600' : 'bg-red-50 text-red-700'}`}>
                      {payment.status === 'reported' ? 'waiting for confirmation' : payment.status === 'rejected' ? 'not found' : payment.status}
                    </Badge>
                    <span className="font-bold text-xs">ZMW {payment.amount}</span>
                  </div>
                </div>
              )) : <p className="text-xs text-gray-500">No payments yet. When you pay, every attempt will be listed here.</p>}
            </div>
          </CardContent>
        </Card>

        {/* Payment Channels (online payments only) */}
        {onlineAllowed && <Card>
          <CardHeader><CardTitle className="text-base sm:text-lg">Official Payment Channels</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <p className="text-sm font-semibold text-gray-700">Mobile Money</p>
            <div className="grid grid-cols-3 gap-3">
              {[
                { name: 'Airtel', logo: '/airtel.png', color: 'bg-red-600' },
                { name: 'Zamtel', logo: '/zamtel.png', color: 'bg-green-600' },
                { name: 'MTN', logo: '/mtn.png', color: 'bg-yellow-500' },
              ].map((p) => (
                <div key={p.name} className="flex flex-col items-center justify-center gap-2 rounded-lg border border-gray-200 p-3 text-center">
                  <img
                    src={p.logo}
                    alt={`${p.name} logo`}
                    className="h-10 w-10 object-contain"
                    onError={(e) => {
                      const img = e.currentTarget;
                      img.style.display = 'none';
                      const fb = img.nextElementSibling as HTMLElement | null;
                      if (fb) fb.style.display = 'flex';
                    }}
                  />
                  <div className={`h-10 w-10 rounded-full ${p.color} items-center justify-center text-white font-bold`} style={{ display: 'none' }}>
                    {p.name.charAt(0)}
                  </div>
                  <span className="text-xs font-medium text-gray-800">{p.name}</span>
                </div>
              ))}
            </div>
            <Alert className="bg-blue-50 border-blue-200">
              <AlertDescription className="text-blue-800 text-xs">Use your Member ID or Full Name as payment reference.</AlertDescription>
            </Alert>
          </CardContent>
        </Card>}
      </div>

      {/* Available Plans */}
      {isApproved && (
        <Card ref={availablePlansRef} className={isActivationMode ? 'border-2 border-blue-500 shadow-lg' : ''}>
          <CardHeader>
            <CardTitle className="text-base sm:text-lg">Available Plans</CardTitle>
          </CardHeader>
          <CardContent>
            {loadingTiers ? (
              <div className="flex justify-center py-8"><Loader2 className="h-6 w-6 animate-spin text-blue-600" /></div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
                {memberTiers.map((tier) => {
                  const isCurrentTier = tier.tier === (currentSubscription?.tier || user.membershipTier);
                  const subscriptionExpired = currentSubscription
                    ? new Date(currentSubscription.endDate) < new Date() || currentSubscription.status !== 'active'
                    : true;
                  const hasActiveSubscription = currentSubscription && currentSubscription.status === 'active' && new Date(currentSubscription.endDate) >= new Date();
                  const showPaymentButtons = !hasActiveSubscription || (isCurrentTier && subscriptionExpired);

                  return (
                    <Card key={tier.tier} className={`border-2 ${isCurrentTier ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}>
                      <CardContent className="p-4 space-y-3">
                        <div className="text-center">
                          <h3 className="text-base font-bold text-gray-900">{tier.name}</h3>
                          <p className="text-xl font-bold text-blue-600">ZMW {applyAssoc(tier.price)}{user.isAssociate && <span className="text-xs font-normal text-gray-500"> (Associate 50%)</span>}</p>
                          <p className="text-xs text-gray-500">per {tier.billingPeriod}</p>
                          {isCurrentTier && subscriptionExpired && <p className="text-xs text-red-600 font-medium">Renewal required</p>}
                        </div>
                        <Separator />
                        <ul className="space-y-1">
                          {tier.features.slice(0, 4).map((f, i) => (
                            <li key={i} className="flex items-start gap-1.5 text-xs text-gray-600">
                              <CheckCircle className="w-3 h-3 text-green-500 mt-0.5 shrink-0" />
                              <span>{f}</span>
                            </li>
                          ))}
                          {tier.features.length > 4 && <li className="text-xs text-gray-400">+{tier.features.length - 4} more</li>}
                        </ul>
                        {showPaymentButtons && onlineAllowed && (
                          <div className="space-y-2">
                            <Input
                              placeholder="Mobile money number"
                              className="text-sm"
                              value={mobileMoneyNumbers[tier.tier] || ''}
                              onChange={(e) => setMobileMoneyNumbers(prev => ({ ...prev, [tier.tier]: e.target.value }))}
                              disabled={processingTier === tier.tier}
                            />
                            <Button size="sm" className="w-full bg-green-600 hover:bg-green-700 text-white text-xs"
                              onClick={() => handlePayWithMobileMoney(tier.tier as MembershipTier)}
                              disabled={processingTier === tier.tier}>
                              {processingTier === tier.tier ? <><Loader2 className="mr-1 h-3 w-3 animate-spin" />Processing...</> : <><Smartphone className="mr-1 h-3 w-3" />Pay with Mobile Money</>}
                            </Button>
                          </div>
                        )}
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
};
