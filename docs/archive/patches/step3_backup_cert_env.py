#!/usr/bin/env python3
"""Step 3: portable backup path, MySQL 8 mysqldump flags, certificate print size, env template.
Run from the project root after steps 1 and 2. Every anchor must match exactly once."""
import sys, os

def patch(path, pairs):
    s = open(path, encoding='utf-8').read()
    for label, old, new in pairs:
        n = s.count(old)
        if n != 1:
            print(f"[FAIL] {path}: '{label}' anchor found {n}x (expected 1). Nothing written."); sys.exit(1)
        s = s.replace(old, new)
        print(f"[OK]   {path}: {label}")
    open(path, 'w', encoding='utf-8').write(s)

patch('server/src/server.ts', [
("BACKUP_DIR from env instead of the dead server's hardcoded path",
"const BACKUP_DIR = '/home/misamembership/db-backups';",
"// Where in-app backups are written. Override with BACKUP_DIR in server/.env.\nconst BACKUP_DIR = process.env.BACKUP_DIR || path.resolve(__dirname, '../../backups');"),
("mysqldump: MySQL 8 flags",
"['-h', db.host, '-P', db.port, '-u', db.user, db.database],",
"['-h', db.host, '-P', db.port, '-u', db.user, '--no-tablespaces', '--single-transaction', db.database],"),
])

patch('src/components/MembershipCertificate.tsx', [
("@page: A4 landscape keyword (more reliable than a bare size pair on phones)",
"@page { size: 297mm 210mm; margin: 0; }",
"@page { size: A4 landscape; margin: 0; }"),
])

patch('server/.env.example', [
("SMTP block for Brevo + new variables",
"""# --- Email (SMTP) — test with Gmail; MISA swaps to their own at handover ---
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=""",
"""# --- Email (SMTP) ---
# Brevo: SMTP_HOST=smtp-relay.brevo.com, SMTP_PORT=587, SMTP_USER/SMTP_PASS from Brevo > SMTP & API,
# SMTP_FROM="MISA Zambia <noreply@misamembership.online>". If left empty, emails are skipped (logged).
SMTP_HOST=
SMTP_PORT=
SMTP_USER=
SMTP_PASS=
SMTP_FROM=

# --- Optional / seeding ---
# Where in-app backups are saved (default: <project>/backups)
BACKUP_DIR=
# Temporary password used ONLY by src/seedAdmins.ts when creating the two admin accounts
ADMIN_SEED_PASSWORD="""),
])

gi = '.gitignore'
s = open(gi).read()
if 'backups/' not in s:
    open(gi, 'a').write('\nbackups/\n')
    print("[OK]   .gitignore: backups/")
print("\nStep-3 patches applied.")
