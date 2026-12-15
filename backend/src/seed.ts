import bcrypt from 'bcryptjs';
import { connectDatabase, disconnectDatabase } from './config/database';
import { UserModel } from './models/User.model';
import { BusinessModel } from './models/Business.model';
import { BranchModel } from './models/Branch.model';
import { MembershipModel } from './models/Membership.model';
import { TableModel } from './models/Table.model';
import { CategoryModel } from './models/Category.model';
import { MenuItemModel } from './models/MenuItem.model';
import { SystemRoles, TableStatus } from '@rms/constants';

export async function seedDatabase() {
  console.log('🌱 Starting database seeding...');
  await connectDatabase();

  // 1. Business Profile
  let business = await BusinessModel.findOne({ name: 'The Grand RMS Restaurant & QSR' });
  if (!business) {
    business = await BusinessModel.create({
      name: 'The Grand RMS Restaurant & QSR',
      currency: 'INR',
      timezone: 'Asia/Kolkata',
      taxSettings: {
        gstin: '27AABCS1429B1ZB',
        taxRatePercent: 5,
        serviceChargePercent: 0,
      },
      modules: {
        restaurant: true,
        hotel: false,
        cafe: true,
      },
    });
    console.log(`✅ Business created: ${business.name} (${business._id})`);
  }

  // 2. Main Branch
  let branch = await BranchModel.findOne({ businessId: business._id, code: 'MAIN' });
  if (!branch) {
    branch = await BranchModel.create({
      businessId: business._id,
      name: 'Main Branch (Downtown)',
      code: 'MAIN',
      address: 'Plot 42, Food Street, Central Plaza',
      phone: '+91 98765 43210',
      isActive: true,
    });
    console.log(`✅ Branch created: ${branch.name} (${branch._id})`);
  }

  // 3. Demo Users
  const passwordHash = await bcrypt.hash('Password123', 10);
  const demoUsers = [
    { email: 'owner@rms.com', name: 'John Doe (Owner)', role: SystemRoles.OWNER },
    { email: 'waiter@rms.com', name: 'Sara Connor (Waiter)', role: SystemRoles.WAITER },
    { email: 'manager@rms.com', name: 'Alex Vance (Manager)', role: SystemRoles.BRANCH_MANAGER },
    { email: 'cashier@rms.com', name: 'David Lee (Cashier)', role: SystemRoles.CASHIER },
    { email: 'chef@rms.com', name: 'Marco Rossi (Head Chef)', role: SystemRoles.CHEF },
    // Also include .dev aliases
    { email: 'owner@rms.dev', name: 'John Doe (Owner)', role: SystemRoles.OWNER },
    { email: 'waiter@rms.dev', name: 'Sara Connor (Waiter)', role: SystemRoles.WAITER },
  ];

  for (const u of demoUsers) {
    let user = await UserModel.findOne({ email: u.email.toLowerCase() });
    if (!user) {
      user = await UserModel.create({
        email: u.email.toLowerCase(),
        passwordHash,
        name: u.name,
        phone: '9876543210',
        isActive: true,
      });
      console.log(`👤 User created: ${u.email} [${u.role}]`);
    } else {
      user.passwordHash = passwordHash;
      user.isActive = true;
      await user.save();
    }

    // Link Membership
    let membership = await MembershipModel.findOne({
      userId: user._id,
      businessId: business._id,
    });

    if (!membership) {
      membership = await MembershipModel.create({
        userId: user._id,
        businessId: business._id,
        role: u.role,
        assignedBranchIds: [branch._id],
        status: 'active',
      });
      console.log(`🔑 Membership linked: ${u.email} -> ${u.role}`);
    } else {
      membership.role = u.role;
      membership.assignedBranchIds = [branch._id];
      membership.status = 'active';
      await membership.save();
    }
  }

  // 4. Tables
  const defaultTables = [
    { number: 'T-01', capacity: 2, floor: 'Main Floor', status: TableStatus.FREE },
    { number: 'T-02', capacity: 4, floor: 'Main Floor', status: TableStatus.OCCUPIED },
    { number: 'T-03', capacity: 4, floor: 'Main Floor', status: TableStatus.FREE },
    { number: 'T-04', capacity: 6, floor: 'Main Floor', status: TableStatus.FREE },
    { number: 'T-05', capacity: 2, floor: 'Terrace', status: TableStatus.FREE },
    { number: 'T-06', capacity: 4, floor: 'Terrace', status: TableStatus.FREE },
    { number: 'T-07', capacity: 8, floor: 'Patio', status: TableStatus.FREE },
    { number: 'T-08', capacity: 4, floor: 'Patio', status: TableStatus.FREE },
  ];

  for (const t of defaultTables) {
    const existingTable = await TableModel.findOne({
      businessId: business._id,
      branchId: branch._id,
      number: t.number,
    });
    if (!existingTable) {
      await TableModel.create({
        businessId: business._id,
        branchId: branch._id,
        number: t.number,
        capacity: t.capacity,
        floor: t.floor,
        status: t.status,
      });
    }
  }
  console.log(`🍽️ Tables seeded.`);

  // 5. Menu Categories & Items
  const categoriesData = [
    {
      name: 'Burgers & Sandwiches',
      sortOrder: 1,
      items: [
        { name: 'Spicy Tuna Sandwich', priceInPaise: 38000, station: 'Sandwich / Cold', desc: 'Fresh tuna with spicy sriracha mayo' },
        { name: 'Truffle Burger', priceInPaise: 45000, station: 'Burger / Grill', desc: 'Smashed beef patty with truffle mayo' },
        { name: 'Cheese Burger', priceInPaise: 39000, station: 'Burger / Grill', desc: 'Classic cheddar cheeseburger with fries' },
      ],
    },
    {
      name: 'Mains & Bowls',
      sortOrder: 2,
      items: [
        { name: 'Salmon and Avocado', priceInPaise: 45000, station: 'Salad / Cold', desc: 'Pan-seared salmon with sliced hass avocado' },
        { name: 'Pasta Bolognese', priceInPaise: 42000, station: 'Pasta / Hot', desc: 'Slow-cooked rich beef bolognese' },
        { name: 'Burger Menu Combo', priceInPaise: 59000, station: 'Burger / Grill', desc: 'Cheese Burger + Belgian Fries + Drink' },
      ],
    },
    {
      name: 'Snacks & Sushi',
      sortOrder: 3,
      items: [
        { name: 'Lunch Temaki mix 3pc', priceInPaise: 65000, station: 'Sushi Bar', desc: 'Hand-rolled assorted fresh temaki' },
        { name: 'Lunch Maki 18pc', priceInPaise: 89000, station: 'Sushi Bar', desc: 'Assorted maki rolls platter' },
        { name: 'Belgian Crispy Fries', priceInPaise: 15000, station: 'Fryer', desc: 'Double-fried seasoned potato fries' },
      ],
    },
    {
      name: 'Beverages',
      sortOrder: 4,
      items: [
        { name: 'Cold Brew Coffee', priceInPaise: 18000, station: 'Beverage', desc: '16-hour slow steeped dark roast' },
        { name: 'Fresh Mint Mojito', priceInPaise: 16000, station: 'Beverage', desc: 'Fresh mint, lime, and sparkling soda' },
      ],
    },
  ];

  for (const catData of categoriesData) {
    let category = await CategoryModel.findOne({
      businessId: business._id,
      name: catData.name,
    });
    if (!category) {
      category = await CategoryModel.create({
        businessId: business._id,
        branchId: branch._id,
        name: catData.name,
        sortOrder: catData.sortOrder,
        isActive: true,
      });
    }

    for (const item of catData.items) {
      const existingItem = await MenuItemModel.findOne({
        businessId: business._id,
        name: item.name,
      });
      if (!existingItem) {
        await MenuItemModel.create({
          businessId: business._id,
          branchId: branch._id,
          categoryId: category._id,
          name: item.name,
          description: item.desc,
          priceInPaise: item.priceInPaise,
          taxCategory: 'standard',
          isAvailable: true,
          station: item.station,
          modifierGroupIds: [],
        });
      }
    }
  }
  console.log(`📋 Menu items seeded.`);
  console.log('✨ Seeding complete! Demo credentials:');
  console.log('   - Owner:  owner@rms.com  / Password123');
  console.log('   - Waiter: waiter@rms.com / Password123');
  console.log('   - Manager: manager@rms.com / Password123');
}

if (require.main === module) {
  seedDatabase()
    .then(async () => {
      await disconnectDatabase();
      process.exit(0);
    })
    .catch((err) => {
      console.error('❌ Seeding error:', err);
      process.exit(1);
    });
}
