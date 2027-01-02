import { protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleRequirement } from '@/data/proton-chronicle'
import { chargeCircuitLayout } from './charge-layouts'
import type { MagnemiteCircuitGameConfig } from '../types'

export const protonChronicleCircuitGames: MagnemiteCircuitGameConfig[] = [{
  id: protonChronicleActivityId('power-the-test-bench'),
  name: 'Power the Test Bench',
  description: 'Route the supply through the laboratory equipment, avoiding the Voltorb and Electrode, so the next trial can begin.',
  category: 'Secret', subCategory: 'Proton Chronicle',
  icon: { type: 'pokemon', id: '81' },
  background: protonChronicleBackgrounds.lab,
  requirements: protonChronicleRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: { ...chargeCircuitLayout(true), background: protonChronicleBackgrounds.lab },
}]
