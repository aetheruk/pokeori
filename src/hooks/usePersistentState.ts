import { useCallback, useEffect, useState } from 'react'

// Remember already-hydrated values within the current browser session so
// revisiting a client route initializes directly to the saved preference
// without flashing the default value, while cold SSR hydration still matches
// server markup on first render.
const hydratedValues = new Map<string, unknown>()

/**
 * A hook to persist state to localStorage with support for hydration.
 *
 * @param key The localStorage key
 * @param defaultValue The default value if nothing is in storage
 * @returns [state, setState, isLoaded]
 */
export function usePersistentState<T>(
  key: string,
  defaultValue: T,
): [T, (value: T) => void, boolean] {
  const [state, setState] = useState<T>(() =>
    hydratedValues.has(key) ? (hydratedValues.get(key) as T) : defaultValue,
  )
  const [isLoaded, setIsLoaded] = useState<boolean>(() =>
    hydratedValues.has(key),
  )

  // One-time effect to load from localStorage on mount (or key change)
  useEffect(() => {
    let valueToUse = defaultValue
    try {
      const saved = localStorage.getItem(key)
      if (saved !== null) {
        try {
          valueToUse = JSON.parse(saved)
        } catch {
          valueToUse = saved as unknown as T
        }
      }
    } catch (e) {
      if (process.env.NODE_ENV === 'development') console.warn('Error reading from localStorage', e)
    }

    hydratedValues.set(key, valueToUse)
    setState(valueToUse)
    setIsLoaded(true)
  }, [key, defaultValue])

  // Wrapper to update memory cache, state, and localStorage
  const setPersistentState = useCallback(
    (newValue: T) => {
      hydratedValues.set(key, newValue)
      try {
        const valueToStore =
          typeof newValue === 'string' ? newValue : JSON.stringify(newValue)
        localStorage.setItem(key, valueToStore)
      } catch (e) {
        if (process.env.NODE_ENV === 'development') console.warn('Error writing to localStorage', e)
      }
      setState(newValue)
    },
    [key],
  )

  return [state, setPersistentState, isLoaded]
}
