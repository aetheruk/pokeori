'use client'

import { useMenuScroll } from '@/hooks/use-menu-session'
import { Loader2 } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import { redeemMysteryGift } from '@/app/(frontend)/game/trainer/actions'
import { RewardResultOverlay } from '@/components/game/shared/arcade-result'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { ItemSprite } from '@/components/ui/item-sprite'
import { useGameActions } from '@/context/UserContext'

export function MysteryGift() {
  const menuScroll = useMenuScroll('trainer/mystery-gift')
  const { refreshUser } = useGameActions()
  const [code, setCode] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [result, setResult] = useState<any | null>(null)
  const [error, setError] = useState('')

  const handleRedeem = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!code.trim()) return

    setIsLoading(true)
    setError('')
    try {
      const response = await redeemMysteryGift(code, crypto.randomUUID())
      if (response.success) {
        setResult({
          success: true,
          message: 'Gift Redeemed Successfully!',
          summary: response.summary,
        })
        setCode('')
        void refreshUser(true)
      } else {
        const message = response.error || 'Gift code could not be redeemed'
        setError(message)
        toast.error(message)
      }
    } catch {
      const message =
        'Gift code could not be redeemed. Check your connection and try again.'
      setError(message)
      toast.error(message)
    } finally {
      setIsLoading(false)
    }
  }

  return (
    <div className="game-paper-first game-paper-background flex h-full flex-col overflow-hidden bg-game-canvas text-game-ink">
      <div ref={menuScroll} className="min-h-0 flex-1 overflow-y-auto px-4 py-5 md:px-6">
        <div className="mx-auto flex min-h-full max-w-xl items-center justify-center py-6">
          <div className="w-full overflow-hidden rounded-xl border border-game-border bg-game-surface">
            <div className="border-b border-game-border bg-game-surface-raised px-5 py-4">
              <div className="flex items-center gap-3">
                <div className="game-icon-orb h-12 w-12 border-game-ochre/35">
                  <ItemSprite
                    itemId="relic-gold"
                    alt=""
                    width={32}
                    height={32}
                    className="size-8 object-contain pixelated"
                  />
                </div>
                <div>
                  <p className="text-xs font-black uppercase text-game-clay">
                    League delivery
                  </p>
                  <h2 className="font-display text-xl font-black text-game-ink">
                    Mystery Gift Terminal
                  </h2>
                </div>
              </div>
            </div>
            <div className="p-5 md:p-6">
              <form onSubmit={handleRedeem} className="w-full space-y-4">
                <div>
                  <label
                    htmlFor="mystery-gift-code"
                    className="mb-2 block text-xs font-medium text-game-muted"
                  >
                    Gift code
                  </label>
                  <Input
                    id="mystery-gift-code"
                    type="text"
                    placeholder="XXXX-XXXX-XXXX"
                    value={code}
                    onChange={(e) => setCode(e.target.value.toUpperCase())}
                    className="h-14 border-game-border bg-game-surface-raised text-center font-mono text-lg font-bold uppercase tracking-normal placeholder:text-game-muted"
                    aria-describedby="mystery-gift-help mystery-gift-error"
                  />
                  <p
                    id="mystery-gift-help"
                    className="mt-2 text-xs text-game-muted"
                  >
                    Enter the letters, numbers, and dashes exactly as shown.
                    Letter case does not matter.
                  </p>
                </div>

                {error && (
                  <p
                    id="mystery-gift-error"
                    className="rounded-md border border-game-danger/25 bg-game-danger/5 px-3 py-2 text-sm text-game-danger"
                    role="alert"
                  >
                    {error}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={isLoading || !code.trim()}
                  aria-busy={isLoading}
                  className="w-full bg-game-charcoal text-game-cream hover:bg-game-charcoal-strong"
                >
                  {isLoading ? (
                    <Loader2 className="w-6 h-6 animate-spin" />
                  ) : (
                    <span className="flex items-center gap-2">Redeem gift</span>
                  )}
                </Button>
              </form>
            </div>
          </div>
        </div>
      </div>

      {/* Result Overlay */}
      {result && (
        <RewardResultOverlay
          result={{
            success: result.success,
            message: result.message,
            rewards: result.summary,
          }}
          onClose={() => setResult(null)}
        />
      )}
    </div>
  )
}
