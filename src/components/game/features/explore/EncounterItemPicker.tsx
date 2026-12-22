import { ArrowLeftRight, Check, Search } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { ItemSprite } from '@/components/ui/item-sprite'
import { cn } from '@/lib/utils'

const categories = ['Lures', 'Repels', 'Herbs'] as const
type Category = (typeof categories)[number]

export interface EncounterItemChoice {
  id: string
  name: string
  description: string
  quantity: number
  category: Category
}

export function EncounterItemPicker({
  choices,
  selectedItemId,
  onSelect,
}: {
  choices: EncounterItemChoice[]
  selectedItemId: string | null
  onSelect: (itemId: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  const [category, setCategory] = useState<Category | 'All'>('All')
  const [query, setQuery] = useState('')
  const titleRef = useRef<HTMLHeadingElement>(null)
  const selectedItem = choices.find((choice) => choice.id === selectedItemId)
  const filters = [
    'All',
    ...categories.filter((group) => choices.some((choice) => choice.category === group)),
  ] as const
  const search = query.trim().toLowerCase()
  const visibleChoices = choices
    .filter(
      (choice) =>
        (category === 'All' || choice.category === category) &&
        choice.name.toLowerCase().includes(search),
    )
    .sort((a, b) => a.name.localeCompare(b.name))

  const changeOpen = (nextOpen: boolean) => {
    if (nextOpen) {
      setCategory('All')
      setQuery('')
    }
    setOpen(nextOpen)
  }
  const select = (itemId: string | null) => {
    onSelect(itemId)
    setOpen(false)
  }

  return (
    <Dialog open={open} onOpenChange={changeOpen}>
      <DialogTrigger asChild>
        <button
          type="button"
          aria-label={
            selectedItem
              ? `Change encounter item: ${selectedItem.name} x${selectedItem.quantity}`
              : 'Choose encounter item'
          }
          className="game-focus-ring flex min-h-14 w-full items-center gap-3 rounded-xl border border-game-border bg-game-surface-raised py-2 pl-3 pr-2 text-left text-sm font-semibold text-game-ink hover:border-game-border-strong"
        >
          {selectedItem && (
            <ItemSprite
              key={selectedItem.id}
              itemId={selectedItem.id}
              alt=""
              className="size-8 shrink-0 object-contain"
            />
          )}
          <span className="flex min-w-0 flex-1 items-baseline gap-1.5">
            <span className="truncate">{selectedItem?.name ?? 'No Item Selected'}</span>
            {selectedItem && (
              <span className="shrink-0 font-medium tabular-nums text-game-muted">
                x{selectedItem.quantity}
              </span>
            )}
          </span>
          <span
            aria-hidden="true"
            className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-game-surface text-game-ink"
          >
            <ArrowLeftRight className="size-4" />
          </span>
        </button>
      </DialogTrigger>

      <DialogContent
        aria-describedby={undefined}
        onOpenAutoFocus={(event) => {
          event.preventDefault()
          titleRef.current?.focus()
        }}
        className="bottom-0 top-auto z-[70] flex max-h-[min(72dvh,36rem)] max-w-lg translate-y-0 flex-col gap-0 overflow-hidden rounded-b-none rounded-t-2xl bg-game-surface p-0 sm:p-0"
      >
        <div className="space-y-3 px-4 pb-3 pt-4">
          <DialogTitle ref={titleRef} tabIndex={-1} className="pr-10 outline-none">
            Encounter Item
          </DialogTitle>
          <fieldset className="flex flex-wrap gap-2">
            <legend className="sr-only">Item category</legend>
            {filters.map((filter) => (
              <Button
                key={filter}
                type="button"
                size="sm"
                variant={category === filter ? 'default' : 'outline'}
                aria-pressed={category === filter}
                onClick={() => setCategory(filter)}
                className="rounded-full"
              >
                {filter}
              </Button>
            ))}
          </fieldset>
          <div className="relative">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3 top-3.5 size-4 text-game-muted"
            />
            <Input
              type="search"
              aria-label="Search encounter items"
              placeholder="Search items"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              className="pl-9"
            />
          </div>
        </div>
        <div className="min-h-0 flex-1 space-y-2 overflow-y-auto overscroll-contain px-4 pb-3">
          {visibleChoices.map((choice) => {
            const selected = choice.id === selectedItemId
            return (
              <button
                key={choice.id}
                type="button"
                aria-pressed={selected}
                data-haptic-disabled="true"
                onClick={() => select(choice.id)}
                className={cn(
                  'game-focus-ring flex min-h-14 w-full items-center gap-3 rounded-lg border px-3 py-2 text-left',
                  selected
                    ? 'border-game-moss bg-game-moss/10'
                    : 'border-game-border bg-game-surface-raised hover:border-game-border-strong',
                )}
              >
                <ItemSprite itemId={choice.id} alt="" className="size-8 shrink-0 object-contain" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold text-game-ink">
                    {choice.name}{' '}
                    <span className="whitespace-nowrap font-medium tabular-nums text-game-muted">
                      x{choice.quantity}
                    </span>
                  </span>
                  <span className="block text-xs text-game-muted">{choice.description}</span>
                </span>
                {selected && (
                  <Check aria-hidden="true" className="size-4 shrink-0 text-game-moss-strong" />
                )}
              </button>
            )
          })}
          {visibleChoices.length === 0 && (
            <p role="status" className="px-1 py-4 text-sm text-game-muted">
              No matching items.
            </p>
          )}
        </div>
        <div className="border-t border-game-border px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <Button type="button" variant="outline" className="w-full" onClick={() => select(null)}>
            Use No Item
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
