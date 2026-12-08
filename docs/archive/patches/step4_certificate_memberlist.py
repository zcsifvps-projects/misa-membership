#!/usr/bin/env python3
"""Step 4: recovered certificate (mobile PDF) + admin tier/category/validity UI on the CURRENT MemberList.
Run from the project root after steps 1-3, with MembershipCertificate_FINAL.tsx next to this script.
Every anchor must match exactly once; on any mismatch nothing is written to that file."""
import sys, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))

def load(path):
    return open(path, encoding='utf-8').read()

def once(s, path, label, old):
    n = s.count(old)
    if n != 1:
        print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written to this file."); sys.exit(1)

def patch(path, pairs):
    s = load(path)
    for label, old, new in pairs:
        once(s, path, label, old)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

def replace_between(path, label, start, end, new_text):
    """Replace from the line containing `start` through the end of `end` (both must occur once)."""
    s = load(path)
    once(s, path, label + ' (start)', start)
    once(s, path, label + ' (end)', end)
    a = s.index(start)
    a = s.rfind('\n', 0, a) + 1                # start of the line containing `start`
    b = s.index(end) + len(end)
    if b <= a:
        print(f"[FAIL] {path}: '{label}' end before start"); sys.exit(1)
    s = s[:a] + new_text + s[b:]
    open(path, 'w', encoding='utf-8').write(s)
    print(f"[OK]   {path}: {label}")

# ── 1. Certificate: recovered final version (desktop print + mobile html2canvas/jsPDF) ──────────
src = None
for cand in (os.path.join(HERE, 'MembershipCertificate_FINAL.tsx'), 'MembershipCertificate_FINAL.tsx'):
    if os.path.exists(cand): src = cand; break
if not src:
    print("[FAIL] MembershipCertificate_FINAL.tsx not found next to this script."); sys.exit(1)
shutil.copy('src/components/MembershipCertificate.tsx', 'src/components/MembershipCertificate.tsx.before_step4')
shutil.copy(src, 'src/components/MembershipCertificate.tsx')
print("[OK]   src/components/MembershipCertificate.tsx replaced (old copy kept as .before_step4)")

# ── 2. Types: 'student' is a real category in the database ───────────────────────────────────────
patch('src/types/index.ts', [
 ("MembershipCategory includes student",
  "export type MembershipCategory = 'individual' | 'institutional';",
  "export type MembershipCategory = 'individual' | 'student' | 'institutional';"),
])
patch('src/pages/Dashboard.tsx', [
 ("byCategory has student",
  "    byCategory: {\n      individual: 0,\n      institutional: 0,\n    },",
  "    byCategory: {\n      individual: 0,\n      student: 0,\n      institutional: 0,\n    },"),
])

# ── 3. MemberManagement: show the real delete error (recovered patch) + let MemberList refresh it ─
patch('src/components/MemberManagement.tsx', [
 ("delete error shows server message (recovered patch)",
"""    } catch (error) {
      toast({
        title: 'Error',
        description: 'Failed to delete member.',
        variant: 'destructive',
      });
      loadMembers(); // Revert on failure
    }
  };""",
"""    } catch (error) {
      toast({
        title: 'Error',
        description: error instanceof Error && error.message
          ? error.message
          : 'Failed to delete member.',
        variant: 'destructive',
      });
      loadMembers(); // Revert on failure
    }
  };"""),
 ("category badge: student colour",
  "      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',\n    };",
  "      student: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',\n      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',\n    };"),
 ("pass onMembersChanged to MemberList",
  "              onDeleteMember={handleDeleteMember}\n            />",
  "              onDeleteMember={handleDeleteMember}\n              onMembersChanged={() => { loadMembers(); loadStats(); }}\n            />"),
])

# ── 4. MemberList (current 632-line version): scoped Tier, editable Category, Valid Until ────────
ML = 'src/components/MemberList.tsx'
patch(ML, [
 ("prop onMembersChanged",
  "  onDeleteMember?: (memberId: string) => void;\n}\n\nexport const MemberList = ({ members, onMemberSelect, onStatusChange, onDeleteMember }: MemberListProps) => {",
  "  onDeleteMember?: (memberId: string) => void;\n  onMembersChanged?: () => void;\n}\n\nexport const MemberList = ({ members, onMemberSelect, onStatusChange, onDeleteMember, onMembersChanged }: MemberListProps) => {"),
 ("category badge: student colour",
  "      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',\n    };",
  "      student: 'bg-emerald-100 text-emerald-800 hover:bg-emerald-100',\n      institutional: 'bg-purple-100 text-purple-800 hover:bg-purple-100',\n    };"),
 ("helper: applyTierCategory",
  "  const handleStatusChange = (newStatus: MembershipStatus) => {",
"""  // Admin override of tier and/or category (admin-only route; does not create a payment record).
  // NOTE: this starts a fresh subscription period from today, as the old inline tier change did.
  const applyTierCategory = async (tier: string, category?: string) => {
    if (!selectedMember) return;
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

  const handleStatusChange = (newStatus: MembershipStatus) => {"""),
 ("validity widget: show current Valid Until",
  '<Label className="text-gray-600">Membership Validity (Expiry)</Label>',
  '<Label className="text-gray-600">Membership Validity (Expiry)</Label>\n                <p className="text-sm font-medium text-gray-900">\n                  Valid until: {selectedMember.currentValidUntil ? new Date(selectedMember.currentValidUntil).toLocaleDateString() : \'Not set\'}\n                </p>'),
 ("refresh after validity update",
  'setValidityDate(""); setValidityReason(""); }',
  'setValidityDate(""); setValidityReason(""); onMembersChanged?.(); }'),
 ("refresh after associate toggle",
  "setSelectedMember({ ...selectedMember, isAssociate: next });",
  "setSelectedMember({ ...selectedMember, isAssociate: next });\n                        onMembersChanged?.();"),
])

replace_between(ML, "Tier scoped to category + editable Category",
  '<Label className="text-gray-600">Tier</Label>',
  "<Label className=\"text-gray-600\">Category</Label>\n                {getCategoryBadge(selectedMember.membershipCategory || 'individual')}",
"""<Label className="text-gray-600">Tier</Label>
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
                </div>"""
)
print("\nStep-4 patches applied. Now run:  npm install html2canvas jspdf --legacy-peer-deps")
