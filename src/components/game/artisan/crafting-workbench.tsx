'use client'

import Image from 'next/image'
import type { CSSProperties, ReactNode } from 'react'
import { ItemSprite } from '@/components/ui/item-sprite'
import type { ArtisanRecipe } from '@/data/artisan/types'
import './crafting-workbench.css'

const pigments: Record<string, string> = {
  red: '#c94c40',
  blue: '#408fce',
  green: '#64a45e',
  yellow: '#d9ac36',
  purple: '#a577c0',
  white: '#dbcdb3',
  black: '#535663',
}
export function getCraftPigment(
  recipe: Pick<ArtisanRecipe, 'costs'>,
  outputItemId: string,
  fallback = '#cabc99',
) {
  const color = [...recipe.costs.map((cost) => cost.id), outputItemId]
    .map((id) => /^(?:nut|paint|dried)-([a-z]+)$/.exec(id)?.[1])
    .find((name) => name && name in pigments)
  return color ? pigments[color] : fallback
}

function Tool({
  name,
  className,
  style,
}: {
  name: string
  className: string
  style?: CSSProperties
}) {
  return (
    <Image
      src={`/games/artisan/${name}.webp`}
      width={500}
      height={500}
      alt=""
      aria-hidden="true"
      className={`artisan-tool ${className}`}
      style={style}
      unoptimized
      draggable={false}
      priority
    />
  )
}

function Stage({
  children,
  className = '',
}: {
  children: ReactNode
  className?: string
}) {
  return (
    <div aria-hidden="true" className={`artisan-stage ${className}`}>
      <div className="artisan-tool-shadow" />
      {children}
    </div>
  )
}

export function CraftCounter({ children }: { children: ReactNode }) {
  return (
    <span className="artisan-counter" role="status">
      {children}
    </span>
  )
}

export function PressArt({
  outputItemId,
  progress,
}: {
  outputItemId: string
  progress: number
}) {
  return (
    <Stage>
      <Tool name="press" className="artisan-press" />
      <Tool
        name="piston"
        className="artisan-piston"
        style={{ transform: `translateY(${progress * 67}%)` }}
      />
      <ItemSprite
        itemId={outputItemId}
        alt=""
        width={60}
        height={60}
        className="artisan-tool artisan-press-item"
      />
      <Tool
        name="lever"
        className="artisan-lever"
        style={{ transform: `rotate(${progress * 45}deg)` }}
      />
    </Stage>
  )
}

export function CrushArt({
  recipe,
  outputItemId,
  taps,
  target,
}: {
  recipe: ArtisanRecipe
  outputItemId: string
  taps: number
  target: number
}) {
  const ingredients = recipe.costs.filter((cost) => cost.type !== 'currency')
  const item = ingredients[0]?.id ?? outputItemId
  const pigment = getCraftPigment(recipe, outputItemId)
  const progress = Math.min(1, taps / Math.max(1, target))
  return (
    <Stage>
      <Tool name="mortar" className="artisan-mortar" />
      <div
        className="artisan-pigment"
        style={
          {
            '--pigment': pigment,
            opacity: progress,
            transform: `scale(${0.5 + progress * 0.5})`,
          } as CSSProperties
        }
      />
      <ItemSprite
        itemId={item}
        alt=""
        width={64}
        height={64}
        className="artisan-tool artisan-crush-item"
        style={{
          opacity: 1 - progress * 0.8,
          transform: `scale(${1 - progress * 0.45})`,
        }}
      />
      {ingredients[1] && (
        <ItemSprite
          itemId={ingredients[1].id}
          alt=""
          width={48}
          height={48}
          className="artisan-tool artisan-crush-extra"
          style={{ opacity: 1 - progress * 0.8 }}
        />
      )}
      <Tool
        name="pestle"
        className={`artisan-pestle ${taps ? (taps % 2 === 0 ? 'artisan-pestle-tap-a' : 'artisan-pestle-tap-b') : ''}`}
      />
    </Stage>
  )
}

export function MixingArt({
  recipe,
  outputItemId,
  angle,
  rotations,
}: {
  recipe: ArtisanRecipe
  outputItemId: string
  angle: number
  rotations: number
}) {
  const pigment = getCraftPigment(recipe, outputItemId)
  return (
    <Stage className="artisan-mixing-stage">
      <Tool name="bowl" className="artisan-bowl" />
      <div
        className="artisan-liquid"
        style={{ '--pigment': pigment } as CSSProperties}
      >
        <span style={{ transform: `rotate(${angle}rad)` }} />
      </div>
      <Tool
        name="spoon"
        className="artisan-spoon"
        style={{
          transform: `translate(${Math.cos(angle) * 10}%,${Math.sin(angle) * 6}%) rotate(${Math.sin(angle) * 18 - 17}deg)`,
        }}
      />
      {rotations < 1 &&
        recipe.costs.find((cost) => cost.type !== 'currency') && (
          <ItemSprite
            itemId={recipe.costs.find((cost) => cost.type !== 'currency')!.id}
            alt=""
            width={48}
            height={48}
            className="artisan-tool artisan-mix-item"
            style={{ opacity: 1 - rotations }}
          />
        )}
    </Stage>
  )
}

export interface BalanceStage {
  target: number
  marker: number
  active: boolean
  locked: boolean
  quality: string
}
export function BalanceArt({
  stages,
  perfectWindow,
  recipe,
  outputItemId,
}: {
  stages: BalanceStage[]
  perfectWindow: number
  recipe: ArtisanRecipe
  outputItemId: string
}) {
  const pigment = getCraftPigment(recipe, outputItemId, '#73b5a2')
  return (
    <div className="artisan-stage artisan-balance-stage">
      <div className="artisan-tool-shadow" />
      <Tool name="rack" className="artisan-rack" />
      {stages.map((stage, index) => (
        <div
          key={index}
          className="artisan-tube"
          style={{ left: `${24 + index * 18}%` }}
        >
          <Tool name="tube" className="artisan-tube-glass" />
          <div className="artisan-tube-interior">
            <div
              className="artisan-tube-fluid"
              style={
                {
                  '--pigment': pigment,
                  height: `${stage.marker * 100}%`,
                } as CSSProperties
              }
            />
            <div
              className="artisan-tube-target"
              style={{
                bottom: `${Math.max(0, stage.target - perfectWindow) * 100}%`,
                height: `${Math.min(1, perfectWindow * 2) * 100}%`,
              }}
            />
            {(stage.active || stage.locked) && (
              <div
                className={`artisan-tube-marker ${stage.active ? 'artisan-tube-active' : ''}`}
                style={{ bottom: `${stage.marker * 100}%` }}
              />
            )}
          </div>
          <div className="artisan-tube-status">{stage.quality}</div>
        </div>
      ))}
    </div>
  )
}

export function ScatterArt({
  outputItemId,
  count,
  target,
}: {
  outputItemId: string
  count: number
  target: number
}) {
  const progress = Math.min(1, count / Math.max(1, target))
  return (
    <div className="artisan-assembly" aria-hidden="true">
      <ItemSprite
        itemId={outputItemId}
        alt=""
        width={96}
        height={96}
        className="artisan-assembly-ghost"
      />
      <ItemSprite
        itemId={outputItemId}
        alt=""
        width={96}
        height={96}
        className="artisan-assembly-progress"
        style={{ clipPath: `inset(${(1 - progress) * 100}% 0 0 0)` }}
      />
    </div>
  )
}
