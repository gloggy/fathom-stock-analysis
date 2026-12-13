import { useEffect, useState } from 'react'
import { api } from '../api/client'
import type { Quote } from '../types'

/** Fetch live quotes for a set of symbols in parallel. Index/commodity symbols
 * with special chars (e.g. ^GSPC, CL=F) are URL-encoded. Returns a map that
 * fills in as data arrives; failed symbols map to null. */
export function useQuoteMap(symbols: string[], reloadToken = 0): Record<string, Quote | null> {
  const [map, setMap] = useState<Record<string, Quote | null>>({})
  const key = symbols.join(',')
  useEffect(() => {
    let active = true
    Promise.all(
      symbols.map((s) =>
        api
          .quote(encodeURIComponent(s))
          .then((q) => [s, q] as const)
          .catch(() => [s, null] as const),
      ),
    ).then((pairs) => active && setMap(Object.fromEntries(pairs)))
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, reloadToken])
  return map
}
