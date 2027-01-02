export type {
  ProcedureOrderCard,
  ProcedureOrderGameConfig,
  ProcedureOrderSettings,
} from './types'

import { protonMewtwoProcedureGames } from './entries/proton-mewtwo-chronicle'
import { protonChronicleProcedureGames } from './entries/proton-chronicle'
import { gymLeaderChronicleProcedureOrderEntries } from './entries/gym-leader-chronicles'
import { newBarkProcedureOrderEntries } from './entries/new-bark-town'

export const procedureOrderGames = [
  ...gymLeaderChronicleProcedureOrderEntries,
  ...protonChronicleProcedureGames,
  ...protonMewtwoProcedureGames,
  ...newBarkProcedureOrderEntries,
]
