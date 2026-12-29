import type { CollectionConfig, Field } from 'payload'
import { skills } from '../data/skills/index'
import superAdminCheck, { adminOrSelf } from '@/utilities/access'
import { GAME_AUTH_TOKEN_EXPIRATION_SECONDS } from '@/utilities/auth/session-policy'
import { POKE_MILES_ID } from '@/data/stamp-rally'

// Game actions validate ownership/costs and use the trusted Local API. The
// generic REST/GraphQL API must not bypass those checks by writing user state.
function protectGameFields(fields: Field[]): Field[] {
  return fields.map((field) => {
    if (!('name' in field) || field.type === 'join' || field.type === 'ui' || field.name === 'trainerName') {
      return field
    }
    return {
      ...field,
      access: { ...field.access, create: superAdminCheck, update: superAdminCheck },
    }
  })
}

export const Users: CollectionConfig = {
  slug: 'users',
  admin: {
    useAsTitle: 'email',
  },
  auth: {
    cookies: {
      sameSite: 'Lax',
      secure: process.env.NODE_ENV === 'production',
    },
    // Keep installed/PWA players signed in between visits. The active game shell
    // refreshes this token before it expires.
    tokenExpiration: GAME_AUTH_TOKEN_EXPIRATION_SECONDS,
  },
  access: {
    admin: superAdminCheck,
    create: superAdminCheck,
    read: adminOrSelf,
    update: superAdminCheck,
    delete: superAdminCheck,
    unlock: superAdminCheck,
  },
  fields: protectGameFields([
    {
      name: 'isAdmin',
      type: 'checkbox',
      defaultValue: false,
      label: 'Is Admin',
    },
    {
      name: 'trainerName',
      type: 'text',
      required: true,
      unique: true,
      validate: (value: unknown) => {
        if (typeof value !== 'string') return 'Trainer name is required.'
        const trimmed = value.trim()
        if (trimmed.length < 1 || trimmed.length > 50) {
          return 'Trainer name must be between 1 and 50 characters.'
        }
        for (let i = 0; i < trimmed.length; i += 1) {
          const code = trimmed.charCodeAt(i)
          if (code <= 0x1f || code === 0x7f) {
            return 'Trainer name contains invalid characters.'
          }
        }
        return true
      },
    },
    // User Customization - Active selection
    {
      name: 'trainerGender',
      type: 'select',
      defaultValue: 'neither',
      options: [
        { label: 'Male', value: 'male' },
        { label: 'Female', value: 'female' },
        { label: 'Neither', value: 'neither' },
      ],
    },
    {
      name: 'banner',
      type: 'text',
      defaultValue: 'lab',
      admin: {
        description: 'Currently active banner ID',
      },
    },
    {
      name: 'icon',
      type: 'text',
      defaultValue: 'ditto',
      admin: {
        description: 'Currently active profile icon ID',
      },
    },
    {
      name: 'title',
      type: 'text',
      defaultValue: 'new-beginnings',
      admin: {
        description: 'Currently active title ID',
      },
    },
    // User Customization - Unlocked items
    {
      name: 'unlockedBanners',
      type: 'json',
      defaultValue: ['lab'],
      admin: {
        description: 'Array of unlocked banner IDs',
      },
    },
    {
      name: 'unlockedIcons',
      type: 'json',
      defaultValue: ['ditto', 'trainer-red', 'trainer-leaf'],
      admin: {
        description: 'Array of unlocked icon IDs',
      },
    },
    {
      name: 'unlockedTitles',
      type: 'json',
      defaultValue: ['new-beginnings'],
      admin: {
        description: 'Array of unlocked title IDs',
      },
    },
    {
      name: 'skills',
      type: 'group',
      fields: skills.map((skill) => ({
        name: skill.id,
        type: 'group',
        fields: [
          {
            name: 'level',
            type: 'number',
            defaultValue: 1,
          },
          {
            name: 'exp',
            type: 'number',
            defaultValue: 0,
          },
        ],
      })),
    },
    {
      name: 'guilds',
      type: 'json',
      defaultValue: {},
      admin: {
        description: 'Guild membership, cumulative XP, rank, and reward checkpoint data',
      },
    },
    {
      name: 'rankings',
      type: 'group',
      fields: [
        {
          name: 'pvp',
          type: 'group',
          fields: [
            {
              name: 'rating',
              type: 'number',
              defaultValue: 1000,
              admin: {
                description: 'Elo-style PvP rating. New trainers start at 1000.',
              },
            },
            {
              name: 'wins',
              type: 'number',
              defaultValue: 0,
            },
            {
              name: 'losses',
              type: 'number',
              defaultValue: 0,
            },
            {
              name: 'draws',
              type: 'number',
              defaultValue: 0,
            },
            {
              name: 'lastBattleAt',
              type: 'date',
            },
          ],
        },
      ],
    },
    {
      name: 'currency',
      type: 'group',
      fields: [
        {
          name: 'crystals',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'mega-shards',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'pokedollars',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'fun-tokens',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'battle-points',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'berry-powder',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'prof-scrip',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'league-ticket',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'safari-notes',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: POKE_MILES_ID,
          type: 'number',
          defaultValue: 0,
          min: 0,
        },
      ],
    },
    {
      name: 'momBank',
      type: 'group',
      fields: [
        { name: 'balance', type: 'number', defaultValue: 0, min: 0 },
        { name: 'autoDeposit', type: 'checkbox', defaultValue: true },
      ],
    },
    {
      name: 'researchRequests',
      type: 'json',
      admin: { hidden: true },
    },
    {
      name: 'stampRally',
      type: 'json',
      admin: { description: 'Active Johto Stamp Card and the last UTC claim day.' },
    },
    {
      name: 'maxPokemon',
      type: 'number',
      defaultValue: 50,
      admin: {
        description: 'Maximum number of Pokemon this user can hold',
      },
    },
    {
      name: 'maxBoxes',
      type: 'number',
      defaultValue: 5,
      admin: {
        description: 'Maximum number of boxes this user can create',
      },
    },
    {
      name: 'boxes',
      type: 'array',
      fields: [
        {
          name: 'name',
          type: 'text',
          required: true,
        },
      ],
    },
    {
      name: 'kidMode',
      type: 'checkbox',
      defaultValue: false,
      label: 'Kid Mode',
      access: {
        update: superAdminCheck,
      },
      admin: {
        description:
          'Simplifies research, boosts solo battle stats, and disables rivals, PvP, social Trainer pages, Mystery Gift, and Rankings.',
      },
    },
    {
      name: 'powerUsage',
      type: 'group',
      label: 'Power Usage Statistics',
      fields: [
        {
          name: 'teraUses',
          type: 'number',
          defaultValue: 0,
          label: 'Tera Uses',
          admin: {
            description: 'Number of times Tera has been used',
          },
        },
        {
          name: 'megaEvolutionUses',
          type: 'number',
          defaultValue: 0,
          label: 'Mega Evolution Uses',
          admin: {
            description: 'Number of times Mega Evolution has been used',
          },
        },
        {
          name: 'zMoveUses',
          type: 'number',
          defaultValue: 0,
          label: 'Z-Move Uses',
          admin: {
            description: 'Number of times Z-Moves have been used',
          },
        },
        {
          name: 'dynamaxUses',
          type: 'number',
          defaultValue: 0,
          label: 'Dynamax Uses',
          admin: {
            description: 'Number of times Dynamax has been used',
          },
        },
        {
          name: 'shoutUses',
          type: 'number',
          defaultValue: 0,
          label: 'Shout Uses',
          admin: {
            description: 'Number of times Shouts have been used',
          },
        },
        {
          name: 'victoryUses',
          type: 'number',
          defaultValue: 0,
          label: 'Victory Uses',
          admin: {
            description: 'Number of times Victory Power has been used',
          },
        },
        {
          name: 'weatherUses',
          type: 'number',
          defaultValue: 0,
          label: 'Weather Uses',
          admin: {
            description: 'Number of times Weather Control has been used',
          },
        },
        {
          name: 'circadianUses',
          type: 'number',
          defaultValue: 0,
          label: 'Circadian Uses',
          admin: {
            description: 'Number of times Circadian Power has been used',
          },
        },
        {
          name: 'dimensionalShiftUses',
          type: 'number',
          defaultValue: 0,
          label: 'Dimensional Shift Uses',
          admin: { description: 'Number of times Dimensional Shift has been used' },
        },
      ],
    },
    // Email added by default
    // Add more fields as needed
    {
      name: 'stats',
      type: 'json',
      defaultValue: {
        battles: {},
        research: {},
        locations: {},
        totalEvolutions: 0,
      },
      admin: {
        description: 'Battle, Research, and Location statistics',
      },
    },
    {
      name: 'lastDailyRefresh',
      type: 'date',
      admin: {
        description: 'Last time the random daily tasks were generated',
      },
    },
    {
      name: 'activeDailyTasks',
      type: 'json',
      defaultValue: [],
      admin: {
        description: 'Array of dynamically generated daily Task objects for today',
      },
    },
    {
      name: 'tcgDecks',
      type: 'json',
      defaultValue: {},
      admin: {
        description: 'Legacy TCG battle decks, cleared when deck management is opened.',
      },
    },
    {
      name: 'tcgDecksByGeneration',
      type: 'json',
      defaultValue: {},
      admin: {
        description: 'One saved 15-card TCG battle deck per generation series, capped at 60 cost points.',
      },
    },
    {
      name: 'pokemon',
      type: 'join',
      collection: 'pokemon',
      on: 'user',
    },
    {
      name: 'redeemedCodes',
      type: 'json',
      defaultValue: [],
      admin: {
        description: 'List of redeemed mystery gift codes',
      },
    },
    {
      name: 'friends',
      type: 'json',
      defaultValue: [],
      admin: {
        description: 'Array of user IDs who are confirmed friends',
      },
    },
    {
      name: 'friendRequests',
      type: 'json',
      defaultValue: [],
      admin: {
        description: 'Friend request tracking with status',
      },
    },
    {
      name: 'rivalTrainerId',
      type: 'text',
      admin: {
        description: "User ID of the trainer selected as this player's rival",
      },
    },
    {
      name: 'activeVoyages',
      type: 'array',
      fields: [
        { name: 'voyageId', type: 'text' },
        { name: 'startTime', type: 'date' },
        { name: 'endTime', type: 'date' },
        { name: 'pokemonIds', type: 'json' }, // Ensure this matches previous structure logic if it was missing from Group def but present in Types
      ],
    },
    {
      name: 'voyageStats',
      type: 'group',
      fields: [
        {
          name: 'totalCompleted',
          type: 'number',
          defaultValue: 0,
        },
        {
          name: 'completedVoyages',
          type: 'json', // Map of voyageId -> count
          defaultValue: {},
        },
      ],
    },
    { name: 'catchStreakLocationId', type: 'text', admin: { hidden: true } },
    { name: 'catchStreakCount', type: 'number', min: 0, admin: { hidden: true } },
    { name: 'catchStreakEncounterStartedAt', type: 'number', admin: { hidden: true } },
    {
      name: 'lastRoll',
      type: 'number',
      defaultValue: 0,
      admin: {
        description: 'Random roll used for event requirements (0-1,000,000)',
      },
    },
    {
      name: 'weatherSlot',
      type: 'number',
      defaultValue: 0,
      min: 0,
      max: 20,
      admin: {
        description: 'Current weather slot for sub-region weather mapping (1-20)',
      },
    },
    {
      name: 'weatherUpdatedAt',
      type: 'date',
      admin: {
        description: 'When the current weather slot was last rolled',
      },
    },
  ]),
}
