import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Quote } from '../types'

/** Live quotes for a set of symbols. One batched request prices the whole list
 * (the backend makes a single upstream call); any symbol the batch misses is
 * fetched on its own. The map fills in as data arrives; failed symbols map to null. */
export function useQuoteMap(symbols: string[], reloadToken = 0): Record<string, Quote | null> {
  const [map, setMap] = useState<Record<string, Quote | null>>({})
  const key = symbols.join(',')
  useEffect(() => {
    if (!symbols.length) return
    let active = true
    const merge = (part: Record<string, Quote | null>) => active && setMap((m) => ({ ...m, ...part }))

    const single = (list: string[]) =>
      list.forEach((s) =>
        api
          .quote(encodeURIComponent(s))
          .then((q) => merge({ [s]: q }))
          .catch(() => merge({ [s]: null })),
      )

    api
      .quotes(symbols)
      .then((batch) => {
        const found: Record<string, Quote> = {}
        const missed: string[] = []
        for (const s of symbols) {
          const q = batch[s.toUpperCase()]
          if (q) found[s] = q
          else missed.push(s)
        }
        merge(found)
        single(missed)
      })
      .catch(() => single(symbols))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reloadToken])
  return map
}
