'use client'

import { ShopDetailContent } from '@/components/game/shops/shop-detail-content'
import { shops } from '@/data/shops'
import { ShopConfig } from '@/data/shops/types'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { GameInfoModal } from '@/components/game/shared/GameInfoModal'
import { GuildProgressContent } from '@/components/game/guilds/guild-progress'
import { useUser } from '@/context/UserContext'
import type { GuildsData } from '@/types/user-data'

interface ShopModalProps {
  shop: ShopConfig | null
  open: boolean
  onOpenChange: (open: boolean) => void
}

export function ShopModal({ shop: selected, open, onOpenChange }: ShopModalProps) {
  const shop = selected && 'deferredActivity' in selected
    ? shops.find((entry) => entry.id === selected.id)
    : selected
  const { user } = useUser()
  if (!shop) return null

  return (
    <GameInfoModal
      open={open}
      onOpenChange={onOpenChange}
      title={shop.name}
      category={
        shop.guildCharterId ? 'Guild charter' : shop.subCategory || 'SHOP'
      }
      background={shop.background}
      icon={
        <TaskIconDisplay
          icon={shop.icon}
          className="w-10 h-10"
          normalizeVisibleBounds
          outlineVisiblePixels
        />
      }
      presentation="drawer"
    >
      {shop.guildCharterId ? (
        <GuildProgressContent
          guildId={shop.guildCharterId}
          guilds={((user as any)?.guilds || {}) as GuildsData}
        />
      ) : (
        <ShopDetailContent shop={shop} />
      )}
    </GameInfoModal>
  )
}
