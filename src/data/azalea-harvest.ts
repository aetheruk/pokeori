export const AZALEA_GIVING_TOWN_TASK_ID = 'azalea-the-giving-town'
export const AZALEA_HARVEST_LOTTERY_ID = 'azalea-harvest-lottery'
export const AZALEA_HARVEST_CARD_ID = 'azalea-harvest-scratch'
export const AZALEA_HARVEST_TICKET_PRICE = 500
export const AZALEA_HARVEST_DAILY_STOCK = 3

// Only the seven ordinary Apricorns are part of the town's harvest;
// the legendary Gold and Silver Apricorns retain their separate story sources.
export const AZALEA_HARVEST_APRICORNS = ['red', 'blue', 'green', 'white', 'black', 'purple', 'yellow'] as const
export const AZALEA_HARVEST_HERBS = [
  'adamant', 'bold', 'brave', 'calm', 'careful', 'gentle', 'hasty', 'impish', 'jolly', 'lax', 'lonely',
  'mild', 'modest', 'naive', 'naughty', 'quiet', 'rash', 'relaxed', 'sassy', 'serious', 'timid',
] as const
export const AZALEA_HARVEST_HEALING_BERRIES = [
  'oran', 'sitrus', 'wiki', 'figy', 'mago', 'aguav', 'iapapa', 'enigma',
  'cheri', 'chesto', 'pecha', 'rawst', 'aspear', 'leppa', 'persim', 'lum',
] as const
export const AZALEA_HARVEST_EV_BERRIES = ['pomeg', 'kelpsy', 'qualot', 'hondew', 'grepa', 'tamato'] as const
export const AZALEA_HARVEST_MEDICINES = [
  'energy-powder', 'energy-root', 'heal-powder', 'revival-herb', 'remedy', 'fine-remedy', 'superb-remedy',
] as const

export const AZALEA_HARVEST_PRIZE_IDS = [
  ...AZALEA_HARVEST_APRICORNS.map(color => `nut-${color}`),
  ...AZALEA_HARVEST_HERBS.map(nature => `${nature}-herb`),
  ...AZALEA_HARVEST_HEALING_BERRIES.map(berry => `${berry}-berry`),
  ...AZALEA_HARVEST_EV_BERRIES.map(berry => `${berry}-berry`),
  ...AZALEA_HARVEST_MEDICINES,
]
