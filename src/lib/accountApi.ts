import { authFetch } from '../lib/firebase';

export type ExperienceLevel = '' | 'student' | 'junior' | 'mid' | 'senior';

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  targetRole: string;
  experienceLevel: ExperienceLevel;
  voiceMode: 'genz' | 'plain';
  xp: number;
  bestScore: number | null;
  lastScore: number | null;
  streakCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface ScoreSnapshot {
  id: number;
  targetRole: string;
  score: number;
  bandId: string;
  createdAt: string;
}

async function parseErrorMessage(response: Response, fallback: string): Promise<string> {
  try {
    const raw = await response.text();
    if (raw) {
      const parsed = JSON.parse(raw) as { message?: string; error?: string };
      if (parsed.message || parsed.error) {
        return parsed.message ?? parsed.error ?? fallback;
      }
    }
  } catch {
    // Non-JSON response body (e.g. HTML 404 from a static host or proxy).
  }
  if (response.status === 404) {
    return 'Signed in, but the account server returned HTTP 404 on this host. Redeploy with the Node server (npm start) to save and load profiles.';
  }
  return `${fallback} (HTTP ${response.status})`;
}

export async function fetchMyAccount(): Promise<{
  profile: UserProfile;
  history: ScoreSnapshot[];
}> {
  const response = await authFetch('/api/account/me', { method: 'GET' });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Could not load your account right now.'));
  }
  return (await response.json()) as { profile: UserProfile; history: ScoreSnapshot[] };
}

export async function saveMyProfile(updates: {
  displayName?: string;
  targetRole?: string;
  experienceLevel?: ExperienceLevel;
  voiceMode?: 'genz' | 'plain';
  xp?: number;
  streakCount?: number;
}): Promise<UserProfile> {
  const response = await authFetch('/api/account/profile', {
    method: 'PATCH',
    body: JSON.stringify(updates),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Could not save your profile right now.'));
  }
  const data = (await response.json()) as { profile: UserProfile };
  return data.profile;
}

export async function saveScoreSnapshot(input: {
  targetRole: string;
  score: number;
  bandId: string;
}): Promise<{ profile: UserProfile; entry: ScoreSnapshot }> {
  const response = await authFetch('/api/account/scores', {
    method: 'POST',
    body: JSON.stringify(input),
  });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Could not save score summary.'));
  }
  return (await response.json()) as { profile: UserProfile; entry: ScoreSnapshot };
}

export async function deleteMyAccount(): Promise<void> {
  const response = await authFetch('/api/account/me', { method: 'DELETE' });
  if (!response.ok) {
    throw new Error(await parseErrorMessage(response, 'Could not delete your account data.'));
  }
}
