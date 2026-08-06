'use client'

import { useEffect, useRef, useState, type CSSProperties } from 'react'

import {
  formatImperialHeightFieldValues,
  parseImperialHeightFieldValues,
  type UserProfile,
} from '@/lib/user-profile'

const fieldStyle: CSSProperties = {
  padding: '8px 10px',
  borderRadius: 6,
  border: '1px solid var(--border)',
  background: 'var(--surface)',
  fontSize: 14,
}

const labelStyle: CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  gap: 4,
  fontSize: 13,
}

export function ImperialHeightInputs({
  height,
  onHeightChange,
}: {
  height?: number
  onHeightChange: (height: number | undefined) => void
}) {
  const [feetText, setFeetText] = useState('')
  const [inchesText, setInchesText] = useState('')
  const lastPersistedHeight = useRef<number | undefined>(height)

  useEffect(() => {
    if (height === lastPersistedHeight.current) {
      return
    }

    lastPersistedHeight.current = height
    const next = formatImperialHeightFieldValues(height)
    setFeetText(next.feet)
    setInchesText(next.inches)
  }, [height])

  const commitHeight = (
    nextFeetText: string,
    nextInchesText: string,
    changed: 'feet' | 'inches'
  ) => {
    const parsed = parseImperialHeightFieldValues(nextFeetText, nextInchesText)

    if (!parsed || parsed.totalInches <= 0) {
      lastPersistedHeight.current = undefined
      onHeightChange(undefined)
      return
    }

    lastPersistedHeight.current = parsed.totalInches
    setFeetText(String(parsed.feet))

    if (changed === 'inches' || nextInchesText.trim() !== '') {
      setInchesText(String(parsed.inches))
    } else {
      setInchesText('')
    }

    onHeightChange(parsed.totalInches)
  }

  return (
    <>
      <label style={labelStyle}>
        Height (ft)
        <input
          type="number"
          min={0}
          value={feetText}
          placeholder="ft"
          onChange={(event) => {
            const nextFeet = event.target.value
            setFeetText(nextFeet)
            commitHeight(nextFeet, inchesText, 'feet')
          }}
          style={fieldStyle}
        />
      </label>
      <label style={labelStyle}>
        Height (in)
        <input
          type="number"
          min={0}
          value={inchesText}
          placeholder="in"
          onChange={(event) => {
            const nextInches = event.target.value
            setInchesText(nextInches)
            commitHeight(feetText, nextInches, 'inches')
          }}
          style={fieldStyle}
        />
      </label>
    </>
  )
}

export type ImperialHeightInputsProps = {
  height?: UserProfile['height']
  onHeightChange: (height: number | undefined) => void
}
