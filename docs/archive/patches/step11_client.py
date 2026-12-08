#!/usr/bin/env python3
"""Step 11 (client): show WHY a payment failed, stop logging people out when the server is merely slow,
remove the dead legacy backup screen. Run from the project root."""
import sys, subprocess

def load(p): return open(p, encoding='utf-8').read()

def patch(path, pairs):
    s = load(path)
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written to this file."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

patch('src/services/memberService.ts', [
 ("status response may carry a failure message",
  "  async getMobileMoneyCollectionStatus(referenceId: string): Promise<{\n    referenceId: string;\n    status: Payment['status'];\n    provider: MobileMoneyProviderResponse;\n  } | null> {",
  "  async getMobileMoneyCollectionStatus(referenceId: string): Promise<{\n    referenceId: string;\n    status: Payment['status'];\n    message?: string;\n    provider: MobileMoneyProviderResponse;\n  } | null> {"),
])

patch('src/components/dashboard/SubscriptionTab.tsx', [
 ("failed payment: tell the member the reason (insufficient funds, cancelled, wrong PIN, timeout)",
  "        if (statusResult?.status === 'failed') { toast.error('Payment failed or cancelled.'); break; }",
  "        if (statusResult?.status === 'failed') { toast.error(statusResult.message || 'Payment failed or cancelled.', { duration: 12000 }); failedReported = true; break; }"),
 ("track that a failure was already reported",
  "      let completed = false;\n      for (let attempt = 0; attempt < 24; attempt++) {",
  "      let completed = false;\n      let failedReported = false;\n      for (let attempt = 0; attempt < 24; attempt++) {"),
 ("do not also say 'no confirmation yet' after a reported failure",
  "      if (!completed) toast.info('No confirmation yet.",
  "      if (!completed && !failedReported) toast.info('No confirmation yet."),
 ("manual status check: same reason",
  "        toast.dismiss(loadingToastId); toast.error('Payment failed.');",
  "        toast.dismiss(loadingToastId); toast.error(statusResult.message || 'Payment failed.', { duration: 12000 });"),
])

# Login on refresh: only a real 401/403 discards the token.
path = 'src/contexts/AuthContext.tsx'
s = load(path)
start = "  const validateToken = async (token: string) => {"
end = "    } finally {\n      setIsLoading(false);\n    }\n  };\n\n  const login = async (email: string, password: string) => {"
if s.count(start) != 1 or s.count(end) != 1 or s.index(end) < s.index(start):
    print("[FAIL] AuthContext: validateToken block not found exactly once. Nothing written."); sys.exit(1)
a = s.index(start); b = s.index(end) + len(end)
new_block = """  const validateToken = async (token: string) => {
    // Only a real "you are not logged in" answer (401/403) discards the saved token. Before, a slow or
    // restarting server, a 5xx error or a dropped connection wiped it, which logged people out on refresh.
    // Now we retry a few times and keep the token if the server simply cannot be reached.
    try {
      for (let attempt = 0; attempt < 3; attempt++) {
        try {
          const response = await fetch('/api/auth/me', {
            headers: {
              'Authorization': `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
          });
          if (response.ok) {
            const data = await response.json();
            setUser({
              ...data.user,
              permissions: getPermissionsForRole(data.user.role),
            });
            localStorage.setItem('authToken', token);
            return;
          }
          if (response.status === 401 || response.status === 403) {
            localStorage.removeItem('authToken');
            return;
          }
        } catch (error) {
          console.error('Token validation attempt failed:', error);
        }
        await new Promise((resolve) => setTimeout(resolve, 1500));
      }
      // Still unreachable: keep the token so the next refresh works once the server is back.
    } finally {
      setIsLoading(false);
    }
  };

  const login = async (email: string, password: string) => {"""
open(path, 'w', encoding='utf-8').write(s[:a] + new_block + s[b:])
print(f"[OK]   {path}: token is kept unless the server says 401/403 (3 retries)")

# dead legacy backup screen (874 lines, the old fake multi-tab UI): remove only if nothing imports it
import os
legacy = 'src/components/BackupManager.tsx'
if os.path.exists(legacy):
    users = subprocess.run(['grep', '-rln', "components/BackupManager'", 'src'], capture_output=True, text=True).stdout.split()
    users += subprocess.run(['grep', '-rln', "from './BackupManager'", 'src/components', '--include=*.tsx'], capture_output=True, text=True).stdout.split()
    users = [u for u in users if u != legacy]
    if users:
        print(f"[SKIP] {legacy} is still imported by {users}; left in place")
    else:
        os.remove(legacy); print(f"[OK]   {legacy} removed (unused; the working Backup panel is dashboard/BackupManager.tsx)")
print("\nStep-11 client patches applied.")
