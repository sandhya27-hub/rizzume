var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// src/lib/firebase-admin.ts
import { initializeApp, getApps, getApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

// firebase-applet-config.json
var firebase_applet_config_default = {
  projectId: "eng-feat-001dl",
  appId: "1:875795983511:web:564500aed0a7cefe388dd2",
  apiKey: "AIzaSyCG2DmNmL9JQsDahVM9IcDyuSoUFZBm4ac",
  authDomain: "eng-feat-001dl.firebaseapp.com",
  storageBucket: "eng-feat-001dl.firebasestorage.app",
  messagingSenderId: "875795983511",
  measurementId: "",
  oAuthClientId: "875795983511-gb907r9vs402cghdb8vf42sfdk3s6gdc.apps.googleusercontent.com",
  recaptchaSiteKey: ""
};

// src/lib/firebase-admin.ts
var adminApp = getApps().length ? getApp() : initializeApp({
  projectId: firebase_applet_config_default.projectId
});
var adminAuth = getAuth(adminApp);

// src/middleware/auth.ts
var requireAuth = async (req, res, next) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    res.status(401).json({
      code: "UNAUTHORIZED",
      message: "Please sign in to access your account."
    });
    return;
  }
  const token = authHeader.slice("Bearer ".length).trim();
  if (!token) {
    res.status(401).json({
      code: "UNAUTHORIZED",
      message: "Please sign in to access your account."
    });
    return;
  }
  try {
    req.user = await adminAuth.verifyIdToken(token);
    next();
  } catch (error) {
    console.warn("Error verifying Firebase ID token:", error instanceof Error ? error.name : "UnknownError");
    res.status(401).json({
      code: "INVALID_TOKEN",
      message: "Your sign-in session expired. Please sign in again."
    });
  }
};

// src/db/users.ts
import { desc, eq } from "drizzle-orm";

// src/db/index.ts
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";

// src/db/schema.ts
var schema_exports = {};
__export(schema_exports, {
  scoreHistory: () => scoreHistory,
  scoreHistoryRelations: () => scoreHistoryRelations,
  users: () => users,
  usersRelations: () => usersRelations
});
import { relations } from "drizzle-orm";
import { integer, pgTable, serial, text, timestamp } from "drizzle-orm/pg-core";
var users = pgTable("users", {
  id: serial("id").primaryKey(),
  uid: text("uid").notNull().unique(),
  // Firebase Auth UID
  email: text("email").notNull(),
  displayName: text("display_name").notNull().default(""),
  targetRole: text("target_role").notNull().default(""),
  experienceLevel: text("experience_level").notNull().default(""),
  voiceMode: text("voice_mode").notNull().default("genz"),
  xp: integer("xp").notNull().default(0),
  bestScore: integer("best_score"),
  lastScore: integer("last_score"),
  streakCount: integer("streak_count").notNull().default(0),
  createdAt: timestamp("created_at").defaultNow().notNull(),
  updatedAt: timestamp("updated_at").defaultNow().notNull()
});
var scoreHistory = pgTable("score_history", {
  id: serial("id").primaryKey(),
  userId: integer("user_id").references(() => users.id, { onDelete: "cascade" }).notNull(),
  targetRole: text("target_role").notNull(),
  score: integer("score").notNull(),
  bandId: text("band_id").notNull(),
  createdAt: timestamp("created_at").defaultNow().notNull()
});
var usersRelations = relations(users, ({ many }) => ({
  scores: many(scoreHistory)
}));
var scoreHistoryRelations = relations(scoreHistory, ({ one }) => ({
  user: one(users, {
    fields: [scoreHistory.userId],
    references: [users.id]
  })
}));

// src/db/index.ts
var createPool = () => {
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env["SQL_HOST"],
      user: process.env["SQL_USER"],
      password: process.env["SQL_PASSWORD"],
      database: process.env["SQL_DB_NAME"],
      max: 10,
      connectionTimeoutMillis: 15e3
    });
    global._postgresPool.on("error", (err) => {
      console.error("Unexpected error on idle SQL pool client:", err);
    });
  }
  return global._postgresPool;
};
var pool = createPool();
var db = drizzle(pool, { schema: schema_exports });

// src/db/users.ts
function toPublicProfile(row) {
  return {
    uid: row.uid,
    email: row.email,
    displayName: row.displayName,
    targetRole: row.targetRole,
    experienceLevel: row.experienceLevel,
    voiceMode: row.voiceMode === "plain" ? "plain" : "genz",
    xp: row.xp,
    bestScore: row.bestScore,
    lastScore: row.lastScore,
    streakCount: row.streakCount,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString()
  };
}
function toPublicScore(row) {
  return {
    id: row.id,
    targetRole: row.targetRole,
    score: row.score,
    bandId: row.bandId,
    createdAt: row.createdAt.toISOString()
  };
}
async function getOrCreateUser(uid, email, defaultDisplayName = "") {
  try {
    const cleanEmail = email.trim();
    const cleanName = defaultDisplayName.trim().slice(0, 80);
    const inserted = await db.insert(users).values({
      uid,
      email: cleanEmail,
      displayName: cleanName
    }).onConflictDoUpdate({
      target: users.uid,
      set: {
        email: cleanEmail,
        updatedAt: /* @__PURE__ */ new Date()
      }
    }).returning();
    return toPublicProfile(inserted[0]);
  } catch (error) {
    console.error("Database user upsert failed:", error);
    throw new Error("Could not load your account right now. Please try again later.", {
      cause: error
    });
  }
}
async function updateUserProfile(uid, email, updates) {
  try {
    const existing = await getOrCreateUser(uid, email);
    const nextXp = typeof updates.xp === "number" ? Math.max(existing.xp, Math.round(updates.xp)) : existing.xp;
    const nextStreak = typeof updates.streakCount === "number" ? Math.max(existing.streakCount, Math.round(updates.streakCount)) : existing.streakCount;
    const updated = await db.update(users).set({
      displayName: updates.displayName !== void 0 ? updates.displayName.trim() : existing.displayName,
      targetRole: updates.targetRole !== void 0 ? updates.targetRole.trim() : existing.targetRole,
      experienceLevel: updates.experienceLevel !== void 0 ? updates.experienceLevel.trim() : existing.experienceLevel,
      voiceMode: updates.voiceMode ?? existing.voiceMode,
      xp: nextXp,
      streakCount: nextStreak,
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq(users.uid, uid)).returning();
    return toPublicProfile(updated[0]);
  } catch (error) {
    console.error("Database profile update failed:", error);
    throw new Error("Could not save your profile right now. Please try again later.", {
      cause: error
    });
  }
}
async function getScoreHistoryForUid(uid, limit = 10) {
  try {
    const rows = await db.select({
      id: scoreHistory.id,
      targetRole: scoreHistory.targetRole,
      score: scoreHistory.score,
      bandId: scoreHistory.bandId,
      createdAt: scoreHistory.createdAt
    }).from(scoreHistory).innerJoin(users, eq(scoreHistory.userId, users.id)).where(eq(users.uid, uid)).orderBy(desc(scoreHistory.createdAt)).limit(limit);
    return rows.map((row) => ({
      id: row.id,
      targetRole: row.targetRole,
      score: row.score,
      bandId: row.bandId,
      createdAt: row.createdAt.toISOString()
    }));
  } catch (error) {
    console.error("Database score history query failed:", error);
    throw new Error("Could not load your saved scores right now. Please try again later.", {
      cause: error
    });
  }
}
async function recordScoreSnapshot(uid, email, input) {
  try {
    const user = await db.insert(users).values({ uid, email: email.trim() }).onConflictDoUpdate({
      target: users.uid,
      set: { email: email.trim(), updatedAt: /* @__PURE__ */ new Date() }
    }).returning();
    const current = user[0];
    const cleanScore = Math.max(0, Math.min(100, Math.round(input.score)));
    const nextBest = current.bestScore === null ? cleanScore : Math.max(current.bestScore, cleanScore);
    const [insertedScore] = await db.insert(scoreHistory).values({
      userId: current.id,
      targetRole: input.targetRole.trim().slice(0, 80),
      score: cleanScore,
      bandId: input.bandId.trim().slice(0, 40)
    }).returning();
    const [updatedUser] = await db.update(users).set({
      bestScore: nextBest,
      lastScore: cleanScore,
      targetRole: current.targetRole || input.targetRole.trim().slice(0, 80),
      updatedAt: /* @__PURE__ */ new Date()
    }).where(eq(users.id, current.id)).returning();
    return {
      profile: toPublicProfile(updatedUser),
      entry: toPublicScore(insertedScore)
    };
  } catch (error) {
    console.error("Database score snapshot insert failed:", error);
    throw new Error("Could not save your score snapshot right now. Please try again later.", {
      cause: error
    });
  }
}
async function deleteUserAccountData(uid) {
  try {
    const deleted = await db.delete(users).where(eq(users.uid, uid)).returning({ id: users.id });
    return deleted.length > 0;
  } catch (error) {
    console.error("Database user delete failed:", error);
    throw new Error("Could not delete your account data right now. Please try again later.", {
      cause: error
    });
  }
}
export {
  deleteUserAccountData,
  getOrCreateUser,
  getScoreHistoryForUid,
  recordScoreSnapshot,
  requireAuth,
  updateUserProfile
};
