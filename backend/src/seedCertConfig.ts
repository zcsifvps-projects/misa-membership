import { PrismaClient } from '@prisma/client';
import { randomUUID as uuidv4 } from 'crypto';
const prisma = new PrismaClient();

const DEFAULTS = [
  { key: 'cert_signatory_1_name',   value: 'Austin Kayanda' },
  { key: 'cert_signatory_1_title',  value: 'National Director' },
  { key: 'cert_signatory_1_script', value: 'Kayanda' },
  { key: 'cert_signatory_2_name',   value: 'Dyson Goma' },
  { key: 'cert_signatory_2_title',  value: 'Chairperson-Membership Committee' },
  { key: 'cert_signatory_2_script', value: 'Dyson Goma' },
];

async function main() {
  for (const d of DEFAULTS) {
    await prisma.systemconfig.upsert({
      where: { key: d.key },
      update: {},                       // don't overwrite if admin already changed it
      create: { id: uuidv4(), key: d.key, value: d.value, updatedAt: new Date() },
    });
    console.log(`✓ ${d.key} = ${d.value}`);
  }
  console.log('\nDone seeding certificate config.');
}

main().catch(e => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());
