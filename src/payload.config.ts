// storage-adapter-import-placeholder
import { mongooseAdapter } from '@payloadcms/db-mongodb'
import { resendAdapter } from '@payloadcms/email-resend'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import path from 'node:path'
import { buildConfig } from 'payload'
import { fileURLToPath } from 'node:url'
import sharp from 'sharp'
import { mongoPoolSize } from './utilities/mongo-pool-config'

import { Users } from './collections/Users'
import { PushSubscriptions } from './collections/PushSubscriptions'
import { GameEvents, EventParticipation, EventAudit, EventDeliveries } from './collections/GameEvents'
import {
  UserActivityStats,
  UserAbilityDexEntries,
  UserInventoryItems,
  UserPokedexEntries,
  UserEggs,
  UserShopPurchases,
  UserSketchedMoves,
  UserTaskProgress,
  UserTcgCards,
} from './collections/UserState'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

import { Pokemon } from './collections/Pokemon'
import { ExpeditionRuns } from './collections/ExpeditionRuns'
import { EconomyActionReceipts } from './collections/EconomyActionReceipts'

const requiredEnv = (name: string) => {
  const value = process.env[name]
  if (process.env.NODE_ENV === 'production' && !value) {
    throw new Error(`Missing required environment variable: ${name}`)
  }
  return value || ''
}

const databaseUrl = requiredEnv('DATABASE_URI')
const csrfOrigins = Array.from(
  new Set(
    [process.env.NEXT_PUBLIC_SITE_URL, process.env.SITE_URL]
      .filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
      .map((value) => {
        try {
          return new URL(value.trim()).origin
        } catch {
          return ''
        }
      })
      .filter(Boolean),
  ),
)

export default buildConfig({
  ...(csrfOrigins.length > 0 ? { csrf: csrfOrigins } : {}),
  admin: {
    user: Users.slug,
    avatar: 'default',
    importMap: {
      baseDir: path.resolve(dirname),
    },
  },
  collections: [
    Users,
    PushSubscriptions,
    GameEvents,
    EventParticipation,
    EventAudit,
    EventDeliveries,
    Pokemon,
    ExpeditionRuns,
    UserInventoryItems,
    UserPokedexEntries,
    UserAbilityDexEntries,
    UserSketchedMoves,
    UserTaskProgress,
    UserActivityStats,
    UserTcgCards,
    UserShopPurchases,
    UserEggs,
    EconomyActionReceipts,
  ],
  editor: lexicalEditor(),
  email: resendAdapter({
    defaultFromAddress: 'noreply@pokemon.theaether.co.uk',
    defaultFromName: 'Pokeori',
    apiKey: requiredEnv('RESEND_API_KEY'),
  }),
  secret: requiredEnv('PAYLOAD_SECRET'),
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
    autoGenerate: false,
  },
  db: mongooseAdapter({
    url: databaseUrl,
    ensureIndexes: process.env.NODE_ENV !== 'production',
    connectOptions: {
      maxPoolSize: mongoPoolSize(process.env.MONGODB_MAX_POOL_SIZE),
      waitQueueTimeoutMS: 2_000,
      // Driver must enable command timing when pooled sockets are created.
      // Only the administrator simulator subscribes, and retains numeric summaries.
      monitorCommands: true,
      minPoolSize: 2,
      maxIdleTimeMS: 60_000,
      connectTimeoutMS: 5_000,
      serverSelectionTimeoutMS: 5_000,
      socketTimeoutMS: 30_000,
      autoIndex: process.env.NODE_ENV !== 'production',
    },
  }),
  sharp,
  plugins: [
    // storage-adapter-placeholder
  ],
})
