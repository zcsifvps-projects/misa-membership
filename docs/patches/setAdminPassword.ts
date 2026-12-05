// Rotate an admin's password without touching the database by hand.
//
//   cd server && npx ts-node src/setAdminPassword.ts par@misazambia.org.uk
//
// It asks for the new password (hidden as you type, twice), stores only the bcrypt hash, and clears any
// pending reset links for that account. Sessions already open stay valid for up to 24 hours; to end them
// immediately as well, change JWT_SECRET in server/.env and restart the server (everyone signs in again).
import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcrypt';
import readline from 'readline';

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
  const email = (process.argv[2] || '').trim().toLowerCase();
  if (!email) {
    console.error('Usage: npx ts-node src/setAdminPassword.ts <admin-email>');
    process.exit(1);
  }
  const user = await prisma.user.findFirst({ where: { email, role: 'admin' } });
  if (!user) {
    console.error(`No admin account found for ${email}.`);
    process.exit(1);
  }
  const first = await askHidden('New password: ');
  const problem = strongEnough(first);
  if (problem) {
    console.error(problem);
    process.exit(1);
  }
  const second = await askHidden('Repeat new password: ');
  if (first !== second) {
    console.error('The two entries do not match. Nothing was changed.');
    process.exit(1);
  }
  const hash = await bcrypt.hash(first, 12);
  await prisma.user.update({
    where: { id: user.id },
    data: { password: hash, resetToken: null, resetTokenExpiry: null },
  });
  console.log(`Password updated for ${email}.`);
}

main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(() => prisma.$disconnect());
