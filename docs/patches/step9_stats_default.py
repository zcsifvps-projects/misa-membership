#!/usr/bin/env python3
"""Step 9: last type error. The dashboard's starting stats object lacked three fields the MemberStats type requires."""
import sys
path = 'src/pages/Dashboard.tsx'
s = open(path, encoding='utf-8').read()
old = "    pendingApprovals: 0,\n    byCategory: {\n      individual: 0,\n      student: 0,\n      institutional: 0,\n    },"
new = "    pendingApprovals: 0,\n    expiringSoon: 0,\n    approvedTotal: 0,\n    byProvince: [],\n    byCategory: {\n      individual: 0,\n      student: 0,\n      institutional: 0,\n    },"
if s.count(old) != 1:
    print(f"[FAIL] {path}: anchor found {s.count(old)}x (expected 1). Nothing written."); sys.exit(1)
open(path, 'w', encoding='utf-8').write(s.replace(old, new))
print(f"[OK]   {path}: initial stats now include expiringSoon, approvedTotal, byProvince")
