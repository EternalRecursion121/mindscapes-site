import { pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

// 'updates' = keep me posted; 'involved' = wants to get involved in one or more roles.
export const INTENTS = ['updates', 'involved'] as const;

// Descriptions are shown under each role in the form; fill them in when the copy is ready.
export const ROLES = {
  'machine-psychologist': { name: 'Machine psychologist', description: '' },
  'research-engineer': { name: 'Research engineer', description: '' },
  'world-builder': { name: 'World builder', description: '' },
  'character-designer': { name: 'Character designer', description: '' },
} as const;

export const interest = pgTable('interest', {
  id: serial('id').primaryKey(),
  email: text('email').notNull().unique(),
  name: text('name'),
  intent: text('intent', { enum: INTENTS }).notNull(),
  roles: text('roles').array().notNull().default([]),
  affiliation: text('affiliation'),
  message: text('message'),
  links: text('links'),
  referral: text('referral'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});
