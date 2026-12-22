import { relations } from 'drizzle-orm';
import { integer, pgTable, serial, text, timestamp } from 'drizzle-orm/pg-core';

export const users = pgTable('users', {
  id: serial('id').primaryKey(),
  uid: text('uid').notNull().unique(), // Firebase Auth UID
  email: text('email').notNull(),
  displayName: text('display_name').notNull().default(''),
  targetRole: text('target_role').notNull().default(''),
  experienceLevel: text('experience_level').notNull().default(''),
  voiceMode: text('voice_mode').notNull().default('genz'),
  xp: integer('xp').notNull().default(0),
  bestScore: integer('best_score'),
  lastScore: integer('last_score'),
  streakCount: integer('streak_count').notNull().default(0),
  createdAt: timestamp('created_at').defaultNow().notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

// Non-PII score snapshots only — never store resume text, files, or contact details.
export const scoreHistory = pgTable('score_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  targetRole: text('target_role').notNull(),
  score: integer('score').notNull(),
  bandId: text('band_id').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const usersRelations = relations(users, ({ many }) => ({
  scores: many(scoreHistory),
}));

export const scoreHistoryRelations = relations(scoreHistory, ({ one }) => ({
  user: one(users, {
    fields: [scoreHistory.userId],
    references: [users.id],
  }),
}));

export type UserRow = typeof users.$inferSelect;
export type ScoreHistoryRow = typeof scoreHistory.$inferSelect;
