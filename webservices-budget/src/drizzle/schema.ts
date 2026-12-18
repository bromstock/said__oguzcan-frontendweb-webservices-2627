import { defineRelations } from 'drizzle-orm';
import {
  decimal,
  double,
  foreignKey,
  int,
  mysqlTable,
  primaryKey,
  text,
  uniqueIndex,
  varchar,
} from 'drizzle-orm/mysql-core';
import {
  account,
  apikey,
  passkey,
  session,
  twoFactor,
  users,
  verification,
} from './auth-schema';

export { account, apikey, passkey, session, twoFactor, users, verification };

export const categories = mysqlTable(
  'categories',
  {
    category_id: int().autoincrement().primaryKey(),
    name: varchar({ length: 100 }).notNull().collate('utf8mb4_0900_as_ci'),
    description: text(),
  },
  (table) => [uniqueIndex('categories_name_unique').on(table.name)],
);

export const components = mysqlTable(
  'components',
  {
    component_id: int().autoincrement().primaryKey(),
    name: varchar({ length: 150 }),
    manufacturer: varchar({ length: 150 }),
    form_factor: varchar({ length: 100 }),
    tdp_watts: double(),
    storage: double(),
    ram: double(),
    speed: double(),
    case_volume: double(),
    noise_level_db: double(),
    description: text(),
    detail: text(),
    price: decimal({ precision: 10, scale: 2, mode: 'number' }),
    category_id: int(),
    created_by: varchar({ length: 36 }),
  },
  (table) => [
    foreignKey({
      columns: [table.category_id],
      foreignColumns: [categories.category_id],
      name: 'components_category_id_categories_category_id_fk',
    }).onDelete('set null'),
    foreignKey({
      columns: [table.created_by],
      foreignColumns: [users.id],
      name: 'components_created_by_users_id_fk',
    }).onDelete('set null'),
  ],
);

export const builds = mysqlTable(
  'builds',
  {
    build_id: int().autoincrement().primaryKey(),
    name: varchar({ length: 150 }).notNull(),
    description: text(),
    user_id: varchar({ length: 36 }).notNull(),
  },
  (table) => [
    foreignKey({
      columns: [table.user_id],
      foreignColumns: [users.id],
      name: 'builds_user_id_users_id_fk',
    }).onDelete('cascade'),
  ],
);

// voorbeeld van een many-to-many relatie tussen builds en categories
// waarbij de primary key bestaat uit de combinatie van build_id en category_id
// ai vervoledigt tektst te snell ;-;
export const buildCategories = mysqlTable(
  'build_categories',
  {
    build_id: int().notNull(),
    category_id: int().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.build_id, table.category_id],
    }),
    foreignKey({
      columns: [table.build_id],
      foreignColumns: [builds.build_id],
      name: 'build_categories_build_id_builds_build_id_fk',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.category_id],
      foreignColumns: [categories.category_id],
      name: 'build_categories_category_id_categories_category_id_fk',
    }),
  ],
);

export const buildComponents = mysqlTable(
  'build_components',
  {
    build_id: int().notNull(),
    component_id: int().notNull(),
    quantity: int().notNull(),
  },
  (table) => [
    primaryKey({
      columns: [table.build_id, table.component_id],
    }),
    foreignKey({
      columns: [table.build_id],
      foreignColumns: [builds.build_id],
      name: 'build_components_build_id_builds_build_id_fk',
    }).onDelete('cascade'),
    foreignKey({
      columns: [table.component_id],
      foreignColumns: [components.component_id],
      name: 'build_components_component_id_components_component_id_fk',
    }).onDelete('cascade'),
  ],
);

export const relations = defineRelations(
  { users, categories, components, builds, buildCategories, buildComponents },
  (r) => ({
    users: {
      builds: r.many.builds({
        from: r.users.id,
        to: r.builds.user_id,
      }),
    },
    categories: {
      components: r.many.components({
        from: r.categories.category_id,
        to: r.components.category_id,
      }),
    },
    components: {
      category: r.one.categories({
        from: r.components.category_id,
        to: r.categories.category_id,
      }),
      createdBy: r.one.users({
        from: r.components.created_by,
        to: r.users.id,
        optional: true,
      }),
    },
    builds: {
      user: r.one.users({
        from: r.builds.user_id,
        to: r.users.id,
        optional: false,
      }),
      categories: r.many.categories({
        from: r.builds.build_id.through(r.buildCategories.build_id),
        to: r.categories.category_id.through(r.buildCategories.category_id),
      }),
      buildComponents: r.many.buildComponents({
        from: r.builds.build_id,
        to: r.buildComponents.build_id,
      }),
    },
    buildComponents: {
      component: r.one.components({
        from: r.buildComponents.component_id,
        to: r.components.component_id,
        optional: false,
      }),
    },
  }),
);
