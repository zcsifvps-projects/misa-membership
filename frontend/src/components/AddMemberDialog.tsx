import { useState } from 'react';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { toast } from '@/components/ui/use-toast';
import { UserPlus, Save, X } from 'lucide-react';
import { memberService } from '@/services/memberService';
import { MembershipStatus, MembershipTier, MembershipCategory, UserRole } from '@/types';

interface AddMemberDialogProps {
  onMemberAdded: () => void;
  trigger?: React.ReactNode;
}

export const AddMemberDialog = ({ onMemberAdded, trigger }: AddMemberDialogProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [membershipStart, setMembershipStart] = useState<'awaiting_payment' | 'complimentary'>('awaiting_payment');
  const [complimentaryReason, setComplimentaryReason] = useState('');
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    dateOfBirth: '',
    address: '',
    city: '',
    country: '',
    postalCode: '',
    organization: '',
    jobTitle: '',
    membershipCategory: 'individual' as MembershipCategory,
    membershipTier: 'bronze' as MembershipTier,
    membershipStatus: 'active' as MembershipStatus,
    role: 'member' as UserRole,
    bio: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    
    // Validation
    if (!formData.firstName || !formData.lastName || !formData.email) {
      toast({
        title: 'Validation Error',
        description: 'Please fill in all required fields',
        variant: 'destructive',
      });
      return;
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(formData.email)) {
      toast({
        title: 'Validation Error',
        description: 'Please enter a valid email address',
        variant: 'destructive',
      });
      return;
    }

    if (membershipStart === 'complimentary' && complimentaryReason.trim().length < 5) {
      toast({ title: 'Reason needed', description: 'Say why this membership is free of charge.', variant: 'destructive' });
      return;
    }

    setIsSubmitting(true);
    try {
      // Create new member (the server decides status and role; membershipStatus here is ignored)
      const newMember = await memberService.createMember({
        ...formData,
        registrationStatus: 'approved',
        registrationDate: new Date().toISOString(),
        approvalDate: new Date().toISOString(),
        membershipStart,
        complimentaryReason: membershipStart === 'complimentary' ? complimentaryReason.trim() : undefined,
      } as Parameters<typeof memberService.createMember>[0]);

      toast({
        title: 'Member Added',
        description: `${newMember.firstName} ${newMember.lastName} has been added${membershipStart === 'complimentary' ? ' with a complimentary membership' : '. Their membership starts when finance records the payment'}. ` +
          ((newMember as { inviteSent?: boolean }).inviteSent
            ? 'An email was sent so they can set their password.'
            : 'No invite email went out, so ask them to use "Forgot password" on the login page.'),
      });

      // Reset form
      setFormData({
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        dateOfBirth: '',
        address: '',
        city: '',
        country: '',
        postalCode: '',
        organization: '',
        jobTitle: '',
        membershipCategory: 'individual',
        membershipTier: 'bronze',
        membershipStatus: 'active',
        role: 'member',
        bio: '',
      });

      setMembershipStart('awaiting_payment');
      setComplimentaryReason('');
      setIsOpen(false);
      onMemberAdded();
    } catch (error) {
      toast({
        title: 'Could not add member',
        description: error instanceof Error && error.message ? error.message : 'Failed to add member',
        variant: 'destructive',
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleInputChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const defaultTrigger = (
    <Button>
      <UserPlus className="w-4 h-4 mr-2" />
      Add Member
    </Button>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || defaultTrigger}
      </DialogTrigger>
      <DialogContent className="max-w-4xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Add New Member</DialogTitle>
          <DialogDescription>
            Create a new member account with complete profile information
          </DialogDescription>
        </DialogHeader>
        
        <form onSubmit={handleSubmit} className="space-y-6 py-4">
          <div className="grid md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <Label htmlFor="firstName">First Name *</Label>
              <Input
                id="firstName"
                value={formData.firstName}
                onChange={(e) => handleInputChange('firstName', e.target.value)}
                placeholder="Enter first name"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="lastName">Last Name *</Label>
              <Input
                id="lastName"
                value={formData.lastName}
                onChange={(e) => handleInputChange('lastName', e.target.value)}
                placeholder="Enter last name"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="email">Email *</Label>
              <Input
                id="email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="Enter email address"
                required
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="phone">Phone</Label>
              <Input
                id="phone"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="Enter phone number"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="dateOfBirth">Date of Birth</Label>
              <Input
                id="dateOfBirth"
                type="date"
                value={formData.dateOfBirth}
                onChange={(e) => handleInputChange('dateOfBirth', e.target.value)}
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="organization">Organization</Label>
              <Input
                id="organization"
                value={formData.organization}
                onChange={(e) => handleInputChange('organization', e.target.value)}
                placeholder="Enter organization name"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="jobTitle">Job Title</Label>
              <Input
                id="jobTitle"
                value={formData.jobTitle}
                onChange={(e) => handleInputChange('jobTitle', e.target.value)}
                placeholder="Enter job title"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="membershipCategory">Membership Category</Label>
              <Select
                value={formData.membershipCategory}
                onValueChange={(value) => handleInputChange('membershipCategory', value)}
              >
                <SelectTrigger id="membershipCategory">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="individual">Individual</SelectItem>
                  <SelectItem value="institutional">Institutional</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="membershipTier">Membership Tier</Label>
              <Select
                value={formData.membershipTier}
                onValueChange={(value) => handleInputChange('membershipTier', value)}
              >
                <SelectTrigger id="membershipTier">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="bronze">Bronze</SelectItem>
                  <SelectItem value="silver">Silver</SelectItem>
                  <SelectItem value="gold">Gold</SelectItem>
                  <SelectItem value="student">Student</SelectItem>
                  <SelectItem value="institutional">Institutional</SelectItem>
                </SelectContent>
              </Select>
            </div>
            
            {/* How the membership starts. Administrators never record payments (finance does), so a paying member is
                created "awaiting payment" and finance records the money with the date it was received. */}
            <fieldset className="space-y-2 md:col-span-2">
              <legend className="text-sm font-medium leading-none">How does this membership start?</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {([
                  { v: 'awaiting_payment', t: 'Awaiting payment', d: 'Finance records the payment (with the date the money was received). That starts the membership and issues the member number and receipt.' },
                  { v: 'complimentary', t: 'Complimentary (no fee)', d: 'Active straight away for one year, free of charge. A reason is required and kept in the audit log. Not counted as revenue.' },
                ] as const).map((o) => (
                  <label key={o.v} className={`flex cursor-pointer items-start gap-3 rounded-md border p-3 text-sm ${membershipStart === o.v ? 'border-blue-600 bg-blue-50' : 'border-gray-200'}`}>
                    <input type="radio" name="membershipStart" value={o.v} checked={membershipStart === o.v} onChange={() => setMembershipStart(o.v)} className="mt-1" />
                    <span><span className="block font-medium text-gray-900">{o.t}</span><span className="text-gray-600">{o.d}</span></span>
                  </label>
                ))}
              </div>
              {membershipStart === 'complimentary' && (
                <div className="space-y-1 pt-1">
                  <Label htmlFor="complimentaryReason">Reason it is free of charge *</Label>
                  <Textarea id="complimentaryReason" rows={2} maxLength={500} value={complimentaryReason} onChange={(e) => setComplimentaryReason(e.target.value)} placeholder="e.g. Honorary membership approved by the Board on 2 December 2026" />
                </div>
              )}
            </fieldset>
            
            <div className="space-y-2">
              <Label htmlFor="role">Role</Label>
              <Select
                value={formData.role}
                onValueChange={(value) => handleInputChange('role', value)}
              >
                <SelectTrigger id="role">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="member">Member</SelectItem>
                  <SelectItem value="admin">Admin</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="address">Address</Label>
            <Input
              id="address"
              value={formData.address}
              onChange={(e) => handleInputChange('address', e.target.value)}
              placeholder="Enter street address"
            />
          </div>
          
          <div className="grid md:grid-cols-3 gap-4">
            <div className="space-y-2">
              <Label htmlFor="city">City</Label>
              <Input
                id="city"
                value={formData.city}
                onChange={(e) => handleInputChange('city', e.target.value)}
                placeholder="Enter city"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="country">Country</Label>
              <Input
                id="country"
                value={formData.country}
                onChange={(e) => handleInputChange('country', e.target.value)}
                placeholder="Enter country"
              />
            </div>
            
            <div className="space-y-2">
              <Label htmlFor="postalCode">Postal Code</Label>
              <Input
                id="postalCode"
                value={formData.postalCode}
                onChange={(e) => handleInputChange('postalCode', e.target.value)}
                placeholder="Enter postal code"
              />
            </div>
          </div>
          
          <div className="space-y-2">
            <Label htmlFor="bio">Bio</Label>
            <Textarea
              id="bio"
              value={formData.bio}
              onChange={(e) => handleInputChange('bio', e.target.value)}
              placeholder="Enter a brief bio"
              rows={3}
            />
          </div>
        </form>
        
        <DialogFooter>
          <Button
            type="button"
            variant="outline"
            onClick={() => setIsOpen(false)}
            disabled={isSubmitting}
          >
            <X className="w-4 h-4 mr-2" />
            Cancel
          </Button>
          <Button
            type="submit"
            onClick={handleSubmit}
            disabled={isSubmitting}
          >
            {isSubmitting ? (
              <>
                <Save className="w-4 h-4 mr-2 animate-spin" />
                Adding...
              </>
            ) : (
              <>
                <Save className="w-4 h-4 mr-2" />
                Add Member
              </>
            )}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};