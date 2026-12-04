#!/usr/bin/env python3
"""Step 6: the last 4 tsc errors. Run from the project root; every anchor must match exactly once."""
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

patch('src/config/permissions.ts', [
 ("describe the logs:generate permission",
  "  'logs:read': 'View system logs',",
  "  'logs:read': 'View system logs',\n  'logs:generate': 'Generate system log reports',"),
])
patch('src/pages/Dashboard.tsx', [
 ("byTier: old 'institution' typo -> institutional (+ associate)",
  "      student: 0,\n      institution: 0,\n    },",
  "      student: 0,\n      institutional: 0,\n      associate: 0,\n    },"),
])
patch('src/services/memberService.ts', [
 ("fetchJson accepts a result type",
  "async function fetchJson(url: string, options: RequestInit = {}) {",
  "// eslint-disable-next-line @typescript-eslint/no-explicit-any\nasync function fetchJson<T = any>(url: string, options: RequestInit = {}): Promise<T> {"),
])
patch('server/src/server.ts', [
 ("analytics byTier: key 'institution' -> institutional, add associate",
  "      institution: sumGroup(tierGroups, 'membershipTier', 'institutional')\n    };",
  "      institutional: sumGroup(tierGroups, 'membershipTier', 'institutional'),\n      associate: sumGroup(tierGroups, 'membershipTier', 'associate')\n    };"),
 ("analytics byCategory: add student",
  "      individual: sumGroup(categoryGroups, 'membershipCategory', 'individual'),\n      institutional: sumGroup(categoryGroups, 'membershipCategory', 'institutional')\n    };",
  "      individual: sumGroup(categoryGroups, 'membershipCategory', 'individual'),\n      student: sumGroup(categoryGroups, 'membershipCategory', 'student'),\n      institutional: sumGroup(categoryGroups, 'membershipCategory', 'institutional')\n    };"),
])
print("\nStep-6 patches applied.")
