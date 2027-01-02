import { protonChronicleActivityId, protonChronicleBackgrounds, protonChronicleRequirement } from '@/data/proton-chronicle'
import type { ProcedureOrderGameConfig } from '../types'

export const protonChronicleProcedureGames: ProcedureOrderGameConfig[] = [{
  id: protonChronicleActivityId('load-the-deliveries'),
  name: 'Load the Deliveries',
  description: 'Get the urgent Pewter order out first, using the second leg to deliver Cerulean’s supplies.',
  category: 'Secret', subCategory: 'Proton Chronicle',
  icon: { type: 'trainer', id: 'proton' },
  background: protonChronicleBackgrounds.warehouse,
  requirements: protonChronicleRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: {
    cards: [
      { id: 'check-orders', label: 'Check the orders', description: 'Before anything is picked, check exactly what the Marts have ordered.', icon: { type: 'trainer', id: 'proton' } },
      { id: 'pick-medicine', label: 'Pick urgent medicine', description: 'Prioritise the Antidotes requested by Pewter.', icon: { type: 'item', id: 'antidote' } },
      { id: 'pick-other-stock', label: 'Pick remaining stock', description: 'Once the priority medicines are ready, collect the rest of the stock.', icon: { type: 'item', id: 'potion' } },
      { id: 'pack-cerulean', label: 'Load Cerulean stock', description: 'Load this first, so the urgent Pewter order can be taken off first.', icon: { type: 'item', id: 'great-ball' } },
      { id: 'pack-pewter', label: 'Load Pewter stock', description: 'Place the urgent stock nearest the loading doors.', icon: { type: 'item', id: 'antidote' } },
      { id: 'sign-manifest', label: 'Sign the manifest', description: 'Confirm every item is loaded before releasing the van.', icon: { type: 'trainer', id: 'engineer' } },
      { id: 'dispatch', label: 'Dispatch the van', description: 'Send the van on the route once everything is signed off.', icon: { type: 'trainer', id: 'proton' } },
    ],
    timeLimit: 100, maxSubmissions: 3, themeColour: '#287f7a',
    background: protonChronicleBackgrounds.warehouse,
  },
}]
