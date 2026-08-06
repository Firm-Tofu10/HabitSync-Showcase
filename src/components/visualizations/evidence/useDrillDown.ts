'use client'

import { useCallback, useMemo, useState } from 'react'

/**
 * Future drill-down navigation hook (architecture placeholder).
 *
 * Phase 8D reveals a single evidence panel per visualization. Deeper drill-down
 * (e.g. Performance Timeline → historical sessions → individual attempts) is
 * intentionally NOT implemented yet, but this hook establishes the navigation
 * contract so nested levels can be added later without touching call sites.
 */
export interface DrillDownController {
  /** Ordered path of drill-down node ids, starting at the root. */
  path: readonly string[]
  /** Current depth (0 = root visualization). */
  depth: number
  push: (nodeId: string) => void
  pop: () => void
  reset: () => void
}

export function useDrillDown(rootId: string): DrillDownController {
  const [path, setPath] = useState<string[]>([rootId])

  const push = useCallback((nodeId: string) => {
    setPath((current) => [...current, nodeId])
  }, [])

  const pop = useCallback(() => {
    setPath((current) => (current.length > 1 ? current.slice(0, -1) : current))
  }, [])

  const reset = useCallback(() => {
    setPath([rootId])
  }, [rootId])

  return useMemo(
    () => ({ path, depth: path.length - 1, push, pop, reset }),
    [path, push, pop, reset]
  )
}
