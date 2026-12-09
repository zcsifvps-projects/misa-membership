import { PrismaClient } from '@prisma/client';
import { randomUUID as uuidv4 } from 'crypto';

const prisma = new PrismaClient();

async function main() {
  console.log('Starting seed...');

  // Create Admin
  const admin = await prisma.user.upsert({
    where: { email: 'admin@example.com' },
    update: {},
    create: {
      id: uuidv4(),
      email: 'admin@example.com',
      firstName: 'Admin',
      lastName: 'User',
      role: 'admin',
      membershipStatus: 'active',
      membershipTier: 'admin', // administrator account, not a membership (see seedAdmins.ts)
      membershipCategory: null,
      phone: '+260 976 000000',
      organization: 'MISA Zambia',
      createdAt: new Date('2024-01-01'),
      updatedAt: new Date(),
    },
  });

  // Create Roan FM (Member)
  const roanFM = await prisma.user.upsert({
    where: { email: 'member@example.com' },
    update: {},
    create: {
      id: uuidv4(),
      email: 'member@example.com',
      firstName: 'Roan',
      lastName: 'FM',
      role: 'member',
      membershipStatus: 'active',
      membershipTier: 'institutional',
      membershipCategory: 'institutional',
      phone: '+260 976 185466',
      organization: 'Roan FM Radio Station',
      createdAt: new Date('2024-02-15'),
      updatedAt: new Date(),
    },
  });

  // Create Mock Members
  const mockMembers = [
    {
      email: 'john.doe@example.com',
      firstName: 'John',
      lastName: 'Doe',
      role: 'member',
      membershipStatus: 'active',
      membershipTier: 'gold',
      membershipCategory: 'individual',
      phone: '+260-555-0123',
      organization: 'Tech Corp',
    },
    {
      email: 'jane.smith@example.com',
      firstName: 'Jane',
      lastName: 'Smith',
      role: 'member',
      membershipStatus: 'active',
      membershipTier: 'silver',
      membershipCategory: 'individual',
      phone: '+260-555-0456',
      organization: 'Design Studio',
    }
  ];

  for (const member of mockMembers) {
    await prisma.user.upsert({
      where: { email: member.email },
      update: {},
      create: {
        ...member,
        id: uuidv4(),
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    });
  }

  // Create some registration applications
  const applications = [
    {
      firstName: 'Mike',
      lastName: 'Johnson',
      email: 'mike.johnson@example.com',
      status: 'submitted',
      tier: 'bronze',
      category: 'individual',
    },
    {
      firstName: 'Sarah',
      lastName: 'Williams',
      email: 'sarah.williams@example.com',
      status: 'submitted',
      tier: 'gold',
      category: 'individual',
    }
  ];

  for (const app of applications) {
    await prisma.registrationapplication.create({
      data: {
        id: uuidv4(),
        firstName: app.firstName,
        lastName: app.lastName,
        email: app.email,
        status: app.status,
        membershipTier: app.tier,
        membershipCategory: app.category,
        applicationType: 'new',
      }
    });
  }

  console.log('Seed completed successfully!');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
