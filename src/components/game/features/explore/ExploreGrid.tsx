import { SectionDivider } from '@/components/ui/section-divider'
import { ExploreCard } from './ExploreCard'
import type { ExploreDisplayItem, ExploreItem, ExploreItemGroup } from './types'
import type { RequirementData } from '@/utilities/requirements'
import { cn } from '@/lib/utils'
import { memo, useMemo, type ReactNode } from 'react'
import {
  getLocationCardGroupName,
  isGymChallengeExploreItem,
  isLocationCardMode,
} from './grouping'

interface ExploreGridProps {
  filteredItems: ExploreItem[]
  pokemonCenterItems?: ExploreItem[]
  randomEvent?: ExploreItem | null
  vsSeekerEvent?: ExploreItem | null
  eventsCard?: ReactNode
  activeCategory: string
  activeVoyages: { voyageId: string; endTime: string }[]
  activeVoyageItems: ExploreItem[]
  activeExpedition: any | null
  activeExpeditionItem: ExploreItem | null
  trainerName: string
  userData: RequirementData
  hideEmptyState?: boolean
  takeoverStyle?: boolean
  onAction: (item: ExploreItem) => void
  playSelectSfx: () => void
  setActiveShop: (shop: any) => void
  setSelectedItem: (item: ExploreItem) => void
}

function ExploreGridComponent({
  filteredItems,
  pokemonCenterItems,
  randomEvent,
  vsSeekerEvent,
  eventsCard,
  activeCategory,
  activeVoyages,
  activeVoyageItems,
  activeExpedition,
  activeExpeditionItem,
  trainerName,
  userData,
  hideEmptyState = false,
  takeoverStyle = false,
  onAction,
  playSelectSfx,
  setActiveShop,
  setSelectedItem,
}: ExploreGridProps) {
  const showPokemonCenter = activeCategory === 'Dailies' && Boolean(pokemonCenterItems?.length)
  const typeDisplayNames = useMemo<Record<string, string>>(
    () => ({
      challenge: 'Challenges',
      chat: 'Conversations',
      location: 'Locations',
      battle: 'Trainer Battles',
      'gym-challenge': 'Gym Challenges',
      game: 'Mini Games',
      guild: 'Guilds',
      shop: 'Shops',
      voyage: 'Voyages',
      expedition: 'Expeditions',
      chronicle: 'Chronicles',
      task: activeCategory === 'Dailies' ? 'Daily Tasks' : 'Tasks',
    }),
    [activeCategory],
  )

  const groupedSections = useMemo(() => {
    const order: string[] = [
      'challenge',
      'chat',
      'task',
      'location',
      'gym-challenge',
      'battle',
      'game',
      'guild',
      'shop',
      'voyage',
      'chronicle',
      'expedition',
    ]

    const groups: Record<string, ExploreItem[]> = {}
    filteredItems.forEach((item) => {
      // Group route-style activities under their location card.
      let groupType = item.type as string
      if (isLocationCardMode(item)) {
        groupType = 'location'
      }
      if (item.type === 'task' && item.isChallenge) {
        groupType = 'challenge'
      }
      if (item.type === 'shop' && (item.originalData as any).guildCharterId) {
        groupType = 'guild'
      }
      if (
        item.type === 'task' &&
        (item.originalData as any).chat &&
        !item.isChallenge
      ) {
        groupType = 'chat'
      }
      if (item.type === 'expedition' && (item.originalData as any).chronicle) {
        groupType = 'chronicle'
      }
      if (isGymChallengeExploreItem(item)) {
        groupType = 'gym-challenge'
      }
      if (!groups[groupType]) groups[groupType] = []
      groups[groupType]!.push(item)
    })

    const getDisplayItems = (
      type: string,
      items: ExploreItem[],
    ): ExploreDisplayItem[] => {
      if (type !== 'location' && type !== 'game') {
        return items.map((item) => ({ kind: 'single', item }))
      }

      if (type === 'game') {
        const isGroupableResearchMode = (item: ExploreItem) =>
          item.type === 'game' &&
          (item.originalData as any).gameType !== 'fishing'

        const getResearchBaseName = (name: string) =>
          name.replace(/\s+EX$/i, '')
        const isExResearch = (item: ExploreItem) => /\s+EX$/i.test(item.name)

        const displayItems: ExploreDisplayItem[] = []
        const handledIds = new Set<string>()
        const groupableItems = items.filter(isGroupableResearchMode)

        items.forEach((item) => {
          if (handledIds.has(item.id)) return

          if (!isGroupableResearchMode(item)) {
            displayItems.push({ kind: 'single', item })
            handledIds.add(item.id)
            return
          }

          const baseName = getResearchBaseName(item.name)
          const gameType = (item.originalData as any).gameType
          const matchingItems = groupableItems.filter(
            (candidate) =>
              getResearchBaseName(candidate.name) === baseName &&
              candidate.category === item.category &&
              (candidate.subCategory || 'unassigned') ===
                (item.subCategory || 'unassigned') &&
              (candidate.originalData as any).gameType === gameType,
          )
          const hasNormal = matchingItems.some(
            (candidate) => !isExResearch(candidate),
          )
          const hasEx = matchingItems.some(isExResearch)

          if (matchingItems.length > 1 && hasNormal && hasEx) {
            matchingItems.forEach((candidate) => handledIds.add(candidate.id))
            const sortedModes = [...matchingItems].sort((a, b) => {
              const rank = (mode: ExploreItem) => (isExResearch(mode) ? 1 : 0)
              return rank(a) - rank(b) || a.name.localeCompare(b.name)
            })
            const primary = sortedModes[0]!
            const group: ExploreItemGroup = {
              id: `group:${primary.category}:${primary.subCategory || 'unassigned'}:${gameType}:${baseName}`,
              name: baseName,
              category: primary.category,
              subCategory: primary.subCategory,
              icon: primary.icon,
              items: sortedModes,
            }
            displayItems.push({ kind: 'group', group })
          } else {
            displayItems.push({ kind: 'single', item })
            handledIds.add(item.id)
          }
        })

        return displayItems
      }

      const displayItems: ExploreDisplayItem[] = []
      const handledIds = new Set<string>()
      const groupableItems = items.filter(isLocationCardMode)

      items.forEach((item) => {
        if (handledIds.has(item.id)) return

        if (!isLocationCardMode(item)) {
          displayItems.push({ kind: 'single', item })
          handledIds.add(item.id)
          return
        }

        const matchingItems = groupableItems.filter(
          (candidate) =>
            getLocationCardGroupName(candidate) ===
              getLocationCardGroupName(item) &&
            candidate.category === item.category &&
            (candidate.subCategory || 'unassigned') ===
              (item.subCategory || 'unassigned'),
        )
        const hasLocation = matchingItems.some(
          (candidate) => candidate.type === 'location',
        )
        const hasWildBattle = matchingItems.some(
          (candidate) =>
            candidate.type === 'battle' &&
            (candidate.originalData as any).isWildBattle,
        )
        const hasFishing = matchingItems.some(
          (candidate) =>
            candidate.type === 'game' &&
            (candidate.originalData as any).gameType === 'fishing',
        )
        const hasStudy = matchingItems.some(
          (candidate) => candidate.type === 'field-research',
        )
        const hasExpedition = matchingItems.some(
          (candidate) => candidate.type === 'expedition',
        )

        if (
          matchingItems.length > 1 &&
          (hasLocation ||
            hasWildBattle ||
            hasFishing ||
            hasStudy ||
            hasExpedition)
        ) {
          matchingItems.forEach((candidate) => handledIds.add(candidate.id))
          const sortedModes = [...matchingItems].sort((a, b) => {
            const rank = (mode: ExploreItem) => {
              if (mode.type === 'location') return 0
              if (mode.type === 'battle') return 1
              if (mode.type === 'field-research') return 2
              if (mode.type === 'game') return 3
              return 4
            }
            return rank(a) - rank(b) || a.name.localeCompare(b.name)
          })
          const primary = sortedModes[0]!
          const groupName = getLocationCardGroupName(primary)
          const group: ExploreItemGroup = {
            id: `group:${primary.category}:${primary.subCategory || 'unassigned'}:${groupName}`,
            name: groupName,
            category: primary.category,
            subCategory: primary.subCategory,
            icon: primary.icon,
            items: sortedModes,
          }
          displayItems.push({ kind: 'group', group })
        } else {
          displayItems.push({ kind: 'single', item })
          handledIds.add(item.id)
        }
      })

      return displayItems
    }

    const getDisplayName = (entry: ExploreDisplayItem) =>
      entry.kind === 'group' ? entry.group.name : entry.item.name

    return order.flatMap((type) => {
      const items = groups[type]
      if (!items || items.length === 0) return []

      const sortedItems = getDisplayItems(type, items).sort((a, b) =>
        getDisplayName(a).localeCompare(getDisplayName(b)),
      )

      return [{ type, items: sortedItems }]
    })
  }, [filteredItems])

  if (
    filteredItems.length === 0 &&
    !showPokemonCenter &&
    !randomEvent &&
    !vsSeekerEvent &&
    !eventsCard &&
    !(activeCategory === 'Dailies' && (activeExpeditionItem || activeVoyageItems.length > 0))
  ) {
    if (hideEmptyState) return null
    return (
      <div
        className="mx-auto max-w-xl rounded-md border border-dashed border-game-border-strong bg-game-canvas/60 px-4 py-10 text-center text-sm font-medium text-game-muted"
        role="status"
        aria-live="polite"
      >
        Nothing found in this area.
      </div>
    )
  }

  return (
    <div
      className={cn(
        'space-y-6',
        takeoverStyle && 'flex w-full flex-col items-center pb-8 md:pb-10',
      )}
    >
      {showPokemonCenter && (
        <section aria-label="Pokémon Center">
          <SectionDivider className="mb-6" variant="chip">
            <h2>Pokémon Center</h2>
          </SectionDivider>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {pokemonCenterItems?.map((item) => (
              <ExploreCard
                key={item.id}
                entry={{ kind: 'single', item }}
                trainerName={trainerName}
                userData={userData}
                activeVoyages={activeVoyages}
                activeExpedition={activeExpedition}
                onAction={onAction}
                playSelectSfx={playSelectSfx}
                setActiveShop={setActiveShop}
                setSelectedItem={setSelectedItem}
              />
            ))}
          </div>
        </section>
      )}
      {eventsCard}
      {activeCategory === 'Dailies' && activeExpeditionItem && (
        <div>
          <SectionDivider className="mb-6" variant="chip">
            Active Expedition
          </SectionDivider>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <ExploreCard
              entry={{ kind: 'single', item: activeExpeditionItem }}
              trainerName={trainerName}
              userData={userData}
              activeVoyages={activeVoyages}
              activeExpedition={activeExpedition}
              onAction={onAction}
              playSelectSfx={playSelectSfx}
              setActiveShop={setActiveShop}
              setSelectedItem={setSelectedItem}
            />
          </div>
        </div>
      )}
      {activeCategory === 'Dailies' && activeVoyageItems.length > 0 && (
        <div>
          <SectionDivider className="mb-6" variant="chip">
            Active Voyages
          </SectionDivider>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            {activeVoyageItems.map((item) => (
              <ExploreCard
                key={item.id}
                entry={{ kind: 'single', item }}
                trainerName={trainerName}
                userData={userData}
                activeVoyages={activeVoyages}
                activeExpedition={activeExpedition}
                onAction={onAction}
                playSelectSfx={playSelectSfx}
                setActiveShop={setActiveShop}
                setSelectedItem={setSelectedItem}
              />
            ))}
          </div>
        </div>
      )}
      {vsSeekerEvent && (
        <div>
          <SectionDivider className="mb-6" variant="chip">
            Tools
          </SectionDivider>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <ExploreCard
              key={vsSeekerEvent.id}
              entry={{ kind: 'single', item: vsSeekerEvent }}
              trainerName={trainerName}
              userData={userData}
              activeVoyages={activeVoyages}
              activeExpedition={activeExpedition}
              onAction={onAction}
              playSelectSfx={playSelectSfx}
              setActiveShop={setActiveShop}
              setSelectedItem={setSelectedItem}
            />
          </div>
        </div>
      )}
      {randomEvent && (
        <div>
          <SectionDivider className="mb-6" variant="chip">
            Random Event
          </SectionDivider>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
            <ExploreCard
              key={randomEvent.id}
              entry={{ kind: 'single', item: randomEvent }}
              trainerName={trainerName}
              userData={userData}
              activeVoyages={activeVoyages}
              activeExpedition={activeExpedition}
              onAction={onAction}
              playSelectSfx={playSelectSfx}
              setActiveShop={setActiveShop}
              setSelectedItem={setSelectedItem}
            />
          </div>
        </div>
      )}
      {groupedSections.map(({ type, items }) => {
        return (
          <div
            key={type}
            className={cn(
              'w-full',
              takeoverStyle && 'flex max-w-md flex-col items-center',
            )}
          >
            {!takeoverStyle && (
              <SectionDivider className="mb-6" variant="chip">
                {typeDisplayNames[type]}
              </SectionDivider>
            )}
            <div
              className={cn(
                'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4',
                takeoverStyle && 'flex w-full flex-col items-center gap-4',
              )}
            >
              {items.map((entry) => (
                <div
                  key={entry.kind === 'group' ? entry.group.id : entry.item.id}
                  className={cn('w-full', takeoverStyle && 'pokeori-golden-glow-card')}
                >
                  <div className={takeoverStyle ? 'relative z-10' : undefined}>
                    <ExploreCard
                      entry={entry}
                      trainerName={trainerName}
                      userData={userData}
                      activeVoyages={activeVoyages}
                      activeExpedition={activeExpedition}
                      onAction={onAction}
                      playSelectSfx={playSelectSfx}
                      setActiveShop={setActiveShop}
                      setSelectedItem={setSelectedItem}
                      centered={takeoverStyle}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>
        )
      })}
    </div>
  )
}

export const ExploreGrid = memo(
  ExploreGridComponent,
  (prev, next) =>
    prev.filteredItems === next.filteredItems &&
    prev.randomEvent === next.randomEvent &&
    prev.vsSeekerEvent === next.vsSeekerEvent &&
    prev.eventsCard === next.eventsCard &&
    prev.activeCategory === next.activeCategory &&
    prev.activeVoyages === next.activeVoyages &&
    prev.activeExpedition === next.activeExpedition &&
    prev.activeExpeditionItem === next.activeExpeditionItem &&
    prev.trainerName === next.trainerName &&
    prev.userData === next.userData &&
    prev.takeoverStyle === next.takeoverStyle,
)
