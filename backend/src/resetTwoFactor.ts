// Emergency: turn two-factor sign-in off for an admin who lost both their phone and their recovery codes.
// Needs access to the server (and its .env), so it cannot be run by an attacker over the internet.
//   cd backend && npm run reset-2fa -- admin@example.org
import dotenv from 'dotenv';
import path from 'path';
import { PrismaClient } from '@prisma/client';

dotenv.config({ path: path.resolve(__dirname, '../.env') });
const prisma = new PrismaClient();

async function main() {
  const email = (process.argv[2] || '').toLowerCase().trim();
  if (!email) { console.error('Usage: npm run reset-2fa -- <admin email>'); process.exit(2); }
  const r = await prisma.user.updateMany({ where: { email }, data: { totpEnabled: false, totpSecret: null, totpRecoveryCodes: null, tokenValidAfter: new Date() } });
  console.log(r.count ? `Two-factor sign-in turned off for ${email}. They are signed out everywhere and can set it up again.` : `No account found for ${email}.`);
}
main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
