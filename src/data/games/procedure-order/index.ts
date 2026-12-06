export type {
  ProcedureOrderCard,
  ProcedureOrderGameConfig,
  ProcedureOrderSettings,
} from './types'

import { gymLeaderChronicleProcedureOrderEntries } from './entries/gym-leader-chronicles'
import { newBarkProcedureOrderEntries } from './entries/new-bark-town'

export const procedureOrderGames = [
  ...gymLeaderChronicleProcedureOrderEntries,
  ...newBarkProcedureOrderEntries,
]
