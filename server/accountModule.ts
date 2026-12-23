export { requireAuth } from '../src/middleware/auth.ts';
export {
  getOrCreateUser,
  updateUserProfile,
  getScoreHistoryForUid,
  recordScoreSnapshot,
  deleteUserAccountData,
} from '../src/db/users.ts';
