import { pgTable, serial, text, timestamp, boolean } from 'drizzle-orm/pg-core';

export const interest = pgTable('interest', {
  id: serial('id').primaryKey(),
  name: text('name').notNull(),
  email: text('email').notNull().unique(),
  affiliation: text('affiliation'),
  role: text('role').notNull(),
  message: text('message'),
  links: text('links'),
  updates: boolean('updates').notNull().default(true),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const ROLES = {
  researcher: 'Researcher — I study or evaluate models',
  lab: 'Lab or company — we train models',
  'world-builder': 'World-builder — writer, artist, designer',
  funder: 'Funder or partner',
  other: 'Something else',
} as const;
