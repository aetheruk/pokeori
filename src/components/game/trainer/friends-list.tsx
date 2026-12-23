'use client'

import { useMenuScroll } from '@/hooks/use-menu-session'
import { Loader2, UserCheck, Users, UserX } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'
import useSWR from 'swr'
import {
  acceptFriendRequest,
  rejectFriendRequest,
} from '@/app/(frontend)/game/trainer/friend-actions'
import { TaskIconDisplay } from '@/components/game/shared/TaskIconDisplay'
import { Button } from '@/components/ui/button'
import { SectionDivider } from '@/components/ui/section-divider'
import { useUser } from '@/context/UserContext'
import { getIcon } from '@/data/user'
import { isAuthenticationError } from '@/utilities/auth/session-policy'
import { fetchFriendsOverview, friendsOverviewKey } from './friends-cache'
import { TrainerModal } from './trainer-modal'
import { TrainerRow } from './trainer-row'
import type { PublicTrainerSummary } from './types'

export function FriendsList() {
  const menuScroll = useMenuScroll('trainer/friends-list')
  const { user } = useUser()
  const key = user?.id && !user.kidMode ? friendsOverviewKey(user.id) : null
  const { data, error, isLoading, mutate } = useSWR(key, fetchFriendsOverview, {
    dedupingInterval: 5_000,
    revalidateOnMount: true,
    shouldRetryOnError: (err) => !isAuthenticationError(err),
  })
  const snapshot = isAuthenticationError(error) ? undefined : data
  const friends = snapshot?.friends ?? []
  const pendingRequests = snapshot?.pendingRequests ?? []
  const loadError = error ? 'Friends could not be refreshed. Check your connection and try again.' : null
  const [pendingActionId, setPendingActionId] = useState<string | null>(null)
  const [selectedTrainer, setSelectedTrainer] =
    useState<PublicTrainerSummary | null>(null)
  const loadData = () => { void mutate().catch(() => {}) }
  const finishRequest = (requestId: string) => {
    void mutate((current) => current ? {
      ...current,
      pendingRequests: current.pendingRequests.filter(({ id }) => id !== requestId),
    } : current, { revalidate: true }).catch(() => {})
  }

  const handleAccept = async (requestId: string) => {
    setPendingActionId(requestId)
    try {
      const result = await acceptFriendRequest(requestId)
      if (result.success) {
        toast.success('Friend request accepted!')
        finishRequest(requestId)
      } else {
        toast.error(result.error || 'Failed to accept request')
      }
    } catch {
      toast.error('Could not confirm the friend request. Try again.')
    } finally {
      setPendingActionId(null)
    }
  }

  const handleReject = async (requestId: string) => {
    setPendingActionId(requestId)
    try {
      const result = await rejectFriendRequest(requestId)
      if (result.success) {
        toast.success('Friend request rejected')
        finishRequest(requestId)
      } else {
        toast.error(result.error || 'Failed to reject request')
      }
    } catch {
      toast.error('Could not confirm the friend request. Try again.')
    } finally {
      setPendingActionId(null)
    }
  }

  return (
    <div className="game-paper-first game-paper-background flex flex-col h-full overflow-hidden bg-game-canvas text-game-ink">
      <div ref={menuScroll} className="relative z-10 mx-auto min-h-0 w-full max-w-3xl flex-1 space-y-6 overflow-y-auto px-4 py-5 md:px-6">
        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border border-game-moss/30 bg-game-surface-raised p-3">
            <p className="text-xs font-bold uppercase text-game-moss-strong">
              Friends
            </p>
            <p className="mt-1 text-2xl font-black text-game-ink">
              {friends.length}
            </p>
          </div>
          <div className="rounded-md border border-game-ochre/30 bg-game-surface-raised p-3">
            <p className="text-xs font-bold uppercase text-game-ochre">
              Requests
            </p>
            <p className="mt-1 text-2xl font-black text-game-ink">
              {pendingRequests.length}
            </p>
          </div>
        </div>
        {(!snapshot && (isLoading || !key) && !loadError) && (
          <div
            className="flex flex-col items-center justify-center gap-4 py-20"
            role="status"
            aria-live="polite"
          >
            <Loader2 className="h-7 w-7 animate-spin text-game-moss" />
            <p className="text-sm font-medium text-game-muted">
              Loading friends…
            </p>
          </div>
        )}
        {loadError && (
          <div
            className="flex flex-col items-center gap-3 rounded-md border border-game-danger/25 bg-game-danger/5 px-5 py-10 text-center text-sm font-medium text-game-danger"
            role="alert"
            aria-live="assertive"
          >
            <p>{loadError}</p>
            <Button
              type="button"
              variant="outline"
              className="min-h-11 border-game-border bg-game-surface-raised text-game-ink hover:border-game-moss/45 hover:bg-game-surface"
              onClick={loadData}
            >
              Try again
            </Button>
          </div>
        )}
        {snapshot && (
          <>
            {/* Pending Requests */}
            {pendingRequests.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Users className="h-4 w-4 text-game-moss-strong" />
                  <SectionDivider variant="chip">Pending Requests</SectionDivider>
                </div>
                <div className="grid gap-3">
                  {pendingRequests.map((request) => {
                    const iconData = getIcon(request.senderIcon || 'ditto')

                    return (
                      <div
                        key={request.id}
                        className="flex items-center gap-3 rounded-md border border-game-border bg-game-surface p-3 transition-colors hover:bg-game-surface-raised"
                      >
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center">
                          {iconData?.icon && (
                            <TaskIconDisplay
                              icon={iconData.icon}
                              className="h-11 w-11"
                              normalizeVisibleBounds
                              outlineVisiblePixels
                            />
                          )}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="truncate text-base font-semibold text-game-ink">
                            {request.senderName}
                          </div>
                          <div className="mt-0.5 text-xs text-game-muted">
                            Wants to be your friend
                          </div>
                        </div>

                        <div className="flex gap-2">
                          <Button
                            size="icon"
                            onClick={() => handleAccept(request.id)}
                            aria-label={`Accept ${request.senderName}`}
                            disabled={pendingActionId !== null}
                            aria-busy={pendingActionId === request.id}
                          >
                            {pendingActionId === request.id ? (
                              <Loader2 className="h-5 w-5 animate-spin" />
                            ) : (
                              <UserCheck className="w-5 h-5" />
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            onClick={() => handleReject(request.id)}
                            className="hover:bg-game-danger/10 hover:text-game-danger"
                            aria-label={`Reject ${request.senderName}`}
                            disabled={pendingActionId !== null}
                            aria-busy={pendingActionId === request.id}
                          >
                            {pendingActionId === request.id ? (
                              <Loader2 className="h-5 w-5 animate-spin" />
                            ) : (
                              <UserX className="w-5 h-5" />
                            )}
                          </Button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Friends List */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Users className="h-4 w-4 text-game-moss-strong" />
                <SectionDivider variant="chip">All Friends</SectionDivider>
              </div>

              {friends.length === 0 ? (
                <div
                  className="flex flex-col items-center gap-3 rounded-md border border-dashed border-game-border bg-game-surface px-4 py-14 text-center font-medium text-game-muted"
                  role="status"
                  aria-live="polite"
                >
                  <div className="game-icon-orb h-14 w-14">
                    <Users className="h-8 w-8 text-game-moss-strong" />
                  </div>
                  <p className="max-w-[200px]">
                    No friends yet. Open the Trainers section to search for
                    someone to add.
                  </p>
                </div>
              ) : (
                <div className="grid gap-3">
                  {friends.map((friend) => (
                    <TrainerRow
                      key={friend.id}
                      trainer={friend}
                      onSelect={() => setSelectedTrainer(friend)}
                    />
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Trainer Modal */}
      <TrainerModal
        trainer={selectedTrainer}
        open={!!selectedTrainer}
        onOpenChange={(open) => !open && setSelectedTrainer(null)}
      />
    </div>
  )
}
