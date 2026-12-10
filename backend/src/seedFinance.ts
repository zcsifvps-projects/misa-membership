// Create (or reset the password of) a FINANCE staff account from the command line, without needing e-mail.
//
//   cd backend && npm run seed:finance -- finance@example.org Jane Banda
//
// - New account: created exactly like System > Finance accounts does (role "finance", not a membership), then the
//   password you type (hidden, twice) is set straight away, so no invite e-mail is needed.
// - Existing finance account: only the password is reset, and that person is signed out everywhere.
// - An existing MEMBER or ADMIN with that e-mail is never changed into a finance account (segregation of duties).
// Recorded in the audit log as "finance.account.created" / "finance.account.password_reset".
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import readline from 'readline';
import { randomUUID as uuidv4 } from 'crypto';
import path from 'path';
import dotenv from 'dotenv';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
const prisma = new PrismaClient();

const askHidden = (question: string): Promise<string> =>
  new Promise((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: true });
    let muted = false;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    (rl as any)._writeToOutput = (s: string) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      if (!muted || s === '\r\n' || s === '\n') (rl as any).output.write(s);
    };
    process.stdout.write(question);
    muted = true;
    rl.question('', (answer) => {
      muted = false;
      rl.close();
      process.stdout.write('\n');
      resolve(answer);
    });
  });

const strongEnough = (p: string): string | null => {
  if (p.length < 12) return 'Use at least 12 characters.';
  if (!/[a-z]/.test(p) || !/[A-Z]/.test(p) || !/\d/.test(p)) return 'Include upper-case, lower-case and a digit.';
  return null;
};

async function main() {
  const [rawEmail, rawFirst, ...rest] = process.argv.slice(2);
  const email = (rawEmail || '').trim().toLowerCase();
  const firstName = (rawFirst || '').trim().slice(0, 60);
  const lastName = rest.join(' ').trim().slice(0, 60);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    console.error('Usage: npm run seed:finance -- <email> <first name> <last name>');
    process.exit(1);
  }

  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing && existing.role !== 'finance') {
    console.error(`${email} already belongs to a ${existing.role} account. Nothing was changed: use a different e-mail for the finance account.`);
    process.exit(1);
  }
  if (!existing && (!firstName || !lastName)) {
    console.error('A new finance account needs a first and last name:  npm run seed:finance -- <email> <first name> <last name>');
    process.exit(1);
  }

  const first = await askHidden(existing ? `New password for ${email}: ` : `Password for the new finance account ${email}: `);
  const problem = strongEnough(first);
  if (problem) { console.error(problem); process.exit(1); }
  const second = await askHidden('Repeat the password: ');
  if (first !== second) { console.error('The two entries do not match. Nothing was changed.'); process.exit(1); }
  const hash = await bcrypt.hash(first, 12);

  const user = existing
    ? await prisma.user.update({
        where: { id: existing.id },
        data: { password: hash, resetToken: null, resetTokenExpiry: null, tokenValidAfter: new Date() },
      })
    : await prisma.user.create({
        data: {
          id: uuidv4(), email, firstName, lastName, role: 'finance', password: hash,
          // A finance account is not a membership: the tier column is required, so it holds the staff marker
          // (same as System > Finance accounts).
          membershipTier: 'admin', membershipCategory: null, membershipStatus: 'active', registrationStatus: 'approved',
          createdAt: new Date(), updatedAt: new Date(),
        },
      });

  await prisma.auditlog.create({
    data: {
      id: uuidv4(),
      action: existing ? 'finance.account.password_reset' : 'finance.account.created',
      category: 'payment',
      userId: null,
      userName: 'Command line (seed:finance)',
      userEmail: '',
      userRole: 'system',
      targetId: user.id,
      targetType: 'user',
      targetName: `${user.firstName} ${user.lastName}`.trim(),
      description: existing
        ? `Password reset from the server command line for finance account ${email}`
        : `Finance account created from the server command line for ${user.firstName} ${user.lastName} (${email})`,
      metadata: { email },
      timestamp: new Date(),
      severity: 'warning',
    },
  }).catch((e) => console.error('Audit log entry failed (account is saved):', e instanceof Error ? e.message : e));

  console.log(existing
    ? `✓ Password reset for finance account ${email}. Sign in at /login.`
    : `✓ Finance account ready: ${email} (${user.firstName} ${user.lastName}). Sign in at /login.`);
}

main()
  .catch((e) => { console.error(e instanceof Error ? e.message : e); process.exit(1); })
  .finally(() => prisma.$disconnect());
