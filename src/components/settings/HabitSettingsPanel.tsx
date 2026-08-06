'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'

import { HabitPortfolioLifecyclePanel } from '@/components/settings/HabitPortfolioLifecyclePanel'
import { HabitActivityTypeEditor } from '@/components/settings/HabitActivityTypeEditor'
import { HabitExpectationsEditor } from '@/components/settings/HabitExpectationsEditor'
import { HabitRelationshipsEditor } from '@/components/settings/HabitRelationshipsEditor'
import { DeveloperActivityDayForm } from '@/components/dev/DeveloperActivityDayForm'
import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLogSessionContext } from '@/hooks/useLogSessionContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import { writeManualAimSession } from '@/lib/aim-training/manual-session'
import { resolveHabitArchetypeId } from '@/lib/navigation/archetype-route-policy'
import { supabase } from '@/lib/supabase'

const btn = {
  padding: '6px 12px',
  borderRadius: 6,
  border: 'none' as const,
  cursor: 'pointer',
  marginLeft: 8,
}

export function HabitSettingsPanel() {
  const router = useRouter()
  const {
    habit,
    metrics,
    habits,
    user,
    refreshMetrics,
    refreshAfterLogMutation,
    refreshHabits,
    deleteHabit,
  } = useHabitContext()

  const [metricName, setMetricName] = useState('')
  const [unit, setUnit] = useState('')
  const [baseline, setBaseline] = useState('')
  const [target, setTarget] = useState('')
  const [logScenario, setLogScenario] = useState('')
  const [logAccuracy, setLogAccuracy] = useState('')
  const [logScore, setLogScore] = useState('')
  const [logKills, setLogKills] = useState('')
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const { resolveForLog } = useLogSessionContext(user?.id ?? null, calendarTodayDateKey)
  const [logPerformedDate, setLogPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const [logError, setLogError] = useState<string | null>(null)

  const createMetric = async () => {
    if (!habit || !metricName.trim()) return

    await supabase.from('metrics').insert([
      {
        habit_id: habit.id,
        name: metricName.trim(),
        unit: unit.trim(),
        baseline: Number(baseline),
        target: Number(target),
        direction: 'higher_better',
      },
    ])

    setMetricName('')
    setUnit('')
    setBaseline('')
    setTarget('')
    refreshMetrics()
  }

  const createLog = async () => {
    if (!user || !habit || !logScenario.trim()) return

    setLogError(null)

    try {
      await writeManualAimSession(supabase, {
        userId: user.id,
        habitId: habit.id,
        scenarioName: logScenario,
        accuracy: Number(logAccuracy),
        score: Number(logScore),
        kills: Number(logKills),
        performedDate: logPerformedDate,
        calendarTodayDateKey,
        timeSettings: settings,
        sessionContext: resolveForLog(habit.id, logPerformedDate),
      })

      setLogScenario('')
      setLogAccuracy('')
      setLogScore('')
      setLogKills('')
      await refreshAfterLogMutation()
    } catch (error) {
      setLogError(error instanceof Error ? error.message : 'Failed to add log')
    }
  }

  const removeHabit = async () => {
    const confirmDelete = window.confirm(
      'Are you sure you want to delete this habit?\n\nThis will remove all associated data.'
    )

    if (!confirmDelete) return

    await deleteHabit()
    router.push('/')
  }

  if (!habit) {
    return null
  }

  const archetypeId = resolveHabitArchetypeId(habit.activity_archetype_id)
  const isAimTraining = archetypeId === 'aim_training'

  return (
    <div>
      <div
        style={{
          padding: 16,
          borderRadius: 8,
          border: '1px solid var(--border)',
          background: 'var(--surface-muted)',
          marginBottom: 24,
        }}
      >
        <div style={{ fontSize: 16, fontWeight: 700, marginBottom: 4 }}>{habit.name}</div>
        {habit.category && (
          <div style={{ fontSize: 13, color: 'var(--muted-foreground)' }}>
            Category: {habit.category}
          </div>
        )}
      </div>

      <HabitExpectationsEditor
        habitId={habit.id}
        habitName={habit.name}
        archetypeId={archetypeId}
        archetypeConfig={habit.archetype_config}
        onSaved={refreshHabits}
      />

      <HabitActivityTypeEditor
        habitId={habit.id}
        habitName={habit.name}
        archetypeId={archetypeId}
        archetypeConfig={habit.archetype_config}
        onSaved={refreshHabits}
      />

      {user ? (
        <HabitPortfolioLifecyclePanel
          userId={user.id}
          habitId={habit.id}
          habitName={habit.name}
          isActive={habit.is_active !== false}
          habits={habits}
          onSaved={refreshHabits}
        />
      ) : null}

      {user ? (
        <HabitRelationshipsEditor userId={user.id} habitId={habit.id} habits={habits} />
      ) : null}

      <div style={{ marginBottom: 24 }}>
        <h3 style={{ marginTop: 0 }}>Metrics</h3>
        <input placeholder="Metric name" value={metricName} onChange={(e) => setMetricName(e.target.value)} />
        <input placeholder="Unit" value={unit} onChange={(e) => setUnit(e.target.value)} />
        <input placeholder="Baseline" value={baseline} onChange={(e) => setBaseline(e.target.value)} />
        <input placeholder="Target" value={target} onChange={(e) => setTarget(e.target.value)} />
        <br /><br />
        <button style={{ ...btn, background: 'var(--accent)', color: 'white', marginLeft: 0 }} onClick={createMetric}>
          Add Metric
        </button>

        {metrics.length > 0 && (
          <ul style={{ marginTop: 16, fontSize: 14 }}>
            {metrics.map((metric) => (
              <li key={metric.id}>
                {metric.name}
                {metric.unit ? ` (${metric.unit})` : ''}
              </li>
            ))}
          </ul>
        )}
      </div>

      {isAimTraining ? (
        <div style={{ marginBottom: 24 }}>
          <h3>Manual Log Session</h3>
          <div style={{ maxWidth: 360, marginBottom: 12 }}>
            <LogPerformedDateField
              value={logPerformedDate}
              onChange={setLogPerformedDate}
              calendarTodayDateKey={calendarTodayDateKey}
              timeSettings={settings}
              id="manual-log-performed-date"
            />
          </div>
          <input placeholder="Scenario" value={logScenario} onChange={(e) => setLogScenario(e.target.value)} />
          <input placeholder="Accuracy" value={logAccuracy} onChange={(e) => setLogAccuracy(e.target.value)} />
          <input placeholder="Score" value={logScore} onChange={(e) => setLogScore(e.target.value)} />
          <input placeholder="Kills" value={logKills} onChange={(e) => setLogKills(e.target.value)} />
          <br /><br />
          <button style={{ ...btn, background: 'var(--accent)', color: 'white', marginLeft: 0 }} onClick={createLog}>
            Add Log
          </button>
          {logError ? (
            <p style={{ marginTop: 8, fontSize: 13, color: 'var(--error-foreground)' }}>{logError}</p>
          ) : null}
        </div>
      ) : null}

      {isAimTraining && process.env.NODE_ENV === 'development' ? (
        <div style={{ marginBottom: 24 }}>
          <h3>Developer Tools</h3>
          <DeveloperActivityDayForm />
        </div>
      ) : null}

      <div>
        <button
          style={{ ...btn, background: '#ff4d4f', color: 'white', marginLeft: 0 }}
          onClick={removeHabit}
        >
          Remove Habit
        </button>
      </div>
    </div>
  )
}
