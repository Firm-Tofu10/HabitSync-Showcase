'use client'

import { useState } from 'react'

import { useDailyContext } from '@/hooks/useDailyContext'
import type { EnergyLevel, FocusLevel, SleepQuality } from '@/lib/human-performance'

type DailyContextQuickFormProps = {
  habitId: string
}

const selectStyle = { fontSize: 13, padding: '4px 8px', borderRadius: 4 }

export function DailyContextQuickForm({ habitId }: DailyContextQuickFormProps) {
  const { todayEntry, saveToday } = useDailyContext(habitId)
  const [sleepQuality, setSleepQuality] = useState<SleepQuality | ''>(
    todayEntry?.sleepQuality ?? ''
  )
  const [focusLevel, setFocusLevel] = useState<FocusLevel | ''>(
    todayEntry?.focusLevel ?? ''
  )
  const [energyLevel, setEnergyLevel] = useState<EnergyLevel | ''>(
    todayEntry?.energyLevel ?? ''
  )
  const [gymToday, setGymToday] = useState<string>(
    todayEntry?.gymToday === null || todayEntry?.gymToday === undefined
      ? ''
      : todayEntry.gymToday
        ? 'yes'
        : 'no'
  )

  const save = () => {
    saveToday({
      sleepQuality: sleepQuality || null,
      focusLevel: focusLevel || null,
      energyLevel: energyLevel || null,
      gymToday: gymToday === '' ? null : gymToday === 'yes',
    })
  }

  return (
    <div style={{ display: 'grid', gap: 10 }}>
      <p style={{ margin: 0, fontSize: 13, color: 'var(--muted-foreground)' }}>
        Optional — helps explain performance patterns. Stored separately from training sessions.
      </p>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: 'repeat(auto-fill, minmax(140px, 1fr))',
          gap: 10,
        }}
      >
        <label style={{ fontSize: 13 }}>
          Sleep
          <br />
          <select
            value={sleepQuality}
            onChange={(event) => setSleepQuality(event.target.value as SleepQuality | '')}
            style={selectStyle}
          >
            <option value="">—</option>
            <option value="poor">Poor</option>
            <option value="average">Average</option>
            <option value="good">Good</option>
          </select>
        </label>

        <label style={{ fontSize: 13 }}>
          Focus
          <br />
          <select
            value={focusLevel}
            onChange={(event) => setFocusLevel(event.target.value as FocusLevel | '')}
            style={selectStyle}
          >
            <option value="">—</option>
            <option value="distracted">Distracted</option>
            <option value="normal">Normal</option>
            <option value="focused">Focused</option>
          </select>
        </label>

        <label style={{ fontSize: 13 }}>
          Energy
          <br />
          <select
            value={energyLevel}
            onChange={(event) => setEnergyLevel(event.target.value as EnergyLevel | '')}
            style={selectStyle}
          >
            <option value="">—</option>
            <option value="low">Low</option>
            <option value="normal">Normal</option>
            <option value="high">High</option>
          </select>
        </label>

        <label style={{ fontSize: 13 }}>
          Gym today
          <br />
          <select
            value={gymToday}
            onChange={(event) => setGymToday(event.target.value)}
            style={selectStyle}
          >
            <option value="">—</option>
            <option value="yes">Yes</option>
            <option value="no">No</option>
          </select>
        </label>
      </div>

      <button
        type="button"
        onClick={save}
        style={{
          width: 'fit-content',
          padding: '6px 12px',
          borderRadius: 6,
          border: 'none',
          background: 'var(--accent)',
          color: 'white',
          cursor: 'pointer',
          fontSize: 13,
        }}
      >
        Save today&apos;s context
      </button>
    </div>
  )
}
