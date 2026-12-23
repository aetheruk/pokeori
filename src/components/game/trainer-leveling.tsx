'use client'

import { useMenuScroll } from '@/hooks/use-menu-session'
import {
  BookOpen,
  Loader2,
  Pencil,
  User as UserIcon,
} from 'lucide-react'
import Image from 'next/image'
import { lazy, Suspense, useCallback, useEffect, useMemo, useState } from 'react'
import type { CSSProperties, SyntheticEvent } from 'react'
import { toast } from 'sonner'
import { updateUserCustomization } from '@/app/(frontend)/game/actions'
import { TrainerCard } from '@/components/game/battles/TrainerCard'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { BadgeShowcase } from '@/components/game/trainer/badge-showcase'
import { TrainerSettings } from '@/components/game/trainer/trainer-settings'
import { TrainerGuilds } from '@/components/game/guilds/trainer-guilds'
import type { CoreSkill } from '@/components/game/trainer/skill-modal-content'
import { Button } from '@/components/ui/button'
import { ResponsivePanel } from '@/components/ui/responsive-panel'
import { SectionDivider } from '@/components/ui/section-divider'
import { useScrollClickGuard } from '@/hooks/useScrollClickGuard'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useUser } from '@/context/UserContext'
import { type Skill, skills } from '@/data/skills/definitions'
import { getTotalExpForLevel } from '@/data/skills/xp'
import { getVisibleBoundsImageStyle } from '@/utilities/visible-image-bounds'
import {
  banners,
  getBanner,
  getIcon,
  getTitle,
  icons,
  titles,
} from '@/data/user'
import { getPvpRecord } from '@/utilities/battle/pvp-rating'
import { cn } from '@/lib/utils'
import {
  getEquipableTitleIds,
  type SkillDataMap,
} from '@/utilities/skills/unlocks'

const LazySkillModalContent = lazy(() =>
  import('@/components/game/trainer/skill-modal-content').then((module) => ({
    default: module.SkillModalContent,
  })),
)

const coreSkills = skills.filter(
  (skill): skill is CoreSkill =>
    skill.id === 'battling' ||
    skill.id === 'catching' ||
    skill.id === 'researching' ||
    skill.id === 'artisan',
)

function SkillDisplayIcon({
  skill,
  className,
  fallbackClassName,
  width,
  height,
  normalizeVisibleBounds = false,
}: {
  skill: Pick<Skill, 'iconId' | 'name'>
  className: string
  fallbackClassName: string
  width: number
  height: number
  normalizeVisibleBounds?: boolean
}) {
  const [visibleBoundsStyle, setVisibleBoundsStyle] = useState<CSSProperties>()

  useEffect(() => {
    setVisibleBoundsStyle(undefined)
  }, [skill.iconId, normalizeVisibleBounds])

  const handleImageLoad = useCallback(
    (event: SyntheticEvent<HTMLImageElement>) => {
      if (!normalizeVisibleBounds) return
      const style = getVisibleBoundsImageStyle(event.currentTarget)
      if (style) setVisibleBoundsStyle(style)
    },
    [normalizeVisibleBounds],
  )

  if (skill.iconId?.match(/\.(?:avif|png|webp|jpe?g)$/)) {
    return (
      <Image
        src={`/fallback/skills/${skill.iconId}`}
        alt={skill.name}
        width={width}
        height={height}
        className={className}
        onLoad={normalizeVisibleBounds ? handleImageLoad : undefined}
        style={visibleBoundsStyle}
      />
    )
  }

  return <UserIcon className={fallbackClassName} />
}

export function TrainerLeveling({
  saveCustomization = updateUserCustomization,
}: {
  saveCustomization?: typeof updateUserCustomization
} = {}) {
  const menuScroll = useMenuScroll('trainer-leveling')
  const { user, refreshUser, updateUserContext } = useUser()
  const scrollClickGuard = useScrollClickGuard()
  const [selectedSkill, setSelectedSkill] = useState<CoreSkill | null>(null)
  const [isSkillModalOpen, setIsSkillModalOpen] = useState(false)
  const [isCustomizeModalOpen, setIsCustomizeModalOpen] = useState(false)
  const [selectedBanner, setSelectedBanner] = useState<string | null>(null)
  const [selectedIcon, setSelectedIcon] = useState<string | null>(null)
  const [selectedTitle, setSelectedTitle] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)
  const userSkills = (user?.skills || {}) as SkillDataMap
  const equipableTitleIdSet = useMemo(
    () =>
      new Set(
        getEquipableTitleIds((user as any)?.unlockedTitles, user?.skills),
      ),
    [user?.skills, (user as any)?.unlockedTitles],
  )
  const availableBanners = banners.filter((banner) =>
    ((user as any)?.unlockedBanners || ['lab']).includes(banner.id),
  )
  const availableIcons = icons.filter((icon) =>
    (
      (user as any)?.unlockedIcons || ['ditto', 'trainer-red', 'trainer-leaf']
    ).includes(icon.id),
  )
  const editorBanner = getBanner(selectedBanner || 'lab')
  const editorIcon = getIcon(selectedIcon || 'ditto')
  const editorTitle = getTitle(selectedTitle || 'new-beginnings')

  if (!user) return null
  const pvpRecord = getPvpRecord(user.rankings?.pvp)

  return (
    <div className="game-paper-background relative flex h-full min-h-0 flex-col overflow-hidden bg-game-canvas text-game-ink">
      {/* Trainer Profile Header */}
      <div className="relative z-10 w-full shrink-0 flex-col">
        <div className="w-full flex-shrink-0">
          <div className="relative group">
            <TrainerCard
              name={user.trainerName}
              icon={(user as any).icon}
              banner={(user as any).banner}
              title={(user as any).title}
              className="aspect-[8/5] w-full overflow-hidden rounded-none border-b border-game-border bg-game-surface md:h-36 md:aspect-auto xl:h-44"
            >
              {/* Unframed edit icon; retain a full touch target. */}
              <button
                type="button"
                onClick={() => {
                  setSelectedBanner((user as any).banner || 'lab')
                  setSelectedIcon((user as any).icon || 'ditto')
                  const currentTitle = (user as any).title || 'new-beginnings'
                  setSelectedTitle(
                    equipableTitleIdSet.has(currentTitle) &&
                      titles.some((title) => title.id === currentTitle)
                      ? currentTitle
                      : 'new-beginnings',
                  )
                  setIsCustomizeModalOpen(true)
                }}
                aria-label="Customize trainer card"
                title="Customize trainer card"
                className="game-focus-ring absolute right-2 top-2 z-20 flex h-11 w-11 items-center justify-center rounded-md text-game-cream/85 transition-colors hover:text-game-cream"
              >
                <Pencil
                  className="h-5 w-5 drop-shadow-sm"
                  strokeWidth={1.5}
                  aria-hidden="true"
                />
              </button>
            </TrainerCard>
          </div>
        </div>
      </div>

      <div ref={menuScroll} className="relative z-10 mx-auto flex min-h-0 w-full max-w-5xl flex-1 flex-col space-y-6 overflow-y-auto px-4 pb-20 pt-5 scrollbar-thin scrollbar-track-transparent scrollbar-thumb-game-border md:px-6">
        {/* Skills Section */}
        <div className="space-y-4">
          <SectionDivider variant="chip">Skills</SectionDivider>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {coreSkills.map((skill) => {
              const skillData = userSkills[skill.id] || { level: 1, exp: 0 }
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

              return (
                <button
                  type="button"
                  key={skill.id}
                  data-haptic-disabled="true"
                  aria-label={`View ${skill.name} skill details`}
                  {...scrollClickGuard}
                  onClick={() => {
                    setSelectedSkill(skill)
                    setIsSkillModalOpen(true)
                  }}
                  className="game-focus-ring group flex min-h-16 w-full cursor-pointer items-center gap-3 rounded-md border border-game-border bg-game-surface p-3 text-left transition-colors hover:border-game-moss/35 hover:bg-game-surface-raised"
                >
                  <SkillDisplayIcon
                    skill={skill}
                    width={56}
                    height={56}
                    className="h-12 w-12 shrink-0 object-contain"
                    fallbackClassName="h-10 w-10 shrink-0 text-game-muted"
                  />

                  <div className="flex-1 min-w-0 space-y-2">
                    <div className="flex justify-between items-end">
                      <div className="space-y-0.5 min-w-0">
                        <h3 className="truncate text-sm font-semibold text-game-ink">
                          {skill.name}
                        </h3>
                        <div className="text-[11px] leading-none text-game-muted">
                          {exp.toLocaleString()} /{' '}
                          {nextLevelTotalExp.toLocaleString()} XP
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="mb-0.5 text-[10px] font-black uppercase leading-none text-game-moss-strong">
                          Rank
                        </div>
                        <div className="text-xl font-semibold leading-none text-game-moss-strong">
                          {level}
                        </div>
                      </div>
                    </div>

                    <div
                      className="relative h-1.5 w-full overflow-hidden rounded-full border border-game-border bg-game-surface-raised"
                      role="progressbar"
                      aria-label={`${skill.name} rank progress`}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-valuenow={Math.round(progress)}
                    >
                      <div
                        className="absolute inset-y-0 left-0 rounded-full bg-game-ochre transition-all duration-500 motion-reduce:transition-none"
                        style={{ width: `${progress}%` }}
                      />
                    </div>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <TrainerGuilds />

        {/* Ranked PvP Section */}
        <div className="space-y-4">
          <SectionDivider variant="chip">Ranking</SectionDivider>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 xl:grid-cols-3">
            <div className="flex min-h-16 w-full items-center gap-3 rounded-md border border-game-border bg-game-surface p-3 text-left">
              <Image
                src="/fallback/skills/ranked-v2.png"
                alt=""
                width={56}
                height={56}
                className="h-12 w-12 shrink-0 object-contain"
                aria-hidden="true"
              />

              <div className="min-w-0 flex-1 space-y-1">
                <h3 className="truncate text-sm font-semibold text-game-ink">
                  Ranked PvP
                </h3>
                <div className="text-[11px] leading-none text-game-muted">
                  {pvpRecord.wins}W · {pvpRecord.losses}L · {pvpRecord.draws}D
                </div>
              </div>

              <div className="shrink-0 text-right">
                <div className="mb-0.5 text-[10px] font-black uppercase leading-none text-game-moss-strong">
                  Rating
                </div>
                <div className="text-xl font-semibold leading-none text-game-moss-strong">
                  {pvpRecord.rating.toLocaleString()}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Badges Section */}
        <div className="space-y-4">
          <SectionDivider variant="chip">Gym Badges</SectionDivider>
          <BadgeShowcase />
        </div>
        <TrainerSettings />
      </div>

      <GameInfoModal
        open={isSkillModalOpen && Boolean(selectedSkill)}
        onOpenChange={setIsSkillModalOpen}
        presentation="drawer"
        desktopBreakpoint="lg"
        title={selectedSkill?.name || 'Skill Guide'}
        description={selectedSkill?.description}
        category="Skill Guide"
        background="/backgrounds/lab.avif"
        icon={
          selectedSkill ? (
            <SkillDisplayIcon
              skill={selectedSkill}
              width={48}
              height={48}
              className="h-12 w-12 object-contain"
              fallbackClassName="h-8 w-8 text-game-muted"
              normalizeVisibleBounds
            />
          ) : (
            <BookOpen className="h-8 w-8 text-game-muted" />
          )
        }
      >
        {isSkillModalOpen && selectedSkill ? (
          <Suspense
            fallback={
              <div className="flex items-center justify-center py-12 text-game-muted">
                <Loader2 className="h-6 w-6 animate-spin" aria-hidden="true" />
              </div>
            }
          >
            <LazySkillModalContent
              selectedSkill={selectedSkill}
              userSkills={userSkills}
            />
          </Suspense>
        ) : null}
      </GameInfoModal>

      <ResponsivePanel
        open={isCustomizeModalOpen}
        onOpenChange={(open) => {
          if (!isSaving) setIsCustomizeModalOpen(open)
        }}
        title={user.trainerName || 'Trainer'}
        description={editorTitle?.name || 'New Beginnings'}
        icon={
          <TaskIconDisplay
            icon={editorIcon?.icon || { type: 'pokemon', id: '132' }}
            className="h-20 w-20 md:h-24 md:w-24"
            normalizeVisibleBounds
            outlineVisiblePixels
            priority
          />
        }
        background={editorBanner?.imagePath || '/backgrounds/lab.avif'}
        heroLabel="Edit trainer card"
        desktopBreakpoint="lg"
        desktopWidth="min(44vw, 560px)"
        heroClassName="min-h-[24dvh] pb-5 pt-[max(3rem,env(safe-area-inset-top))] md:min-h-[26dvh]"
        iconClassName="!h-16 !w-16 md:!h-20 md:!w-20"
        className="flex flex-col overflow-hidden"
        headerClassName="shrink-0"
        dismissible={!isSaving}
      >
        <div className="min-h-0 flex-1 overflow-y-auto p-4">
          <fieldset disabled={isSaving} className="min-w-0 space-y-4">
            <div className="space-y-2">
              <label htmlFor="trainer-banner" className="text-sm font-semibold">
                Background
              </label>
              <Select
                value={selectedBanner || 'lab'}
                onValueChange={setSelectedBanner}
                disabled={isSaving}
              >
                <SelectTrigger id="trainer-banner" className="min-h-11 w-full">
                  <SelectValue placeholder="Choose a background" />
                </SelectTrigger>
                <SelectContent>
                  {availableBanners.map((banner) => (
                    <SelectItem key={banner.id} value={banner.id}>
                      {banner.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <details className="rounded-md border border-game-border bg-game-surface">
              <summary className="game-focus-ring flex min-w-0 cursor-pointer items-center justify-between gap-3 rounded-md p-3 text-sm font-semibold">
                <span className="shrink-0">Avatar</span>
                <span className="min-w-0 truncate text-right font-normal text-game-muted">
                  {availableIcons.find((icon) => icon.id === selectedIcon)
                    ?.name || 'Ditto'}
                </span>
              </summary>
              <div className="grid max-h-48 grid-cols-[repeat(auto-fill,minmax(3rem,1fr))] gap-2 overflow-x-hidden overflow-y-auto px-3 pb-3">
                {availableIcons.map((icon) => (
                  <button
                    key={icon.id}
                    type="button"
                    onClick={() => setSelectedIcon(icon.id)}
                    aria-pressed={selectedIcon === icon.id}
                    aria-label={`Use ${icon.name} trainer avatar`}
                    title={icon.name}
                    className={cn(
                      'game-focus-ring mx-auto flex h-12 w-12 items-center justify-center rounded-md border transition-colors',
                      selectedIcon === icon.id
                        ? 'border-game-charcoal bg-game-charcoal/5 text-game-charcoal-strong'
                        : 'border-game-border bg-game-surface hover:border-game-charcoal',
                    )}
                  >
                    <TaskIconDisplay
                      icon={icon.icon}
                      className="h-11 w-11"
                      normalizeVisibleBounds
                      outlineVisiblePixels
                    />
                  </button>
                ))}
              </div>
            </details>

            <div className="space-y-2">
              <label htmlFor="trainer-title" className="text-sm font-semibold">
                Title
              </label>
              <Select
                value={selectedTitle || 'new-beginnings'}
                onValueChange={setSelectedTitle}
                disabled={isSaving}
              >
                <SelectTrigger id="trainer-title" className="min-h-11 w-full">
                  <SelectValue placeholder="Choose a title" />
                </SelectTrigger>
                <SelectContent>
                  {titles
                    .filter((title) => equipableTitleIdSet.has(title.id))
                    .map((title) => (
                      <SelectItem key={title.id} value={title.id}>
                        {title.name}
                      </SelectItem>
                    ))}
                </SelectContent>
              </Select>
            </div>
          </fieldset>
        </div>
        <div className="flex shrink-0 gap-2 border-t border-game-border p-4 pl-[max(4rem,env(safe-area-inset-left))]">
          <Button
            variant="outline"
            disabled={isSaving}
            onClick={() => setIsCustomizeModalOpen(false)}
            className="min-h-11"
          >
            Cancel
          </Button>
          <Button
            disabled={isSaving}
            className="min-h-11 flex-1"
            onClick={async () => {
              setIsSaving(true)
              try {
                const changes = {
                  banner: selectedBanner || user.banner || 'lab',
                  icon: selectedIcon || user.icon || 'ditto',
                  title: selectedTitle || user.title || 'new-beginnings',
                }
                const result = await saveCustomization(changes)
                if (result.success) {
                  updateUserContext(changes)
                  void refreshUser(true, ['storyState'])
                  setIsCustomizeModalOpen(false)
                  toast.success('Trainer card updated')
                } else {
                  toast.error(result.error || 'Failed to update profile')
                }
              } catch {
                toast.error('Failed to update profile')
              } finally {
                setIsSaving(false)
              }
            }}
          >
            {isSaving ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                Saving…
              </>
            ) : (
              'Save changes'
            )}
          </Button>
        </div>
      </ResponsivePanel>
    </div>
  )
}
