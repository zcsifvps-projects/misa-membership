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
        membershipStatus: 'active',
        membershipTier: 'gold',
        membershipCategory: 'individual',
        registrationStatus: 'approved',
        organization: 'MISA Zambia',
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
    console.log(`\u2713 admin ready: ${user.email}`);
  }
  console.log('\nDone. Credentials:');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
