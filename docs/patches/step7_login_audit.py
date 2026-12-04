#!/usr/bin/env python3
"""Step 7: (a) login returns the real last-login time, (b) the audit trail can no longer be wiped via the API.
Run from the project root; every anchor must match exactly once."""
import sys

def load(p): return open(p, encoding='utf-8').read()

def patch(path, pairs):
    s = load(path)
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

SERVER = 'server/src/server.ts'
patch(SERVER, [
 ("login: remember the login time we just stored",
  "    // Update last login\n    await prisma.user.update({\n      where: { id: user.id },\n      data: { lastLogin: new Date() }\n    });",
  "    // Update last login\n    const loginTime = new Date();\n    await prisma.user.update({\n      where: { id: user.id },\n      data: { lastLogin: loginTime }\n    });"),
 ("login response: return the NEW lastLogin (it returned the previous one, so a first login showed 'Never')",
  "        avatar: user.avatar,\n        lastLogin: user.lastLogin\n      },\n      token\n    });",
  "        avatar: user.avatar,\n        lastLogin: loginTime\n      },\n      token\n    });"),
])

# Remove the audit-wipe endpoint entirely (not renamed: the code is deleted).
s = load(SERVER)
start = "app.delete('/api/audit', requireAdmin, async (req, res) => {"
end = "    const result = await prisma.auditlog.deleteMany({ where: filter });\n    res.json({ count: result.count });\n  } catch (err) {\n    res.status(500).json({ error: String(err) });\n  }\n});\n"
if s.count(start) != 1 or s.count(end) != 1 or s.index(end) < s.index(start):
    print("[FAIL] audit delete route not found exactly once. Nothing written to the audit route."); sys.exit(1)
a = s.index(start); b = s.index(end) + len(end)
replacement = (
 "// The audit trail is a record of who did what, so it must not be erasable, even by an admin.\n"
 "// The UI button was removed earlier; this closes the API too (a call with no filter used to\n"
 "// delete every log in one request). Old entries can be archived directly from the database.\n"
 "app.delete('/api/audit', requireAdmin, (_req, res) => {\n"
 "  res.status(403).json({ error: 'Audit logs cannot be deleted.' });\n"
 "});\n"
)
s = s[:a] + replacement + s[b:]
open(SERVER, 'w', encoding='utf-8').write(s)
print(f"[OK]   {SERVER}: DELETE /api/audit now refuses; the wipe code is removed")
print("\nStep-7 patches applied.")
