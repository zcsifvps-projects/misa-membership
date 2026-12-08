#!/usr/bin/env python3
"""Step 8 (client): route /register to the wizard, send unfinished members there after login,
and show the server's explanation on the login page. Run from the project root.
Needs src/pages/RegistrationWizard.tsx (download it alongside) to be in place."""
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

# the wizard page itself
dst = 'src/pages/RegistrationWizard.tsx'
if not os.path.exists(dst):
    for cand in (os.path.join(HERE, 'RegistrationWizard.tsx'), 'RegistrationWizard.tsx'):
        if os.path.exists(cand):
            shutil.copy(cand, dst); print(f"[OK]   {dst} installed"); break
    else:
        print("[FAIL] RegistrationWizard.tsx not found next to this script (and not yet in src/pages)."); sys.exit(1)
else:
    print(f"[SKIP] {dst} already present (not overwritten)")

patch('src/App.tsx', [
 ("import the wizard",
  'import Register from "./pages/Register";',
  'import RegistrationWizard from "./pages/RegistrationWizard";'),
 ("/register serves the wizard (old Register.tsx stays in the repo as a fallback)",
  '<Route path="/register" element={<Register />} />',
  '<Route path="/register" element={<RegistrationWizard />} />'),
])

patch('src/pages/Dashboard.tsx', [
 ("unfinished or info-requested members continue in the wizard",
  '  if (!user) {\n    return <Navigate to="/login" replace />;\n  }\n',
  '  if (!user) {\n    return <Navigate to="/login" replace />;\n  }\n\n'
  '  // Members who have not submitted their application yet (draft), or whom MISA asked for more\n'
  '  // information (requires_info), finish it in the registration wizard.\n'
  "  if (!isAdmin && (!user.registrationStatus || user.registrationStatus === 'draft' || user.registrationStatus === 'requires_info')) {\n"
  '    return <Navigate to="/register" replace />;\n  }\n'),
])

patch('src/pages/Login.tsx', [
 ("show the server's reason for account-state errors instead of always 'Invalid email or password'",
  "    } catch (err) {\n      setError('Invalid email or password. Please try again.');\n    }",
  "    } catch (err) {\n      const msg = err instanceof Error ? err.message : '';\n"
  "      // Account-state messages (\"set up by MISA, no password yet\", \"too many attempts\") are shown\n"
  "      // as sent by the server; anything else keeps the generic wording.\n"
  "      if (/no password yet|too many/i.test(msg)) setError(msg);\n"
  "      else setError('Invalid email or password. Please try again.');\n    }"),
])

patch('src/services/memberService.ts', [
 ("getMyApplication returns the whole application",
  "  async getMyApplication(): Promise<{ id: string; status: string; notes?: string; rejectionReason?: string } | null> {",
  "  // eslint-disable-next-line @typescript-eslint/no-explicit-any\n  async getMyApplication(): Promise<any | null> {"),
])
print("\nStep-8 client patches applied.")
