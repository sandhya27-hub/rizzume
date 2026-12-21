import { useState } from 'react';
import { BookOpen, Calendar, ExternalLink, Info } from 'lucide-react';
import { COPY, t, type VoiceMode } from '../copy';
import { SKILLS_CATALOG, matchFieldIdForRole } from '../lib/skillsCatalog';
import { handleTablistKeyDown } from '../lib/keyboardNav';
import { Card } from './ui/Card';
import { Badge } from './ui/Badge';

interface SkillsToLevelUpProps {
  mode: VoiceMode;
  targetRole?: string;
}

export function SkillsToLevelUp({ mode, targetRole }: SkillsToLevelUpProps) {
  const defaultField = targetRole ? matchFieldIdForRole(targetRole) : 'all';
  const [selectedFieldId, setSelectedFieldId] = useState<string>(defaultField);

  const visibleGroups =
    selectedFieldId === 'all'
      ? SKILLS_CATALOG.fields
      : SKILLS_CATALOG.fields.filter((g) => g.id === selectedFieldId);

  return (
    <section aria-labelledby="skills-level-up-heading" className="space-y-5">
      <div className="space-y-2">
        <h2
          id="skills-level-up-heading"
          className="font-display text-2xl leading-tight text-ink sm:text-3xl"
        >
          {t(COPY.skills.heading, mode)}
        </h2>
        <p className="max-w-2xl text-sm leading-relaxed text-ink-muted sm:text-base">
          {t(COPY.skills.subtitle, mode)}
        </p>
      </div>

      {/* Field Filter Tabs */}
      <div
        className="flex flex-wrap gap-2"
        role="tablist"
        aria-label="Skill fields"
        onKeyDown={(e) =>
          handleTablistKeyDown(
            e,
            ['all', ...SKILLS_CATALOG.fields.map((f) => f.id)],
            selectedFieldId,
            setSelectedFieldId,
          )
        }
      >
        <button
          type="button"
          role="tab"
          aria-selected={selectedFieldId === 'all'}
          onClick={() => setSelectedFieldId('all')}
          className={`min-h-[44px] cursor-pointer whitespace-nowrap border-2 border-ink px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
            selectedFieldId === 'all'
              ? 'bg-ink text-paper-surface shadow-[2px_2px_0px_#C8F135]'
              : 'bg-paper text-ink hover:bg-lime'
          }`}
        >
          {t(COPY.skills.filterAll, mode)}
        </button>

        {SKILLS_CATALOG.fields.map((field) => {
          const active = selectedFieldId === field.id;
          return (
            <button
              key={field.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSelectedFieldId(field.id)}
              className={`min-h-[44px] cursor-pointer whitespace-nowrap border-2 border-ink px-3.5 py-2 text-xs font-bold transition-colors sm:text-sm ${
                active
                  ? 'bg-cobalt text-paper-surface shadow-[2px_2px_0px_#141414]'
                  : 'bg-paper text-ink hover:bg-lime'
              }`}
            >
              {field.label}
            </button>
          );
        })}
      </div>

      {/* Grouped Skill Cards */}
      <div className="space-y-6">
        {visibleGroups.map((group) => (
          <div key={group.id} className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b-[3px] border-ink pb-2">
              <h3 className="font-display text-xl text-ink">{group.label}</h3>
              <Badge tone="paper">{group.skills.length} skills</Badge>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              {group.skills.map((entry) => (
                <Card key={entry.id} tone="paper" shadow="sm" className="flex flex-col justify-between gap-4">
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <h4 className="font-display text-lg leading-snug text-ink">
                        {entry.skill}
                      </h4>
                      <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-ink-muted">
                        <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          {t(COPY.skills.checkedLabel, mode)}: {entry.lastChecked}
                        </span>
                      </span>
                    </div>

                    <div>
                      <p className="font-mono text-[11px] font-bold uppercase tracking-wide text-cobalt">
                        {t(COPY.skills.whyLabel, mode)}
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-ink">
                        {entry.whyGrowing}
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 border-t-2 border-dashed border-ink/25 pt-3">
                    <a
                      href={entry.sourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between gap-2 border-2 border-ink bg-paper px-3 py-2 text-xs font-bold text-ink underline decoration-2 underline-offset-2 transition-colors hover:bg-paper-deep"
                    >
                      <span className="truncate">
                        {t(COPY.skills.sourceLabel, mode)}: {entry.sourceName}
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
                    </a>

                    <a
                      href={entry.resourceUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex min-h-[44px] items-center justify-between gap-2 border-2 border-ink bg-lime px-3 py-2 text-xs font-bold text-ink transition-colors hover:bg-ink hover:text-lime"
                    >
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <BookOpen className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {t(COPY.skills.learnLabel, mode)}: {entry.resourceName}
                        </span>
                      </span>
                      <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
                    </a>
                  </div>
                </Card>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="flex items-start gap-2.5 border-2 border-ink bg-paper-surface p-3.5 text-xs font-medium text-ink-muted">
        <Info className="mt-0.5 h-4 w-4 shrink-0 text-cobalt" aria-hidden="true" />
        <p className="leading-snug">{t(COPY.skills.verificationNote, mode)}</p>
      </div>
    </section>
  );
}
