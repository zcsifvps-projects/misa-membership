import { PrismaClient } from '@prisma/client';
import { randomUUID as uuidv4 } from 'crypto';
import bcrypt from 'bcrypt';

const prisma = new PrismaClient();

const ADMINS = [
  { email: 'par@misazambia.org.uk',  firstName: 'Micheal', lastName: 'Njovu', password: process.env.ADMIN_SEED_PASSWORD || (()=>{throw new Error('Set ADMIN_SEED_PASSWORD')})() },
  { email: 'pacb@misazambia.org.uk', firstName: 'Clare',   lastName: 'Tembo', password: process.env.ADMIN_SEED_PASSWORD || (()=>{throw new Error('Set ADMIN_SEED_PASSWORD')})() },
];

async function main() {
  for (const a of ADMINS) {
    const hash = await bcrypt.hash(a.password, 12);
    const user = await prisma.user.upsert({
      where: { email: a.email },
      update: { password: hash, role: 'admin', membershipStatus: 'active', registrationStatus: 'approved' },
      create: {
        id: uuidv4(),
        email: a.email,
        firstName: a.firstName,
        lastName: a.lastName,
        password: hash,
        role: 'admin',
        // An administrator account is not a membership. The tier column is required, so it holds the
        // marker 'admin' (never a real tier) and the category stays empty; the account is excluded from
        // member lists and statistics unless it is linked to a genuine membership.
        membershipStatus: 'active',
        membershipTier: 'admin',
        membershipCategory: null,
        registrationStatus: 'approved',
        organization: 'MISA Zambia',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    console.log(`\u2713 admin ready: ${user.email}`);
  }
  console.log('\nDone. Give each admin their own password with:  npm run set-admin-password -- <email>');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
