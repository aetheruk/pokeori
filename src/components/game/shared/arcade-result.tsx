'use client'

import dynamic from 'next/dynamic'

export const RewardResultOverlay = dynamic(
  () => import('./RewardResultOverlay').then((module) => module.RewardResultOverlay),
  { loading: () => <div role="status" className="fixed inset-x-0 bottom-8 z-50 text-center text-white">Loading results…</div> },
)
