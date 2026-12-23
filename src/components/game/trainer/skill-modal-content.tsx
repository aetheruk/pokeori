'use client'

import {
  BookOpen,
  Map as MapIcon,
  Package,
  Shield,
  Sparkles,
  Swords,
  Trophy,
  Zap,
} from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { SectionDivider } from '@/components/ui/section-divider'
import type { Skill } from '@/data/skills/definitions'
import {
  getNextSkillGuideUnlocks,
  getSkillGuideUnlocks,
  type SkillGuideUnlock,
} from '@/data/skills/guide'
import { getTotalExpForLevel } from '@/data/skills/xp'
import { cn } from '@/lib/utils'
import type { CoreSkillId, SkillDataMap } from '@/utilities/skills/unlocks'

export type CoreSkill = Skill & { id: CoreSkillId }

function SkillUnlockCategoryIcon({
  category,
}: {
  category: SkillGuideUnlock['category']
}) {
  const iconClassName = 'h-8 w-8 text-game-moss-strong'

  switch (category) {
    case 'battle':
      return <Swords className={iconClassName} />
    case 'encounter':
      return <MapIcon className={iconClassName} />
    case 'items':
      return <Package className={iconClassName} />
    case 'pokemon':
      return <Sparkles className={iconClassName} />
    case 'progression':
      return <Trophy className={iconClassName} />
    case 'powers':
      return <Zap className={iconClassName} />
    case 'titles':
      return <Shield className={iconClassName} />
  }
}

function SkillUnlockIcon({ unlock }: { unlock: SkillGuideUnlock }) {
  const icon =
    unlock.icon ||
    (unlock.itemId ? { type: 'item' as const, id: unlock.itemId } : null)

  if (icon) {
    return (
      <TaskIconDisplay
        icon={icon}
        normalizeVisibleBounds
        outlineVisiblePixels
        className="h-9 w-9"
      />
    )
  }

  return <SkillUnlockCategoryIcon category={unlock.category} />
}

function getSkillUnlockCategoryLabel(category: SkillGuideUnlock['category']) {
  switch (category) {
    case 'battle':
      return 'Battle'
    case 'encounter':
      return 'Encounter'
    case 'items':
      return 'Items'
    case 'pokemon':
      return 'Pokemon'
    case 'progression':
      return 'Progression'
    case 'powers':
      return 'Powers'
    case 'titles':
      return 'Titles'
  }
}

const SkillUnlockList = memo(function SkillUnlockList({
  title,
  unlocks,
  level,
  limit,
  emptyMessage = 'All listed unlocks claimed',
}: {
  title: string
  unlocks: SkillGuideUnlock[]
  level: number
  limit?: number
  emptyMessage?: string
}) {
  const visibleUnlocks = useMemo(
    () => (typeof limit === 'number' ? unlocks.slice(0, limit) : unlocks),
    [limit, unlocks],
  )

  return (
    <div className="space-y-4">
      <SectionDivider textColor="text-game-moss-strong">{title}</SectionDivider>
      {visibleUnlocks.length === 0 ? (
        <div className="rounded-xl border border-game-moss/30 bg-game-moss/10 p-4 text-center text-xs font-bold uppercase tracking-widest text-game-moss-strong">
          {emptyMessage}
        </div>
      ) : (
        <div className="space-y-2">
          {visibleUnlocks.map((unlock) => {
            const unlocked = level >= unlock.level
            return (
              <div
                key={`${unlock.source}:${unlock.level}:${unlock.label}:${unlock.itemId || ''}`}
                className={cn(
                  'relative flex min-h-20 items-center gap-4 overflow-hidden rounded-md rounded-tr-none border p-4',
                  unlocked
                    ? 'border-game-moss/35 bg-game-surface-raised text-game-ink'
                    : 'border-game-card-border bg-game-surface text-game-muted',
                )}
              >
                <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
                  <SkillUnlockIcon unlock={unlock} />
                </div>
                <div className="relative z-10 min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-md rounded-tl-none bg-game-charcoal px-2 py-1 text-xs font-bold uppercase leading-tight tracking-[0.08em] text-white">
                      {unlock.label}
                    </span>
                    <span className="rounded-full border border-game-border bg-game-canvas px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] text-game-muted">
                      Level {unlock.level}
                    </span>
                  </div>
                  <div className="mt-1 line-clamp-2 text-[11px] leading-snug text-game-muted">
                    {unlock.description}
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
})

const SkillGuideTable = memo(function SkillGuideTable({
  unlocks,
  level,
}: {
  unlocks: SkillGuideUnlock[]
  level: number
}) {
  const { unlocksByLevel, levels } = useMemo(() => {
    const groups = unlocks.reduce<Record<number, SkillGuideUnlock[]>>(
      (accumulator, unlock) => {
        accumulator[unlock.level] = accumulator[unlock.level] || []
        accumulator[unlock.level].push(unlock)
        return accumulator
      },
      {},
    )

    return {
      unlocksByLevel: groups,
      levels: Object.keys(groups)
        .map(Number)
        .sort((a, b) => a - b),
    }
  }, [unlocks])

  return (
    <div className="space-y-4">
      <div className="overflow-hidden rounded-xl border border-game-border bg-game-surface">
        {levels.map((unlockLevel) => {
          const rows = unlocksByLevel[unlockLevel]
          const unlocked = level >= unlockLevel

          return (
            <div
              key={unlockLevel}
              className={cn(
                'border-b border-game-border p-3 last:border-b-0',
                unlocked ? 'bg-game-moss/5' : 'bg-game-canvas/40',
              )}
            >
              <SectionDivider
                className="mb-3"
                textColor={
                  unlocked ? 'text-game-moss-strong' : 'text-game-muted'
                }
              >
                Level {unlockLevel}
              </SectionDivider>
              <div className="space-y-2">
                {rows.map((unlock) => (
                  <div
                    key={`${unlock.source}:${unlock.level}:${unlock.label}:${unlock.itemId || ''}`}
                    className={cn(
                      'relative flex min-w-0 items-center gap-4 overflow-hidden rounded-md rounded-tr-none border p-4',
                      unlocked
                        ? 'border-game-moss/30 bg-game-surface-raised'
                        : 'border-game-card-border bg-game-surface',
                    )}
                  >
                    <div className="relative z-10 flex h-14 w-14 shrink-0 items-center justify-center">
                      <SkillUnlockIcon unlock={unlock} />
                    </div>
                    <div className="relative z-10 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="rounded-md rounded-tl-none bg-game-charcoal px-2 py-1 text-xs font-bold uppercase leading-tight tracking-[0.08em] text-white">
                          {unlock.label}
                        </span>
                        <span className="rounded-full border border-game-border bg-game-canvas px-2 py-0.5 text-[10px] font-black uppercase tracking-[0.08em] text-game-muted">
                          {getSkillUnlockCategoryLabel(unlock.category)}
                        </span>
                      </div>
                      <div className="mt-1 text-[11px] leading-snug text-game-muted">
                        {unlock.description}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
})

export function SkillModalContent({
  selectedSkill,
  userSkills,
}: {
  selectedSkill: CoreSkill
  userSkills: SkillDataMap
}) {
  const skillData = userSkills[selectedSkill.id] || { level: 1, exp: 0 }
  const level = skillData.level || 1
  const exp = skillData.exp || 0
  const nextLevelTotalExp = getTotalExpForLevel(level + 1)
  const currentLevelTotalExp = getTotalExpForLevel(level)
  const progress =
    nextLevelTotalExp > currentLevelTotalExp
      ? Math.max(
          0,
          Math.min(
            ((exp - currentLevelTotalExp) /
              (nextLevelTotalExp - currentLevelTotalExp)) *
              100,
            100,
          ),
        )
      : 100
  const skillId = selectedSkill.id
  const [showFullGuide, setShowFullGuide] = useState(false)
  const nextUnlocks = useMemo(
    () => getNextSkillGuideUnlocks(skillId, level),
    [skillId, level],
  )
  const allUnlocks = showFullGuide ? getSkillGuideUnlocks(skillId) : null

  return (
    <div className="space-y-8">
      <div>
        <SectionDivider textColor="text-game-moss-strong">
          Current Rank {level}
        </SectionDivider>
        <div className="mt-5 grid grid-cols-2 gap-3">
          <div className="rounded-xl border border-game-border bg-game-surface-raised p-4 text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-game-muted">
              Total XP
            </div>
            <div className="mt-1 text-lg font-black text-game-ink">
              {exp.toLocaleString()}
            </div>
          </div>
          <div className="rounded-xl border border-game-border bg-game-surface-raised p-4 text-center">
            <div className="text-[10px] font-black uppercase tracking-widest text-game-muted">
              Next Level
            </div>
            <div className="mt-1 text-lg font-black text-game-ink">
              {level >= 100 ? 'Mastered' : nextLevelTotalExp.toLocaleString()}
            </div>
          </div>
        </div>
      </div>

      <SectionDivider textColor="text-game-moss-strong">
        Next Rank Progress
      </SectionDivider>
      <div className="space-y-4">
        <div className="flex justify-between items-end px-1">
          <span className="text-[10px] font-black text-game-muted tracking-widest uppercase">
            Training Progress
          </span>
          <span className="text-xs font-black tracking-tighter text-game-moss-strong">
            {exp.toLocaleString()}{' '}
            <span className="text-game-muted text-[10px] ml-1">
              / {nextLevelTotalExp.toLocaleString()} XP
            </span>
          </span>
        </div>
        <div
          className="h-3 overflow-hidden rounded-full border border-game-border bg-game-canvas"
          role="progressbar"
          aria-label={`${selectedSkill.name} rank progress`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progress)}
        >
          <div
            className="h-full bg-game-ochre transition-all duration-500 motion-reduce:transition-none"
            style={{ width: `${progress}%` }}
          />
        </div>
        <div className="flex items-center justify-center gap-2 pt-2">
          <div className="h-px bg-game-border flex-1" />
          <p className="text-[10px] text-game-muted font-bold uppercase tracking-[0.2em] whitespace-nowrap">
            {level >= 100 ? 'Skill fully mastered' : 'Training progress'}
          </p>
          <div className="h-px bg-game-border flex-1" />
        </div>
      </div>

      <SkillUnlockList
        title="Next Unlocks"
        unlocks={nextUnlocks}
        level={level}
        limit={4}
        emptyMessage="No remaining listed unlocks"
      />
      <div className="space-y-4">
        <SectionDivider textColor="text-game-moss-strong">
          Skill Guide
        </SectionDivider>
        <Button
          type="button"
          className="w-full"
          onClick={() => setShowFullGuide((current) => !current)}
        >
          <BookOpen className="h-4 w-4" />
          {showFullGuide ? 'Hide Full Guide' : 'Show Full Guide'}
        </Button>
        {allUnlocks ? (
          <SkillGuideTable unlocks={allUnlocks} level={level} />
        ) : null}
      </div>
    </div>
  )
}
