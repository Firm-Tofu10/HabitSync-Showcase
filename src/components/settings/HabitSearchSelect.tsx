'use client'

import { useMemo, useState } from 'react'

type HabitOption = {
  id: string
  name: string
}

export function HabitSearchSelect({
  habits,
  value,
  onChange,
  placeholder = 'Search habits…',
  id,
}: {
  habits: readonly HabitOption[]
  value: string
  onChange: (habitId: string) => void
  placeholder?: string
  id?: string
}) {
  const [query, setQuery] = useState('')

  const selectedHabit = habits.find((habit) => habit.id === value) ?? null

  const filteredHabits = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    if (!normalized) {
      return habits
    }

    return habits.filter((habit) => habit.name.toLowerCase().includes(normalized))
  }, [habits, query])

  return (
    <div>
      <input
        id={id}
        type="search"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder={placeholder}
        style={{ width: '100%', maxWidth: 360, marginBottom: 8 }}
      />
      <select
        value={value}
        onChange={(event) => onChange(event.target.value)}
        style={{ width: '100%', maxWidth: 360 }}
      >
        <option value="">Select a habit…</option>
        {filteredHabits.map((habit) => (
          <option key={habit.id} value={habit.id}>
            {habit.name}
          </option>
        ))}
      </select>
      {selectedHabit ? (
        <p style={{ margin: '8px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Selected: {selectedHabit.name}
        </p>
      ) : null}
    </div>
  )
}
