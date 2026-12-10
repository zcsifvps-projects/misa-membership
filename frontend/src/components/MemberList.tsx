import { useState, useEffect, useRef, type ReactNode } from 'react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Separator } from '@/components/ui/separator';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { toast } from '@/components/ui/use-toast';
import {
  User,
  Mail,
  Phone,
  MapPin,
  Building,
  Calendar,
  ArrowLeft,
  Edit,
  UserCheck,
  UserX,
  Clock,
  Shield,
  FileText,
  Trash2,
} from 'lucide-react';
import { User as UserType, MembershipStatus, MembershipTier, MembershipCategory } from '@/types';
import { memberService } from '@/services/memberService';
import { MemberIdentity } from '@/components/members/MemberParts';

interface MemberListProps {
  members: UserType[];
  onMemberSelect: (member: UserType) => void;
  onStatusChange: (memberId: string, newStatus: MembershipStatus, reason?: string) => void;
  onDeleteMember?: (memberId: string) => void;
  onMembersChanged?: () => void;
  /** Shown under the list (the shared pagination footer); hidden while a member's details are open. */
  footer?: ReactNode;
  /** Open this member's details straight away (e.g. clicked on the overview). */
  openMemberId?: string;
}

export const MemberList = ({ members, onMemberSelect, onStatusChange, onDeleteMember, onMembersChanged, footer, openMemberId }: MemberListProps) => {
  const [selectedMember, setSelectedMember] = useState<UserType | null>(null);
  const [isEditing, setIsEditing] = useState(false);
  const [validityDate, setValidityDate] = useState('');
  const [validityReason, setValidityReason] = useState('');
  const [savingValidity, setSavingValidity] = useState(false);
  const [tierOptions, setTierOptions] = useState<Array<{ tier: string; name: string; isActive?: boolean }>>([]);
  const [editForm, setEditForm] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    organization: '',
    jobTitle: '',
    city: '',
    country: '',
  });

  // Sync selectedMember with updated members array
  useEffect(() => {
    memberService.getMembershipConfig()
      .then((rows: any[]) => setTierOptions((rows || []).filter((r) => r.isActive !== false)))
      .catch(() => setTierOptions([]));
  }, []);
  // Keep the open member in step with the list after a refresh. The directory is paged, so the member may not be
  // on the page that was reloaded (a filter or a status change can move them): then they are read directly, and
  // the details close only when the member no longer exists.
  const selectedRef = useRef(selectedMember);
  selectedRef.current = selectedMember;
  useEffect(() => {
    const current = selectedRef.current;
    if (!current) return;
    const updatedMember = members.find(m => m.id === current.id);
    if (updatedMember) {
      // Do not overwrite editForm to avoid losing unsaved changes if a background refresh happens
      setSelectedMember(updatedMember);
      return;
    }
    let alive = true;
    memberService.getMemberById(current.id).then((fresh) => {
      if (!alive) return;
      if (fresh) setSelectedMember(fresh);
      else { setSelectedMember(null); setIsEditing(false); }
    });
    return () => { alive = false; };
  }, [members]);

  const handleMemberClick = (member: UserType) => {
    setSelectedMember(member);
    setIsEditing(false);
    setEditForm({
      firstName: member.firstName,
      lastName: member.lastName,
      email: member.email,
      phone: member.phone || '',
      organization: member.organization || '',
      jobTitle: member.jobTitle || '',
      city: member.city || '',
      country: member.country || '',
    });
  };

  // Arriving from the overview with a member to open.
  useEffect(() => {
    if (!openMemberId) return;
    let alive = true;
    memberService.getMemberById(openMemberId).then((m) => { if (alive && m) handleMemberClick(m); });
    return () => { alive = false; };
  }, [openMemberId]);

  const handleBackToList = () => {
    setSelectedMember(null);
    setIsEditing(false);
  };

  const handleEdit = () => {
    setIsEditing(true);
  };

  const handleSave = async () => {
    if (!selectedMember) return;
    
    try {
      const updatedMember = await memberService.updateMemberProfile(selectedMember.id, editForm);
      if (updatedMember) {
        toast({
          title: 'Profile Updated',
          description: 'Member profile has been updated successfully',
        });
        
        setIsEditing(false);
        setSelectedMember(updatedMember);
        // Refresh the member list by triggering onMemberSelect passing the updated member?
        // Actually, MemberList doesn't own the 'members' array. The parent should reload.
        // For now, we update local selectedMember.
      }
    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to update profile',
        variant: 'destructive',
      });
    }
  };

  // Admin override of tier and/or category (admin-only route; does not create a payment record).
  // NOTE: this starts a fresh subscription period from today, as the old inline tier change did.
  const applyTierCategory = async (tier: string, category?: string) => {
    if (!selectedMember) return;
    const reason = (window.prompt('Why is this change being made without a payment? (required, it is recorded under Manual changes)') || '').trim();
    if (reason.length < 5) {
      toast({ title: 'Not changed', description: 'A reason of at least 5 characters is required.', variant: 'destructive' });
      return;
    }
    try {
      const allTiers = await memberService.getMembershipConfig();
      const tierConfig = allTiers.find((t: any) => t.tier === tier);
      if (!tierConfig) throw new Error(`Tier "${tier}" is not configured. Check Settings > Tiers.`);
      await memberService.createSubscription({
        userId: selectedMember.id,
        tier: tier as MembershipTier,
        amount: tierConfig.price,
        billingPeriod: tierConfig.billingPeriod,
        paymentMethod: 'Admin Override',
        reason,
        ...(category ? { category } : {}),
      });
      toast({
        title: 'Updated',
        description: category ? `Category set to ${category} (${tier})` : `Tier set to ${tier}`,
      });
      onMembersChanged?.(); // reload from the server so the screen shows the saved values
    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error && error.message ? error.message : 'Failed to update',
        variant: 'destructive',
      });
    }
  };

  const handleStatusChange = (newStatus: MembershipStatus) => {
    if (!selectedMember) return;
    
    // Instead of using a prompt, we just pass the new status and let the parent open its dialog
    onStatusChange(selectedMember.id, newStatus);
    
    // We do NOT update the local selectedMember membershipStatus instantly here, 
    // because the parent will update the status via the Dialog and reload the members.
    // If we updated it here, it would show as changed before the user even clicked 'Save' in the dialog.
  };

  const getStatusBadge = (member: UserType) => {
    const status = member.membershipStatus;
    const isApproved = member.registrationStatus === 'approved';
    const isPendingPayment = status === 'pending' && isApproved;

    const variants = {
      active: 'bg-green-100 text-green-800 hover:bg-green-100',
      pending: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      inactive: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
      suspended: 'bg-red-100 text-red-800 hover:bg-red-100',
      expired: 'bg-orange-100 text-orange-800 hover:bg-orange-100',
    };

    if (isPendingPayment) {
      return (
        <Badge className="bg-blue-100 text-blue-800 hover:bg-blue-100">
          Approved (Unpaid)
        </Badge>
      );
    }

    return <Badge className={variants[status]}>{status}</Badge>;
  };

  const getTierBadge = (tier: MembershipTier) => {
    const variants = {
      bronze: 'bg-orange-100 text-orange-800 hover:bg-orange-100',
      silver: 'bg-gray-100 text-gray-800 hover:bg-gray-100',
      gold: 'bg-yellow-100 text-yellow-800 hover:bg-yellow-100',
      student: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      institution: 'bg-indigo-100 text-indigo-800 hover:bg-indigo-100',
    };
    return <Badge className={variants[tier]}>{tier}</Badge>;
  };

  const getCategoryBadge = (category: MembershipCategory) => {
    const variants = {
      individual: 'bg-blue-100 text-blue-800 hover:bg-blue-100',
      student: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',
      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',
    };
    return <Badge className={variants[category]}>{category}</Badge>;
  };

  // List View
  const ListView = () => (
    <div className="space-y-2">
      {members.map((member) => (
        <Card
          key={member.id}
          className="cursor-pointer transition-colors duration-150 hover:bg-gray-50 active:bg-gray-100"
          onClick={() => handleMemberClick(member)}
        >
          <CardContent className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <MemberIdentity member={member} className="min-w-0 flex-1 basis-64" />
              <div className="text-right">
                {member.organization && <p className="text-sm text-gray-600">{member.organization}</p>}
                <p className="text-xs text-gray-500">
                  {member.city ? `${member.city}, ${member.country}` : 'Location not specified'}
                </p>
                <p className="text-xs text-gray-500">
                  Member since {new Date(member.createdAt).toLocaleDateString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      ))}
    </div>
  );

  // Detailed Grid View
  const DetailView = () => {
    if (!selectedMember) return null;

    return (
      <div className="space-y-6 min-w-0">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Button variant="ghost" onClick={handleBackToList}>
            <ArrowLeft className="w-4 h-4 mr-2" />
            Back to List
          </Button>
          <div className="flex flex-wrap gap-2">
            <Button onClick={isEditing ? handleSave : handleEdit}>
              {isEditing ? (
                <>
                  <FileText className="w-4 h-4 mr-2" />
                  Save Changes
                </>
              ) : (
                <>
                  <Edit className="w-4 h-4 mr-2" />
                  Edit Profile
                </>
              )}
            </Button>
            {onDeleteMember && (
              <Button
                variant="outline"
                className="text-red-600 border-red-600 hover:bg-red-50"
                onClick={() => {
                  if (window.confirm('Are you sure you want to delete this member?')) {
                    onDeleteMember(selectedMember.id);
                    handleBackToList();
                  }
                }}
              >
                <Trash2 className="w-4 h-4 mr-2" />
                Delete
              </Button>
            )}
            <Button
              variant="outline"
              onClick={() => handleStatusChange('suspended')}
              className="text-red-600 border-red-600 hover:bg-red-50"
            >
              <UserX className="w-4 h-4 mr-2" />
              Suspend
            </Button>
          </div>
        </div>

        {/* Member Overview Card */}
        <Card>
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4">
                <Avatar className="h-16 w-16">
                  <AvatarFallback className="bg-blue-100 text-blue-600 text-xl">
                    {selectedMember.firstName[0]}{selectedMember.lastName[0]}
                  </AvatarFallback>
                </Avatar>
                <div>
                  <CardTitle>{selectedMember.firstName} {selectedMember.lastName}</CardTitle>
                  <p className="text-gray-600">{selectedMember.email}</p>
                  <div className="flex gap-2 mt-2">
                    {getStatusBadge(selectedMember)}
                    {getTierBadge(selectedMember.membershipTier)}
                    {selectedMember.membershipCategory && getCategoryBadge(selectedMember.membershipCategory)}
                  </div>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-gray-600">Member Since</p>
                <p className="font-medium">{new Date(selectedMember.createdAt).toLocaleDateString()}</p>
              </div>
            </div>
          </CardHeader>
        </Card>

        {/* Personal Information */}
        <div className="grid md:grid-cols-2 gap-6">
          <Card>
            <CardHeader>
              <CardTitle>Personal Information</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label className="text-gray-600">First Name</Label>
                  {isEditing ? (
                    <Input
                      value={editForm.firstName}
                      onChange={(e) => setEditForm({ ...editForm, firstName: e.target.value })}
                    />
                  ) : (
                    <p className="font-medium text-gray-900">{selectedMember.firstName}</p>
                  )}
                </div>
                <div className="space-y-2">
                  <Label className="text-gray-600">Last Name</Label>
                  {isEditing ? (
                    <Input
                      value={editForm.lastName}
                      onChange={(e) => setEditForm({ ...editForm, lastName: e.target.value })}
                    />
                  ) : (
                    <p className="font-medium text-gray-900">{selectedMember.lastName}</p>
                  )}
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Email</Label>
                <div className="flex items-center gap-2">
                  <Mail className="w-4 h-4 text-gray-400" />
                  <p className="font-medium text-gray-900">{selectedMember.email}</p>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Phone</Label>
                {isEditing ? (
                  <Input
                    value={editForm.phone}
                    onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                    placeholder="Enter phone number"
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <Phone className="w-4 h-4 text-gray-400" />
                    <p className="font-medium text-gray-900">{selectedMember.phone || 'Not provided'}</p>
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Date of Birth</Label>
                <p className="font-medium text-gray-900">
                  {selectedMember.dateOfBirth ? new Date(selectedMember.dateOfBirth).toLocaleDateString() : 'Not provided'}
                </p>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Professional Details</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-2">
                <Label className="text-gray-600">Organization</Label>
                {isEditing ? (
                  <Input
                    value={editForm.organization}
                    onChange={(e) => setEditForm({ ...editForm, organization: e.target.value })}
                    placeholder="Enter organization"
                  />
                ) : (
                  <div className="flex items-center gap-2">
                    <Building className="w-4 h-4 text-gray-400" />
                    <p className="font-medium text-gray-900">{selectedMember.organization || 'Not provided'}</p>
                  </div>
                )}
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Job Title</Label>
                {isEditing ? (
                  <Input
                    value={editForm.jobTitle}
                    onChange={(e) => setEditForm({ ...editForm, jobTitle: e.target.value })}
                    placeholder="Enter job title"
                  />
                ) : (
                  <p className="font-medium text-gray-900">{selectedMember.jobTitle || 'Not provided'}</p>
                )}
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Location</Label>
                {isEditing ? (
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      value={editForm.city}
                      onChange={(e) => setEditForm({ ...editForm, city: e.target.value })}
                      placeholder="City"
                    />
                    <Input
                      value={editForm.country}
                      onChange={(e) => setEditForm({ ...editForm, country: e.target.value })}
                      placeholder="Country"
                    />
                  </div>
                ) : (
                  <div className="flex items-center gap-2">
                    <MapPin className="w-4 h-4 text-gray-400" />
                    <p className="font-medium text-gray-900">
                      {selectedMember.city && selectedMember.country 
                        ? `${selectedMember.city}, ${selectedMember.country}` 
                        : 'Location not specified'}
                    </p>
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Membership Details */}
        <Card>
          <CardHeader>
            <CardTitle>Membership Details</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label className="text-gray-600">Status</Label>
                <div className="flex items-center gap-2">
                  {getStatusBadge(selectedMember)}
                  <Button
                    size="sm"
                    variant="outline"
                    onClick={() => {
                      const newStatus = selectedMember.membershipStatus === 'active' ? 'suspended' : 'active';
                      handleStatusChange(newStatus);
                    }}
                  >
                    {selectedMember.membershipStatus === 'active' ? (
                      <>
                        <UserX className="w-4 h-4 mr-1" />
                        Suspend
                      </>
                    ) : (
                      <>
                        <UserCheck className="w-4 h-4 mr-1" />
                        Activate
                      </>
                    )}
                  </Button>
                </div>
              </div>
              
              <div className="space-y-2">
<Label className="text-gray-600">Tier</Label>
                <div className="flex items-center gap-2">
                  {getTierBadge(selectedMember.membershipTier)}
                  {(selectedMember.membershipCategory || 'individual') === 'individual' ? (
                    <Select value="" onValueChange={(newTier) => applyTierCategory(newTier)}>
                      <SelectTrigger className="w-[120px] h-8 text-xs">
                        <SelectValue placeholder="Change Tier" />
                      </SelectTrigger>
                      <SelectContent>
                        {tierOptions.filter((t) => ['bronze', 'silver', 'gold'].includes(t.tier)).length === 0 ? (
                          <SelectItem value="__none" disabled>No tiers configured</SelectItem>
                        ) : (
                          tierOptions
                            .filter((t) => ['bronze', 'silver', 'gold'].includes(t.tier))
                            .map((t) => (
                              <SelectItem key={t.tier} value={t.tier}>{t.name}</SelectItem>
                            ))
                        )}
                      </SelectContent>
                    </Select>
                  ) : (
                    <span className="text-xs text-gray-500">Fixed fee, no tier choice</span>
                  )}
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-gray-600">Category</Label>
                <div className="flex items-center gap-2">
                  {getCategoryBadge(selectedMember.membershipCategory || 'individual')}
                  <Select
                    value=""
                    onValueChange={(newCategory) => {
                      const current = selectedMember.membershipCategory || 'individual';
                      if (newCategory === current) return;
                      if (!window.confirm(`Change category from ${current} to ${newCategory}? This also starts a new subscription period.`)) return;
                      const tier =
                        newCategory === 'student' ? 'student'
                        : newCategory === 'institutional' ? 'institutional'
                        : (['bronze', 'silver', 'gold'].includes(selectedMember.membershipTier) ? selectedMember.membershipTier : 'bronze');
                      applyTierCategory(tier, newCategory);
                    }}
                  >
                    <SelectTrigger className="w-[130px] h-8 text-xs">
                      <SelectValue placeholder="Change Category" />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="individual">individual</SelectItem>
                      <SelectItem value="student">student</SelectItem>
                      <SelectItem value="institutional">institutional</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-gray-600">Associate Member</Label>
                <div className="flex items-center gap-2">
                  <Badge className={selectedMember.isAssociate ? 'bg-amber-100 text-amber-800 hover:bg-amber-100' : 'bg-gray-100 text-gray-700 hover:bg-gray-100'}>
                    {selectedMember.isAssociate ? 'Associate (50% fee)' : 'Standard'}
                  </Badge>
                  <Button
                    size="sm"
                    variant="outline"
                    className="h-8 text-xs"
                    onClick={async () => {
                      const next = !selectedMember.isAssociate;
                      const ok = await memberService.updateAssociate(selectedMember.id, next);
                      if (ok) {
                        toast({ title: 'Updated', description: next ? 'Marked as associate (50% fee)' : 'Set to standard member' });
                        setSelectedMember({ ...selectedMember, isAssociate: next });
                        onMembersChanged?.();
                      } else {
                        toast({ title: 'Error', description: 'Failed to update associate status', variant: 'destructive' });
                      }
                    }}
                  >
                    {selectedMember.isAssociate ? 'Remove Associate' : 'Mark as Associate'}
                  </Button>
                </div>
              </div>
              <div className="space-y-2">
                <Label className="text-gray-600">Membership Validity (Expiry)</Label>
                <p className="text-sm font-medium text-gray-900">
                  Valid until: {selectedMember.currentValidUntil ? new Date(selectedMember.currentValidUntil).toLocaleDateString() : 'Not set'}
                </p>
                <p className="text-xs text-gray-500">For offline payments (bank/cheque/cash) or corrections. Sets the member active until this date.</p>
                <Input type="date" value={validityDate} onChange={e => setValidityDate(e.target.value)} className="text-gray-900 [color-scheme:light] h-8 text-xs" />
                <Input placeholder="Reason (required) — e.g. Paid K300 cash, receipt #123" value={validityReason} onChange={e => setValidityReason(e.target.value)} className="h-8 text-xs" />
                <Button size="sm" variant="outline" className="h-8 text-xs" disabled={savingValidity || !validityDate || !validityReason.trim()}
                  onClick={async () => {
                    setSavingValidity(true);
                    const ok = await memberService.updateValidity(selectedMember.id, validityDate, validityReason.trim());
                    setSavingValidity(false);
                    if (ok) { toast({ title: "Validity Updated", description: `Member active until ${validityDate}` }); setValidityDate(""); setValidityReason(""); onMembersChanged?.(); }
                    else toast({ title: "Error", description: "Failed to update validity", variant: "destructive" });
                  }}>
                  {savingValidity ? "Saving..." : "Update Validity"}
                </Button>
              </div>
            </div>
            
            <Separator className="my-4" />
            
            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label className="text-gray-600">Member Since</Label>
                <div className="flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-gray-400" />
                  <p className="font-medium text-gray-900">
                    {new Date(selectedMember.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              
              {selectedMember.registrationDate && (
                <div className="space-y-2">
                  <Label className="text-gray-600">Registration Date</Label>
                  <p className="font-medium text-gray-900">
                    {new Date(selectedMember.registrationDate).toLocaleDateString()}
                  </p>
                </div>
              )}
              
              {selectedMember.approvalDate && (
                <div className="space-y-2">
                  <Label className="text-gray-600">Approval Date</Label>
                  <p className="font-medium text-gray-900">
                    {new Date(selectedMember.approvalDate).toLocaleDateString()}
                  </p>
                </div>
              )}
            </div>
          </CardContent>
        </Card>

        {/* Account Information */}
        <Card>
          <CardHeader>
            <CardTitle>Account Information</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="grid md:grid-cols-3 gap-6">
              <div className="space-y-2">
                <Label className="text-gray-600">Role</Label>
                <div className="flex items-center gap-2">
                  <Shield className="w-4 h-4 text-gray-400" />
                  <p className="font-medium text-gray-900 capitalize">{selectedMember.role}</p>
                </div>
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Last Login</Label>
                <p className="font-medium text-gray-900">
                  {selectedMember.lastLogin ? new Date(selectedMember.lastLogin).toLocaleString() : 'Never'}
                </p>
              </div>
              
              <div className="space-y-2">
                <Label className="text-gray-600">Last Updated</Label>
                <p className="font-medium text-gray-900">
                  {new Date(selectedMember.updatedAt).toLocaleString()}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className="space-y-6 min-w-0">
      {selectedMember ? DetailView() : <div className="min-w-0">{ListView()}{footer}</div>}
    </div>
  );
};
