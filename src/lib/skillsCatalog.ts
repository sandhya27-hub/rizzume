import rawCatalog from '../../data/skills.json';

export interface SkillEntry {
  id: string;
  skill: string;
  whyGrowing: string;
  sourceName: string;
  sourceUrl: string;
  resourceName: string;
  resourceUrl: string;
  lastChecked: string;
}

export interface SkillFieldGroup {
  id: string;
  label: string;
  skills: SkillEntry[];
}

export interface SkillsCatalog {
  lastUpdated: string;
  disclaimer: string;
  fields: SkillFieldGroup[];
}

export const SKILLS_CATALOG: SkillsCatalog = rawCatalog;

/**
 * Returns the field ID best matching a user's target role string,
 * so the relevant group opens first without claiming unverified trends.
 */
export function matchFieldIdForRole(targetRole: string | undefined): string {
  const normalized = (targetRole ?? '').toLowerCase();
  if (/data|analyst|analytics|bi|product analyst|scientist|sql/.test(normalized)) {
    return 'data-analytics';
  }
  if (/software|engineer|developer|qa|test|security|cloud|devops|backend|frontend|full/.test(normalized)) {
    return 'software-security';
  }
  if (/design|ux|ui|product design|accessibility|research/.test(normalized)) {
    return 'design-ux';
  }
  if (/market|sales|growth|brand|content|social|account|gtm/.test(normalized)) {
    return 'marketing-growth';
  }
  if (/finance|ops|operation|supply|project|accountant|audit|risk/.test(normalized)) {
    return 'finance-ops';
  }
  return SKILLS_CATALOG.fields[0]?.id ?? 'data-analytics';
}

/**
 * Guard helper: only returns true if a skill name maps to a verified entry
 * inside data/skills.json.
 */
export function isCatalogVerifiedSkill(skillName: string): boolean {
  const needle = skillName.trim().toLowerCase();
  if (!needle) return false;
  return SKILLS_CATALOG.fields.some((group) =>
    group.skills.some((entry) => entry.skill.toLowerCase().includes(needle) || needle.includes(entry.skill.toLowerCase())),
  );
}
