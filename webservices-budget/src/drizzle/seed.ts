import 'dotenv/config';
import { drizzle } from 'drizzle-orm/mysql2';
import * as mysql from 'mysql2/promise';
import configuration from '../config/configuration';
import * as schema from './schema';

const connection = mysql.createPool({
  ...configuration().database,
  connectionLimit: 5,
});

const db = drizzle({ client: connection });

async function seedCategories() {
  console.log('📍 Seeding categories...');

  await db.insert(schema.categories).values([
    {
      name: 'Graphics Cards',
      description: 'Graphics cards are essential components for rendering images, videos, and animations in computers. They are responsible for processing and displaying visual data on the screen.',
    },
    {
      name: 'Motherboards',
      description: 'Motherboards are the main circuit boards in computers that connect and allow communication between various hardware components, such as the CPU, RAM, storage devices, and peripherals.',
    },
    {
      name: 'Processors',
      description: 'Processors, also known as central processing units (CPUs), are the brains of computers. They execute instructions and perform calculations, enabling the computer to run software applications and perform tasks efficiently.',
    },
    {
      name: 'Memory (RAM)',
      description: 'Memory, or random-access memory (RAM), is a type of computer storage that provides fast and temporary data access for running applications and processes. It allows the CPU to quickly retrieve and manipulate data.',
    },
    {
      name: 'Storage Devices',
      description: 'Storage devices are used to store and retrieve digital data in computers. They include hard disk drives (HDDs), solid-state drives (SSDs), and other forms of persistent storage that retain data even when the computer is powered off.',
    },
    {
      name: 'Power Supplies',
      description: 'Power supplies are hardware components that convert electrical power from an outlet into a usable form for the computer. They provide the necessary voltage and current to power the various components of the system.',
    },  
  ]);

  console.log('✅ Categories seeded successfully\n');
}

async function seedComponents() {
  console.log('📍 Seeding components...');
  const categoryRows = await db
    .select({
      category_id: schema.categories.category_id,
      name: schema.categories.name,
    })
    .from(schema.categories);
  const categoryIds = new Map(
    categoryRows.map(({ name, category_id }) => [name, category_id]),
  );
  const categoryIdFor = (name: string) => {
    const categoryId = categoryIds.get(name);
    if (categoryId === undefined) {
      throw new Error(`Seed category "${name}" was not found`);
    }
    return categoryId;
  };

  await db.insert(schema.components).values([
    {
    name: "GTX 1080 TI",
    manufacturer: "Nvidia",
    form_factor: "PCIE x16 i think",
    tdp_watts: 250,
    ram: 8,
    speed: 1800,
    description: "some text idk with some details",
    detail: "is loud or something idk",
    price: 50,
    category_id: categoryIdFor('Graphics Cards'),
    },
    {
    name: "B650 Motherboard",
    manufacturer: "Asus",
    form_factor: "ATX",
    tdp_watts: 65,
    noise_level_db: 30,
    description: "High-performance motherboard for gaming",
    detail: "Features advanced cooling and connectivity",
    price: 150,
    category_id: categoryIdFor('Motherboards'),
    },
    {
    name: "Ryzen 9 5900XT",
    manufacturer: "AMD",
    form_factor: "AM5",
    tdp_watts: 120,
    storage: 4,
    ram: 64,
    speed: 3300,
    noise_level_db: 35,
    description: "High-performance processor for gaming and content creation",
    detail: "Features advanced architecture and exceptional performance",
    price: 500,
    category_id: categoryIdFor('Processors'),
    },
    {
    name: "Corsair Vengeance LPX 16GB",
    manufacturer: "Corsair",
    form_factor: "DIMM",
    tdp_watts: 15,
    storage: 0,
    ram: 16,
    speed: 3200,
    noise_level_db: 25,
    description: "High-performance memory module for gaming and content creation",
    detail: "Features advanced timing and stability",
    price: 9999,
    category_id: categoryIdFor('Memory (RAM)'),
    },
    {
    name: "Samsung 970 EVO Plus 1TB",
    manufacturer: "Samsung",
    form_factor: "M.2 NVMe",
    tdp_watts: 20,
    storage: 1,
    ram: 0,
    speed: 3500,
    noise_level_db: 20,
    description: "High-performance SSD for gaming and content creation",
    detail: "Features fast read/write speeds and reliable performance",
    price: 150,
    category_id: categoryIdFor('Storage Devices'),
    },
    {
    name: "Corsair RM850x",
    manufacturer: "Corsair",
    form_factor: "ATX",
    tdp_watts: 65,
    storage: 0,
    ram: 0,
    speed: 0,
    noise_level_db: 30,
    description: "High-performance power supply for gaming and content creation",
    detail: "Features efficient power delivery and reliable performance",
    price: 150,
    category_id: categoryIdFor('Power Supplies'),
    },

  ]);

  console.log('✅ Components seeded successfully\n');
}

async function main() {
  console.log('🌱 Starting database seeding...\n');

  const [existingCategory] = await db
    .select({ category_id: schema.categories.category_id })
    .from(schema.categories)
    .limit(1);
  const [existingComponent] = await db
    .select({ component_id: schema.components.component_id })
    .from(schema.components)
    .limit(1);

  if (existingCategory || existingComponent) {
    console.log('Database already has data; skipping seed to preserve it.');
    return;
  }

  await seedCategories();
  await seedComponents();
  console.log('🎉 Database seeding completed successfully!');
}

main()
  .catch((error) => {
    console.error('❌ Database seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await connection.end();
  });