import type { AbilityDexEntry } from './abilitydex'

export function getAbilityDexDisplayEntries({
  entries,
  registeredAbilityIds,
  query,
}: {
  entries: readonly AbilityDexEntry[]
  registeredAbilityIds: ReadonlySet<string>
  query: string
}): AbilityDexEntry[] {
  const normalizedQuery = query.trim().toLocaleLowerCase()
  return entries
    .filter(
      (entry) =>
        registeredAbilityIds.has(entry.abilityId) &&
        (!normalizedQuery ||
          entry.ability.name.toLocaleLowerCase().includes(normalizedQuery)),
    )
    .sort(
      (left, right) =>
        left.ability.name.localeCompare(right.ability.name) ||
        left.abilityId.localeCompare(right.abilityId),
    )
}
