'use client'

import { useCallback, useEffect, useRef, useState } from 'react'

/**
 * Performed-date field state for logging forms.
 * Syncs from {@link defaultPerformedDate} until the user edits the field manually.
 */
export function usePerformedDateState(defaultPerformedDate: string): [
  string,
  (date: string) => void,
] {
  const [performedDate, setPerformedDate] = useState(defaultPerformedDate)
  const userEditedRef = useRef(false)

  useEffect(() => {
    if (!userEditedRef.current) {
      setPerformedDate(defaultPerformedDate)
    }
  }, [defaultPerformedDate])

  const setPerformedDateFromUser = useCallback((date: string) => {
    userEditedRef.current = true
    setPerformedDate(date)
  }, [])

  return [performedDate, setPerformedDateFromUser]
}
