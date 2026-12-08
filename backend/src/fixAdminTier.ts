import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const result = await prisma.user.updateMany({
    where: { role: 'admin' },
    data: { membershipTier: 'admin' },
  });
  console.log(`✓ Updated ${result.count} admin account(s) to tier "admin"`);

  // show them
  const admins = await prisma.user.findMany({
    where: { role: 'admin' },
    select: { email: true, membershipTier: true, role: true },
  });
  admins.forEach(a => console.log(`  ${a.email} → tier: ${a.membershipTier}, role: ${a.role}`));
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
