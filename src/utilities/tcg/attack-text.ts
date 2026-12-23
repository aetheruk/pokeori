export function normalizeTcgAttackText(text: string): string {
  return text
    .replace(/<[^>]*>/g, '')
    .replace(/Pokémon/g, 'Pokemon')
    .replace(/pokémon/g, 'pokemon')
    .replace(/[’‘]/g, "'")
    .replace(/×/g, 'x')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
}
