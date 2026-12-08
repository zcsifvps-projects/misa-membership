#!/usr/bin/env python3
"""Step 10 (client): draft-reminder card on the Approvals page + graduation date / location in the
application detail panel. Needs DraftReminders.tsx next to this script. Run from the project root."""
import sys, os, shutil

HERE = os.path.dirname(os.path.abspath(__file__))

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

dst = 'src/components/DraftReminders.tsx'
for cand in (os.path.join(HERE, 'DraftReminders.tsx'), 'DraftReminders.tsx'):
    if os.path.exists(cand):
        shutil.copy(cand, dst); print(f"[OK]   {dst} installed"); break
else:
    print("[FAIL] DraftReminders.tsx not found next to this script."); sys.exit(1)

patch('src/services/memberService.ts', [
 ("draft reminder service methods",
  "  // eslint-disable-next-line @typescript-eslint/no-explicit-any\n  async getMyApplication(): Promise<any | null> {",
  "  async getDraftReminderStatus(): Promise<{ eligible: number; emailConfigured: boolean; cooldownDays: number }> {\n"
  "    return fetchJson(`${API_BASE}/admin/draft-reminders`, { method: 'GET' });\n  }\n\n"
  "  async sendDraftReminders(limit = 100): Promise<{ attempted: number; sent: number; failed: number; remaining: number }> {\n"
  "    return fetchJson(`${API_BASE}/admin/draft-reminders`, { method: 'POST', body: JSON.stringify({ limit }) });\n  }\n\n"
  "  // eslint-disable-next-line @typescript-eslint/no-explicit-any\n  async getMyApplication(): Promise<any | null> {"),
])

# application type: fields the detail panel now reads
path = 'src/types/index.ts'
s = open(path, encoding='utf-8').read()
a = s.find('export interface RegistrationApplication {')
b = s.find('\n}\n', a)
if a == -1 or b == -1:
    print("[FAIL] RegistrationApplication interface not found"); sys.exit(1)
block = s[a:b]
add = ''.join(f"  {name}?: string;\n" for name in ('province', 'district', 'expectedGraduation') if f"  {name}?:" not in block)
if add:
    s = s[:b + 1] + add + s[b + 1:]
    open(path, 'w', encoding='utf-8').write(s)
    print(f"[OK]   {path}: RegistrationApplication gains " + ', '.join(l.split('?')[0].strip() for l in add.strip().split('\n')))
else:
    print(f"[SKIP] {path}: fields already present")

patch('src/components/RegistrationApproval.tsx', [
 ("import the reminder card",
  "import { Input } from '@/components/ui/input';",
  "import { Input } from '@/components/ui/input';\nimport { DraftReminders } from '@/components/DraftReminders';"),
 ("show the reminder card at the top of the Approvals page",
  "    <div className=\"space-y-6 min-w-0\">\n      <div className=\"flex flex-wrap items-center justify-between gap-3\">\n        <div>\n          <h2 className=\"text-2xl font-bold text-gray-900\">Registration Approvals</h2>",
  "    <div className=\"space-y-6 min-w-0\">\n      <DraftReminders />\n      <div className=\"flex flex-wrap items-center justify-between gap-3\">\n        <div>\n          <h2 className=\"text-2xl font-bold text-gray-900\">Registration Approvals</h2>"),
 ("individual/student panel: student-aware labels, graduation date, province/district",
"""                  <div>
                    <Label className="text-gray-600">Current Employer</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.currentEmployer || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">Job Title</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.jobTitle || 'N/A'}</p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-gray-600">Supervisor</Label>""",
"""                  <div>
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'School / Institution' : 'Current Employer'}</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.currentEmployer || 'N/A'}</p>
                  </div>
                  <div>
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'Course of Study' : 'Job Title'}</Label>
                    <p className="font-medium text-gray-900">{selectedApplication.jobTitle || 'N/A'}</p>
                  </div>
                  {selectedApplication.membershipTier === 'student' && (
                    <div>
                      <Label className="text-gray-600">Expected Graduation</Label>
                      <p className="font-medium text-gray-900">
                        {selectedApplication.expectedGraduation
                          ? new Date(selectedApplication.expectedGraduation).toLocaleDateString()
                          : 'Not provided'}
                      </p>
                    </div>
                  )}
                  <div>
                    <Label className="text-gray-600">Province / District</Label>
                    <p className="font-medium text-gray-900">
                      {[selectedApplication.province, selectedApplication.district].filter(Boolean).join(' / ') || 'N/A'}
                    </p>
                  </div>
                  <div className="col-span-2">
                    <Label className="text-gray-600">{selectedApplication.membershipTier === 'student' ? 'Academic Supervisor' : 'Supervisor'}</Label>"""),
 ("organisation panel: province/district",
  "                  <div className=\"col-span-2\">\n                    <Label className=\"text-gray-600\">Contact Person</Label>",
  "                  <div>\n                    <Label className=\"text-gray-600\">Province / District</Label>\n                    <p className=\"font-medium text-gray-900\">\n                      {[selectedApplication.province, selectedApplication.district].filter(Boolean).join(' / ') || 'N/A'}\n                    </p>\n                  </div>\n                  <div className=\"col-span-2\">\n                    <Label className=\"text-gray-600\">Contact Person</Label>"),
])
print("\nStep-10 client patches applied.")
