#!/usr/bin/env python3
"""Step 5: type-check fixes found by `tsc` after step 4 (province/district, student audience, dead card code).
Run from the project root. Every anchor must match exactly once."""
import sys

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

# The province/district feature existed in the screens but the User type never declared the fields.
patch('src/types/index.ts', [
 ("User.province / User.district",
  "  isAssociate?: boolean;\n  membershipCategory?: MembershipCategory;\n  avatar?: string;",
  "  isAssociate?: boolean;\n  province?: string;\n  district?: string;\n  membershipCategory?: MembershipCategory;\n  avatar?: string;"),
 ("Announcement.target includes student",
  "  target: 'all' | 'individual' | 'institutional' | 'custom';\n  createdAt: string;",
  "  target: 'all' | 'individual' | 'student' | 'institutional' | 'custom';\n  createdAt: string;"),
])

patch('src/components/MemberProfile.tsx', [
 ("formData has province/district",
  "    address: '',\n    city: '',\n    country: '',\n    postalCode: '',\n    dateOfBirth: '',\n    organization: '',\n    jobTitle: '',\n    bio: '',\n  });",
  "    address: '',\n    city: '',\n    province: '',\n    district: '',\n    country: '',\n    postalCode: '',\n    dateOfBirth: '',\n    organization: '',\n    jobTitle: '',\n    bio: '',\n  });"),
])

patch('src/components/AddMemberDialog.tsx', [
 ("don't send createdAt/updatedAt (server sets them)",
  "        ...formData,\n        createdAt: new Date().toISOString(),\n        updatedAt: new Date().toISOString(),\n        registrationStatus: 'approved',",
  "        ...formData,\n        registrationStatus: 'approved',"),
])

patch('src/components/dashboard/AnnouncementsTab.tsx', [
 ("audience select type includes student",
  "onValueChange={(value: 'all' | 'individual' | 'institutional' | 'custom') => setTarget(value)}",
  "onValueChange={(value: 'all' | 'individual' | 'student' | 'institutional' | 'custom') => setTarget(value)}"),
])

# Card payments were switched off (Mobile Money only) and their state was commented out, but this
# handler still referenced it. It is never called, so remove the dead code.
path = 'src/components/dashboard/SubscriptionTab.tsx'
s = open(path, encoding='utf-8').read()
start = "  const handlePayWithCard = async (tier: MembershipTier) => {"
end = "      toast.error(error instanceof Error ? error.message : 'Card payment failed');\n    } finally { setProcessingTier(null); }\n  };\n\n"
if s.count(start) != 1 or s.count(end) != 1 or s.count("handlePayWithCard") != 1:
    print("[FAIL] SubscriptionTab: dead handler not found exactly once, or it is referenced elsewhere. Nothing written."); sys.exit(1)
a = s.index(start); b = s.index(end) + len(end)
s = s[:a] + "  // (Card payments are disabled: Mobile Money only. The old card handler was removed.)\n\n" + s[b:]
open(path, 'w', encoding='utf-8').write(s)
print(f"[OK]   {path}: removed dead card-payment handler")
print("\nStep-5 patches applied.")
