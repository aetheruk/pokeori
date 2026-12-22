import { describe, expect, test } from 'bun:test'
import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import { allGames, getGameById } from '@/data/games'
import { getItemByMoveId, items, itemsByMoveId } from '@/data/items'
import { getLocationById, locations } from '@/data/locations'
import { getTaskById, tasks } from '@/data/tasks'

function walkSourceFiles(dir: string): string[] {
  const results: string[] = []
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const fullPath = join(dir, entry.name)
    if (entry.isDirectory()) {
      results.push(...walkSourceFiles(fullPath))
    } else if (entry.isFile() && /\.(ts|tsx)$/.test(entry.name)) {
      results.push(fullPath)
    }
  }
  return results
}

describe('Phase 5 O(1) catalog indexes', () => {
  test('getTaskById matches linear tasks.find lookups', () => {
    const samples = [
      tasks[0],
      tasks[Math.floor(tasks.length / 2)],
      tasks[tasks.length - 1],
    ]
    for (const task of samples) {
      expect(getTaskById(task.id)).toBe(task)
    }
    expect(getTaskById('nonexistent-task-id')).toBeUndefined()
    expect(getTaskById(undefined)).toBeUndefined()
  })

  test('getLocationById matches linear locations.find lookups', () => {
    const samples = [
      locations[0],
      locations[Math.floor(locations.length / 2)],
      locations[locations.length - 1],
    ]
    for (const location of samples) {
      expect(getLocationById(location.id)).toBe(location)
    }
    expect(getLocationById('nonexistent-location-id')).toBeUndefined()
    expect(getLocationById(undefined)).toBeUndefined()
  })

  test('getGameById matches linear allGames.find lookups', () => {
    const samples = [
      allGames[0],
      allGames[Math.floor(allGames.length / 2)],
      allGames[allGames.length - 1],
    ]
    for (const game of samples) {
      expect(getGameById(game.id)).toBe(game)
    }
    expect(getGameById('nonexistent-game-id')).toBeUndefined()
    expect(getGameById(undefined)).toBeUndefined()
  })

  test('getItemByMoveId and itemsByMoveId match linear item scans', () => {
    const moveItems = items.filter((item) => Boolean(item.moveId))
    expect(moveItems.length).toBeGreaterThan(0)

    const seenMoves = new Set<string>()
    for (const item of moveItems) {
      if (!item.moveId || seenMoves.has(item.moveId)) continue
      seenMoves.add(item.moveId)
      const firstLinear = items.find((entry) => entry.moveId === item.moveId)
      const allLinear = items.filter((entry) => entry.moveId === item.moveId)
      expect(allLinear).toHaveLength(1)
      expect(getItemByMoveId(item.moveId)).toBe(firstLinear)
      expect(itemsByMoveId.get(item.moveId)).toBe(firstLinear)
    }

    expect(getItemByMoveId('nonexistent-move-id')).toBeUndefined()
    expect(getItemByMoveId(undefined)).toBeUndefined()
  })
})

describe('Phase 5 bundle and AudioContext subscription guards', () => {
  test('shared reward mapping and wild encounter client do not statically import @/data/tasks', () => {
    const rewardMapping = readFileSync(
      resolve(process.cwd(), 'src/components/game/shared/reward-mapping.tsx'),
      'utf8',
    )
    expect(rewardMapping).not.toMatch(/import\s+.*from\s+['"]@\/data\/tasks['"]/)
    expect(rewardMapping).toContain('getItemById')

    const encounterClient = readFileSync(
      resolve(
        process.cwd(),
        'src/app/(frontend)/game/locations/encounter/encounter-client.tsx',
      ),
      'utf8',
    )
    expect(encounterClient).not.toMatch(/import\s+.*from\s+['"]@\/data\/tasks['"]/)
    expect(encounterClient).toContain('useAudioActions')
    expect(encounterClient).not.toContain('useAudio(')
  })

  test('only components that read reactive audio state subscribe via useAudio()', () => {
    const srcRoot = resolve(process.cwd(), 'src')
    const allowedUseAudioFiles = new Set([
      'src/context/AudioContext.tsx',
      'src/components/game/trainer/trainer-settings.tsx',
      'src/app/(frontend)/game/research/encounter/cry-recognition.tsx',
    ])

    const unexpected: string[] = []
    for (const filePath of walkSourceFiles(srcRoot)) {
      const content = readFileSync(filePath, 'utf8')
      if (/\buseAudio\s*\(/.test(content)) {
        const rel = relative(process.cwd(), filePath).replaceAll('\\', '/')
        if (!allowedUseAudioFiles.has(rel)) {
          unexpected.push(rel)
        }
      }
    }

    expect(unexpected).toEqual([])
  })
})
