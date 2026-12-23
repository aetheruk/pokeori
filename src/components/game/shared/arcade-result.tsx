'use client'

import dynamic from 'next/dynamic'
import { GameLoadingState } from './GameLoadingState'

export const RewardResultOverlay = dynamic(
  () => import('./RewardResultOverlay').then((module) => module.RewardResultOverlay),
  { loading: () => <GameLoadingState label="Loading results" fullscreen overlay /> },
)
