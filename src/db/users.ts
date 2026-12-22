import { desc, eq } from 'drizzle-orm';
import { db } from './index.ts';
import { scoreHistory, users, type ScoreHistoryRow, type UserRow } from './schema.ts';

export interface ProfileUpdateInput {
  displayName?: string;
  targetRole?: string;
  experienceLevel?: string;
  voiceMode?: 'genz' | 'plain';
  xp?: number;
  streakCount?: number;
}

export interface ScoreSnapshotInput {
  targetRole: string;
  score: number;
  bandId: string;
}

export interface PublicUserProfile {
  uid: string;
  email: string;
  displayName: string;
  targetRole: string;
  experienceLevel: string;
  voiceMode: 'genz' | 'plain';
  xp: number;
  bestScore: number | null;
  lastScore: number | null;
  streakCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface PublicScoreSnapshot {
  id: number;
  targetRole: string;
  score: number;
  bandId: string;
  createdAt: string;
}

function toPublicProfile(row: UserRow): PublicUserProfile {
  return {
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    targetRole: row.targetRole,
    experienceLevel: row.experienceLevel,
    voiceMode: row.voiceMode === 'plain' ? 'plain' : 'genz',
    xp: row.xp,
    bestScore: row.bestScore,
    lastScore: row.lastScore,
    streakCount: row.streakCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function toPublicScore(row: ScoreHistoryRow): PublicScoreSnapshot {
  return {
    id: row.id,
    targetRole: row.targetRole,
    score: row.score,
    bandId: row.bandId,
    createdAt: row.createdAt.toISOString(),
  };
}

export async function getOrCreateUser(
  uid: string,
  email: string,
  defaultDisplayName = '',
): Promise<PublicUserProfile> {
  try {
    const cleanEmail = email.trim();
    const cleanName = defaultDisplayName.trim().slice(0, 80);

    const inserted = await db
      .insert(users)
      .values({
        uid,
        email: cleanEmail,
        displayName: cleanName,
      })
      .onConflictDoUpdate({
        target: users.uid,
        set: {
          email: cleanEmail,
          updatedAt: new Date(),
        },
      })
      .returning();

    return toPublicProfile(inserted[0]);
  } catch (error) {
    console.error('Database user upsert failed:', error);
    throw new Error('Could not load your account right now. Please try again later.', {
      cause: error,
    });
  }
}

export async function updateUserProfile(
  uid: string,
  email: string,
  updates: ProfileUpdateInput,
): Promise<PublicUserProfile> {
  try {
    const existing = await getOrCreateUser(uid, email);

    const nextXp =
      typeof updates.xp === 'number' ? Math.max(existing.xp, Math.round(updates.xp)) : existing.xp;
    const nextStreak =
      typeof updates.streakCount === 'number'
        ? Math.max(existing.streakCount, Math.round(updates.streakCount))
        : existing.streakCount;

    const updated = await db
      .update(users)
      .set({
        displayName:
          updates.displayName !== undefined ? updates.displayName.trim() : existing.displayName,
        targetRole:
          updates.targetRole !== undefined ? updates.targetRole.trim() : existing.targetRole,
        experienceLevel:
          updates.experienceLevel !== undefined
            ? updates.experienceLevel.trim()
            : existing.experienceLevel,
        voiceMode: updates.voiceMode ?? existing.voiceMode,
        xp: nextXp,
        streakCount: nextStreak,
        updatedAt: new Date(),
      })
      .where(eq(users.uid, uid))
      .returning();

    return toPublicProfile(updated[0]);
  } catch (error) {
    console.error('Database profile update failed:', error);
    throw new Error('Could not save your profile right now. Please try again later.', {
      cause: error,
    });
  }
}

export async function getScoreHistoryForUid(
  uid: string,
  limit = 10,
): Promise<PublicScoreSnapshot[]> {
  try {
    const rows = await db
      .select({
        id: scoreHistory.id,
        targetRole: scoreHistory.targetRole,
        score: scoreHistory.score,
        bandId: scoreHistory.bandId,
        createdAt: scoreHistory.createdAt,
      })
      .from(scoreHistory)
      .innerJoin(users, eq(scoreHistory.userId, users.id))
      .where(eq(users.uid, uid))
      .orderBy(desc(scoreHistory.createdAt))
      .limit(limit);

    return rows.map((row) => ({
      id: row.id,
      targetRole: row.targetRole,
      score: row.score,
      bandId: row.bandId,
      createdAt: row.createdAt.toISOString(),
    }));
  } catch (error) {
    console.error('Database score history query failed:', error);
    throw new Error('Could not load your saved scores right now. Please try again later.', {
      cause: error,
    });
  }
}

export async function recordScoreSnapshot(
  uid: string,
  email: string,
  input: ScoreSnapshotInput,
): Promise<{ profile: PublicUserProfile; entry: PublicScoreSnapshot }> {
  try {
    const user = await db
      .insert(users)
      .values({ uid, email: email.trim() })
      .onConflictDoUpdate({
        target: users.uid,
        set: { email: email.trim(), updatedAt: new Date() },
      })
      .returning();

    const current = user[0];
    const cleanScore = Math.max(0, Math.min(100, Math.round(input.score)));
    const nextBest = current.bestScore === null ? cleanScore : Math.max(current.bestScore, cleanScore);

    const [insertedScore] = await db
      .insert(scoreHistory)
      .values({
        userId: current.id,
        targetRole: input.targetRole.trim().slice(0, 80),
        score: cleanScore,
        bandId: input.bandId.trim().slice(0, 40),
      })
      .returning();

    const [updatedUser] = await db
      .update(users)
      .set({
        bestScore: nextBest,
        lastScore: cleanScore,
        targetRole: current.targetRole || input.targetRole.trim().slice(0, 80),
        updatedAt: new Date(),
      })
      .where(eq(users.id, current.id))
      .returning();

    return {
      profile: toPublicProfile(updatedUser),
      entry: toPublicScore(insertedScore),
    };
  } catch (error) {
    console.error('Database score snapshot insert failed:', error);
    throw new Error('Could not save your score snapshot right now. Please try again later.', {
      cause: error,
    });
  }
}

export async function deleteUserAccountData(uid: string): Promise<boolean> {
  try {
    const deleted = await db
      .delete(users)
      .where(eq(users.uid, uid))
      .returning({ id: users.id });
    return deleted.length > 0;
  } catch (error) {
    console.error('Database user delete failed:', error);
    throw new Error('Could not delete your account data right now. Please try again later.', {
      cause: error,
    });
  }
}
