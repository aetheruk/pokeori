'use client'

import { useMemo, useState } from 'react'
import { SWRConfig } from 'swr'
import { ArtAcademyGame } from '@/app/(frontend)/game/research/encounter/art-academy'
import { PvpQueueModal } from '@/app/(frontend)/game/battles/pvp/pvp-queue-modal'
import { AudioProvider } from '@/context/AudioContext'
import { TrainerLeveling } from '@/components/game/trainer-leveling'
import { GridAppearanceFixture } from './grid-appearance-fixture'
import { GameNavigation } from '@/components/game/game-navigation'
import { UserProvider } from '@/context/UserContext'
import type { RequirementData } from '@/utilities/requirements'
import { encodeArtAcademyCells } from '@/utilities/research/art-academy'
import { AuthForm } from '@/app/(frontend)/auth/_components/auth-form'
import { ScratchCardModal } from '@/app/(frontend)/game/inventory/_components/scratch-card-modal'
import { GameActionRecovery } from '@/components/game/shared/GameActionRecovery'
import { VSAnimation } from '@/components/game/battles/VSAnimation'
import { Button } from '@/components/ui/button'
import { recoverGameAction } from '@/utilities/games/action-recovery'
import { ArcadeFixture } from './arcade-fixture'
import { CaptureFixture } from './capture-fixture'
import { CarddexDuplicateFixture } from './carddex-duplicate-fixture'
import { SyncFixture } from './sync-fixture'
import { SnakeFixture } from './snake-fixture'
import { DefenceFixture, DefenceEffectsFixture } from './defence-fixture'
import { RumblePackReveal } from '@/components/game/shared/RumblePackReveal'
import { getRumbleFigure } from '@/data/items/entries/rumble-figures'
import { RingBattleFixture } from './ring-battle-fixture'
import { PinballFixture } from './pinball-fixture'
import { MazeFixture } from './maze-fixture'
import { SurvivalFixture, type SurvivalV4FixtureMode } from './survival-fixture'
import { CircuitFixture } from './circuit-fixture'
import { DefenceEntryFixture } from './defence-entry-fixture'
import { SideScrollerGameFixture } from './side-scroller-game-fixture'
import { UfoFixture } from './ufo-fixture'
import { CoinPusherFixture } from './coin-pusher-fixture'
import { DexLayoutFixture } from './dex-layout-fixture'
import { PokemonDetailsDialog } from '@/app/(frontend)/game/pokemon/_components/pokemon-details-dialog'
import type { Pokemon } from '@/payload-types'
import { ArtisanBalanceFixture } from './artisan-balance-fixture'
import { PartyManagerFixture } from './party-manager-fixture'
import { MoveLoadoutWorkspace } from '@/components/game/moves'
import { getAllMoves } from '@/data/moves'

const scrollFixtureMoves = getAllMoves().slice(0, 60).map((move) => ({
  move, source: 'tm' as const, sourceLabel: 'Owned TM',
}))

/** Local-only fixtures: no account, reward, database or gameplay actions are invoked. */
export function UiTestFixture() {
  const [scratch, setScratch] = useState(false)
  const [intro, setIntro] = useState(false)
  const [art, setArt] = useState(false)
  const [queue, setQueue] = useState(false)
  const [arcade, setArcade] = useState(false)
  const [capture, setCapture] = useState(false)
  const [carddexDuplicates, setCarddexDuplicates] = useState(false)
  const [sync, setSync] = useState(false)
  const [snake, setSnake] = useState(false)
  const [defence,setDefence]=useState(false)
  const [survival, setSurvival] = useState<false | 'full' | 'quick' | 'evolution' | 'endless' | 'rarity' | 'v3' | 'v3-quick' | 'v3-geometry' | 'v3-endless' | 'v3-build' | 'v3-stress' | 'v3-stress-pickups'>(false)
  const [survivalV4, setSurvivalV4] = useState<SurvivalV4FixtureMode>(false)
  const [ringBattle,setRingBattle]=useState(false)
  const [rumblePack,setRumblePack]=useState(false)
  const [pinball,setPinball]=useState<false|'full'|'quick'|'demo'|'bubble'>(false)
  const [maze, setMaze] = useState<false | 'finite' | 'endless' | 'target' | 'rarity' | 'roundup' | 'roundup-endless'>(false)
  const [circuit, setCircuit] = useState(false)
  const [defenceEffects, setDefenceEffects] = useState(false)
  const [defenceEntry, setDefenceEntry] = useState(false)
  const [ringEntry,setRingEntry]=useState(false)
  const [sideScroller, setSideScroller] = useState<'run' | 'flap' | null>(null)
  const [ufo, setUfo] = useState<false | 'standard' | 'showcase' | 'high-stakes'>(false)
  const [coinPusher, setCoinPusher] = useState<false | 'standard' | 'high-stakes'>(false)
  const [inspector, setInspector] = useState(false)
  const [partyManager, setPartyManager] = useState(false)
  const [moveScrolling, setMoveScrolling] = useState(false)
  const [scrollFixtureSelected, setScrollFixtureSelected] = useState<string[]>([])
  const [navigation, setNavigation] = useState(false)
  const [dexLayout, setDexLayout] = useState(false)
  const [settings, setSettings] = useState(false)
  const [gridAppearance, setGridAppearance] = useState(false)
  const [artisanBalance, setArtisanBalance] = useState(false)
  const [status, setStatus] = useState('Ready')
  const artState = useMemo(() => ({ expiry: Date.now() + 3600000, roundData: { artAcademy: {
    spriteUrl: '/sprites/pokemon/home/normal/1.avif', palette: ['#293532', '#287f7a'], referenceCells: encodeArtAcademyCells(new Uint8Array(1024)), scoreGridSize: 32, guideGridSize: 3,
  } } }), [])
  const artActions = useMemo(() => ({
    start: async () => ({ success: true, ...artState }),
    complete: async () => ({ success: true, finalScore: 75 }),
  }), [artState])
  const pvpActions = useMemo(() => {
    let joins = 0
    let leaves = 0
    return {
      join: async () => { if (++joins === 1) throw new Error('Test join failure'); return { success: true, status: 'queued' as const } },
      check: async () => { throw new Error('Test status connection failure') },
      leave: async () => { if (++leaves === 1) throw new Error('Test cancellation failure'); return { success: true } },
    }
  }, [])
  if (sideScroller) {
    return (
      <SWRConfig value={{ isPaused: () => true }}>
        <UserProvider
          initialGameData={
            {
              user: { id: 'ui-test', trainerName: 'Test trainer' },
              inventory: [],
              pokemon: [],
            } as unknown as RequirementData
          }
        >
          <AudioProvider>
            <SideScrollerGameFixture gameType={sideScroller} />
          </AudioProvider>
        </UserProvider>
      </SWRConfig>
    )
  }
  if (defenceEffects) return <DefenceEffectsFixture />
  if (survivalV4) return <SurvivalFixture v4={survivalV4}/>
  if (survival) return <SurvivalFixture quick={survival === 'quick'} evolution={survival === 'evolution'} endless={survival === 'endless'} rarity={survival === 'rarity'} v3={survival === 'v3' ? 'full' : survival === 'v3-quick' ? 'quick' : survival === 'v3-geometry' ? 'geometry' : survival === 'v3-endless' ? 'endless' : survival === 'v3-build' ? 'build' : survival === 'v3-stress' ? 'stress' : survival === 'v3-stress-pickups' ? 'stress-pickups' : false}/>
  if (rumblePack) return <RumblePackReveal draws={[{figure:getRumbleFigure('rumble-fig-25')!,duplicate:false},{figure:getRumbleFigure('rumble-fig-1')!,duplicate:true},{figure:getRumbleFigure('rumble-fig-151')!,duplicate:false}]} onComplete={()=>setRumblePack(false)}/>
  if (ringBattle) return <RingBattleFixture/>
  if (pinball) return <PinballFixture quick={pinball==='quick'} demo={pinball==='demo'} bubbleDemo={pinball==='bubble'}/>
  if (maze) return <MazeFixture mode={maze} />
  if (circuit) return <CircuitFixture />
  if (ringEntry) return <DefenceEntryFixture ring/>
  if (defenceEntry) return <DefenceEntryFixture />
  if (carddexDuplicates) return <CarddexDuplicateFixture />
  if (artisanBalance) return <ArtisanBalanceFixture />
  return <>
    <div className="flex flex-wrap gap-3 p-4">
      <Button onClick={() => setScratch(true)}>Test scratch card</Button>
      <Button onClick={() => setIntro(true)}>Test battle intro</Button>
      <Button onClick={() => setArt((value) => !value)}>Test Art Academy</Button>
      <Button onClick={() => setQueue(true)}>Test ranked queue</Button>
      <Button onClick={() => setArcade(true)}>Test arcade checkpoint</Button>
      <Button onClick={() => setCapture(true)}>Test capture keyboard</Button>
      <Button onClick={() => setCarddexDuplicates(true)}>Test Carddex duplicates</Button>
      <Button onClick={() => setSync(true)}>Test scoped sync</Button>
      <Button onClick={() => setSnake(true)}>Test Onix joystick</Button>
      <Button onClick={()=>setDefence(true)}>Test Pokémon Defence</Button>
      <Button onClick={() => setSurvival('full')}>Test Pokémon Survival</Button>
      <Button onClick={() => setSurvival('endless')}>Test Pokémon Survival Endless</Button>
      <Button onClick={() => setSurvival('rarity')}>Test Survival Rarity</Button>
      <Button onClick={() => setSurvival('quick')}>Test Survival Quick</Button>
      <Button onClick={() => setSurvival('evolution')}>Test Survival Evolution</Button>
      <Button onClick={() => setSurvival('v3')}>Test Pokémon Survival V3</Button>
      <Button onClick={() => setSurvival('v3-quick')}>Test Survival V3 Quick</Button>
      <Button onClick={() => setSurvival('v3-geometry')}>Test Survival V3 Boss Geometry</Button>
      <Button onClick={() => setSurvival('v3-endless')}>Test Pokémon Survival V3 Endless</Button>
      <Button onClick={() => setSurvival('v3-build')}>Test Survival V3 Build</Button>
      <Button onClick={() => setSurvival('v3-stress')}>Test Survival V3 Stress</Button>
      <Button onClick={() => setSurvival('v3-stress-pickups')}>Test Survival V3 Stress Pickups</Button>
      <Button onClick={() => setSurvivalV4('full')}>Test Pokémon Survival V4</Button>
      <Button onClick={() => setSurvivalV4('endless')}>Test Pokémon Survival V4 Endless</Button>
      <Button onClick={() => setSurvivalV4('hunt')}>Test Survival V4 Hunt</Button>
      <Button onClick={() => setSurvivalV4('containment')}>Test Survival V4 Containment</Button>
      <Button onClick={() => setSurvivalV4('defend')}>Test Survival V4 Defend</Button>
      <Button onClick={() => setSurvivalV4('build')}>Test Survival V4 Build</Button>
      <Button onClick={() => setSurvivalV4('shadow-stress')}>Test Survival V4 Shadow Stress</Button>
      <Button onClick={() => setRingBattle(true)}>Test Pokémon Ring Battle</Button>
      <Button onClick={() => setRumblePack(true)}>Test Rumble Pack</Button>
      <Button onClick={() => setPinball('full')}>Test Pokémon Pinball</Button>
      <Button onClick={() => setPinball('quick')}>Test Pinball Quick</Button>
      <Button onClick={() => setPinball('demo')}>Test Pinball Multiball</Button>
      <Button onClick={() => setPinball('bubble')}>Test Pinball Bubbles</Button>
      <Button onClick={() => setMaze('finite')}>Test Gem Chase</Button>
      <Button onClick={() => setMaze('endless')}>Test Gem Chase Endless</Button>
      <Button onClick={() => setMaze('target')}>Test Gem Chase Target</Button>
      <Button onClick={() => setMaze('rarity')}>Test Maze Rarity</Button>
      <Button onClick={() => setMaze('roundup')}>Test Slowpoke Roundup</Button>
      <Button onClick={() => setMaze('roundup-endless')}>Test Slowpoke Roundup Endless</Button>
      <Button onClick={() => setCircuit(true)}>Test Magnemite Circuit</Button>
      <Button onClick={() => setDefenceEffects(true)}>Test Defence effects</Button>
      <Button onClick={() => setDefenceEntry(true)}>Test Defence entry</Button>
      <Button onClick={()=>setRingEntry(true)}>Test Ring Battle entry</Button>
      <Button onClick={() => setSideScroller('run')}>Test Rattata canvas</Button>
      <Button onClick={() => setSideScroller('flap')}>Test Flap canvas</Button>
      <Button onClick={() => setUfo('standard')}>Test UFO Catcher</Button>
      <Button onClick={() => setUfo('showcase')}>Test UFO Catcher Showcase</Button>
      <Button onClick={() => setUfo('high-stakes')}>Test UFO Catcher High Stakes</Button>
      <Button onClick={() => setCoinPusher('standard')}>Test Coin Pusher</Button>
      <Button onClick={() => setCoinPusher('high-stakes')}>Test Coin Pusher High Stakes</Button>
      <Button onClick={() => setInspector(true)}>Test Pokemon inspector</Button>
      <Button onClick={() => setPartyManager(true)}>Test party manager</Button>
      <Button onClick={() => setMoveScrolling(true)}>Test move scrolling</Button>
      <Button onClick={() => setNavigation(true)}>Test game navigation</Button>
      <Button onClick={() => setDexLayout(true)}>Test dex layouts</Button>
      <Button onClick={() => setSettings(true)}>Test trainer settings</Button>
      <Button onClick={() => setGridAppearance(true)}>Test grid appearance</Button>
      <Button onClick={() => setArtisanBalance(true)}>Test Artisan balance</Button>
      <Button onClick={() => {
        let attempts = 0
        setStatus('Waiting for result')
        void recoverGameAction(async () => {
          if (++attempts === 1) throw new Error('Simulated dropped response')
          return 'Saved score: 120'
        }, 'The test response was interrupted. Retry the same score.').then(setStatus)
      }}>Test dropped result</Button>
      <p role="status">{status}</p>
    </div>
    {gridAppearance && <GridAppearanceFixture />}
    {settings && <SWRConfig value={{ isPaused: () => true }}><UserProvider initialGameData={{ snapshotAt: '2026-01-01T00:00:00.000Z', user: { id: 'ui-test', trainerName: 'Test trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}><AudioProvider><div className="h-[850px] w-full"><TrainerLeveling saveCustomization={async () => ({ success: true })} /></div></AudioProvider></UserProvider></SWRConfig>}
    {art ? <SWRConfig value={{ isPaused: () => true }}><UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Test trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}><AudioProvider>
      <ArtAcademyGame encounter={{ id: 'ui-test-art', name: 'Art Academy test', description: 'Local drawing fixture', category: 'game', icon: { type: 'item', id: 'poke-ball' }, requirements: [], rewards: [], settings: { formId: '1', timeLimit: 3600, successThreshold: 50 } }} initialState={artState} actions={artActions} />
    </AudioProvider></UserProvider></SWRConfig> : <AuthForm />}
    <PvpQueueModal open={queue} onOpenChange={setQueue} configId="ui-test" userId="ui-test" actions={pvpActions} />
    <GameActionRecovery />
    {dexLayout && <DexLayoutFixture />}
    {navigation && <SWRConfig value={{ isPaused: () => true }}><UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Test trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}><AudioProvider><GameNavigation /></AudioProvider></UserProvider></SWRConfig>}
    {capture && <CaptureFixture />}
    {sync && <SyncFixture />}
    {snake && <SnakeFixture />}
    {defence && <DefenceFixture/>}
    {ufo && (
      <UfoFixture
        variant={ufo === 'high-stakes' ? 'high-stakes' : 'standard'}
        showcase={ufo === 'showcase' || ufo === 'high-stakes'}
      />
    )}
    {coinPusher && <CoinPusherFixture variant={coinPusher} />}
    {inspector && <SWRConfig value={{ isPaused: () => true }}><UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Test trainer', skills: { researching: { level: 10 } } }, inventory: [{ itemId: 'tm-rollout', quantity: 1 }], pokedex: [{ speciesId: 108, formId: '108', researchLevel: 1, caught: true }], pokemon: [] } as unknown as RequirementData}><AudioProvider><PokemonDetailsDialog pokemon={{ id: 'ui-test-pokemon', speciesId: 108, formId: '108', name: 'Inspector fixture', level: 5, identified: true } as Pokemon} boxes={[]} trigger={<Button>Open fixture inspector</Button>} /></AudioProvider></UserProvider></SWRConfig>}
    {partyManager && <PartyManagerFixture />}
    <MoveLoadoutWorkspace
      open={moveScrolling}
      onOpenChange={setMoveScrolling}
      pokemonName="Scroll fixture"
      entries={scrollFixtureMoves}
      selectedMoveIds={scrollFixtureSelected}
      maxMoves={4}
      hasChanges={scrollFixtureSelected.length > 0}
      isSaving={false}
      onToggleMove={(moveId) => setScrollFixtureSelected((current) => current.includes(moveId) ? current.filter((id) => id !== moveId) : [...current, moveId])}
      onClear={() => setScrollFixtureSelected([])}
      onAutoPick={() => {}}
      onSave={() => setMoveScrolling(false)}
      onDetails={() => {}}
    />
    {arcade ? <SWRConfig value={{ isPaused: () => true }}><UserProvider initialGameData={{ user: { id: 'ui-test', trainerName: 'Test trainer' }, inventory: [], pokemon: [] } as unknown as RequirementData}><AudioProvider><ArcadeFixture /></AudioProvider></UserProvider></SWRConfig> : null}
    <ScratchCardModal open={scratch} onOpenChange={setScratch} onClose={() => setScratch(false)} background="" icon={{ type: 'item', id: 'poke-ball' }} rewards={[]} />
    {intro && <VSAnimation player={{ name: 'Test trainer' }} enemy={{ name: 'Test rival' }} onComplete={() => setIntro(false)} />}
  </>
}
