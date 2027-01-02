import { protonChronicleBackgrounds } from '@/data/proton-chronicle'
import { protonMewtwoActivityId, protonMewtwoRequirement } from '@/data/proton-mewtwo-chronicle'
import type { ProcedureOrderGameConfig } from '../types'

export const protonMewtwoProcedureGames: ProcedureOrderGameConfig[] = [{
  id: protonMewtwoActivityId('assemble-the-record'),
  name: 'Assemble the Record',
  description: 'Arrange the confidential study register so the researchers can reconcile the evidence before their meeting.',
  category: 'Secret', subCategory: 'Proton Chronicle II',
  icon: { type: 'trainer', id: 'petrel' },
  background: protonChronicleBackgrounds.cinnabarLab,
  requirements: protonMewtwoRequirement, criteria: [], rewards: [], expeditionOnly: true,
  settings: {
    cards: [
      { id: 'source-note', label: 'File the field report', description: 'The report tells the researchers where the sample came from.', icon: { type: 'trainer', id: 'ruin-maniac' } },
      { id: 'sample-register', label: 'Match the sample number', description: 'Link the sample to the field report before reading its results.', icon: { type: 'trainer', id: 'researcher-f' } },
      { id: 'original-readings', label: 'File the original findings', description: 'Place the first team’s results next to the registered sample.', icon: { type: 'trainer', id: 'researcher-m' } },
      { id: 'independent-findings', label: 'File the independent findings', description: 'Follow the original readings with the independent review.', icon: { type: 'trainer', id: 'researcher-f' } },
      { id: 'compare-findings', label: 'Compare both reports', description: 'Check the two sets of findings agree before writing a summary.', icon: { type: 'trainer', id: 'gym-kanto-blaine' } },
      { id: 'write-summary', label: 'Prepare the study summary', description: 'Write the conclusions after the reports have been compared.', icon: { type: 'trainer', id: 'petrel' } },
      { id: 'present-record', label: 'Present the complete record', description: 'Take the finished record to the research meeting.', icon: { type: 'trainer', id: 'gym-kanto-giovanni' } },
    ],
    timeLimit: 100, maxSubmissions: 3, themeColour: '#287f7a',
    background: protonChronicleBackgrounds.cinnabarLab,
  },
}]
