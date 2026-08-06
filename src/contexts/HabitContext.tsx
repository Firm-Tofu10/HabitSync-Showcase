'use client'

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'

import { computeCategoryTrendSummaries } from '@/lib/analytics/category-trends'
import { buildPerformanceAnalytics } from '@/lib/analytics/current-form'
import type { PerformanceRecord } from '@/lib/analytics/current-form'
import {
  buildSessionContextAnalytics,
  type PracticeBlock,
  type SessionContextOverviewItem,
  type SessionContextSignal,
} from '@/lib/analytics/session-context'
import { fetchLogsForDisplay, fetchSessionsForHabit } from '@/lib/analytics/fetch-sessions'
import {
  computePersonalBests,
  computeScenarioPersonalBests,
  groupScenarioPersonalBests,
} from '@/lib/analytics/personal-best'
import type {
  CategoryTrendSummary,
  LogDisplayRecord,
  PersonalBest,
  ScenarioPersonalBestGroup,
  SessionRecord,
  TrendSummary,
} from '@/lib/analytics/types'
import { computeTrendSummaries } from '@/lib/analytics/trends'
import type { Database } from '@/lib/database.types'
import type { ImportResult } from '@/lib/import/adapters/types'
import { supabase } from '@/lib/supabase'

import { useCanonicalTemporalContext } from '@/contexts/CanonicalTemporalContext'

type HabitRow = Database['public']['Tables']['habits']['Row']
type MetricRow = Database['public']['Tables']['metrics']['Row']

type HabitContextValue = {
  user: { id: string; email?: string } | null
  habit: HabitRow | null
  habitId: string
  habits: HabitRow[]
  metrics: MetricRow[]
  logs: LogDisplayRecord[]
  /** Normalized session records (imported/manual) — presentation plumbing for visualizations. */
  sessions: SessionRecord[]
  personalBests: PersonalBest[]
  scenarioPersonalBestGroups: ScenarioPersonalBestGroup[]
  trendSummaries: TrendSummary[]
  categoryTrendSummaries: CategoryTrendSummary[]
  scenarioPerformanceRecords: PerformanceRecord[]
  categoryPerformanceRecords: PerformanceRecord[]
  practiceBlocks: PracticeBlock[]
  scenarioSessionContextSignals: SessionContextSignal[]
  categorySessionContextSignals: SessionContextSignal[]
  sessionContextOverviewItems: SessionContextOverviewItem[]
  analyticsLoading: boolean
  refreshHabits: () => Promise<void>
  refreshMetrics: () => Promise<void>
  refreshLogs: () => Promise<void>
  refreshAnalytics: () => Promise<void>
  refreshAfterLogMutation: () => Promise<void>
  refreshAll: () => Promise<void>
  deleteHabit: () => Promise<void>
}

const HabitContext = createContext<HabitContextValue | null>(null)

export function HabitProvider({
  habitId,
  children,
}: {
  habitId: string
  children: ReactNode
}) {
  const [user, setUser] = useState<HabitContextValue['user']>(null)
  const [habits, setHabits] = useState<HabitRow[]>([])
  const [habit, setHabit] = useState<HabitRow | null>(null)
  const [metrics, setMetrics] = useState<MetricRow[]>([])
  const [logs, setLogs] = useState<LogDisplayRecord[]>([])
  const [sessions, setSessions] = useState<SessionRecord[]>([])
  const [personalBests, setPersonalBests] = useState<PersonalBest[]>([])
  const [scenarioPersonalBestGroups, setScenarioPersonalBestGroups] = useState<
    ScenarioPersonalBestGroup[]
  >([])
  const [trendSummaries, setTrendSummaries] = useState<TrendSummary[]>([])
  const [categoryTrendSummaries, setCategoryTrendSummaries] = useState<
    CategoryTrendSummary[]
  >([])
  const [scenarioPerformanceRecords, setScenarioPerformanceRecords] = useState<
    PerformanceRecord[]
  >([])
  const [categoryPerformanceRecords, setCategoryPerformanceRecords] = useState<
    PerformanceRecord[]
  >([])
  const [practiceBlocks, setPracticeBlocks] = useState<PracticeBlock[]>([])
  const [scenarioSessionContextSignals, setScenarioSessionContextSignals] =
    useState<SessionContextSignal[]>([])
  const [categorySessionContextSignals, setCategorySessionContextSignals] =
    useState<SessionContextSignal[]>([])
  const [sessionContextOverviewItems, setSessionContextOverviewItems] = useState<
    SessionContextOverviewItem[]
  >([])
  const [analyticsLoading, setAnalyticsLoading] = useState(false)
  /** Must run under Personalization → CTRB (see HabitShell authenticated composition). */
  const temporal = useCanonicalTemporalContext()
  const evaluationReferenceDate = temporal.evaluationReferenceDate

  const refreshHabits = useCallback(async () => {
    if (!user) {
      return
    }

    const { data } = await supabase
      .from('habits')
      .select('*')
      .eq('user_id', user.id)

    setHabits(data ?? [])
  }, [user])

  const refreshMetrics = useCallback(async () => {
    const { data } = await supabase
      .from('metrics')
      .select('*')
      .eq('habit_id', habitId)

    setMetrics(data ?? [])
  }, [habitId])

  const refreshLogs = useCallback(async () => {
    try {
      const data = await fetchLogsForDisplay(supabase, habitId)
      setLogs(data)
    } catch (error) {
      console.error('refreshLogs failed', error)
      setLogs([])
    }
  }, [habitId])

  const refreshAnalytics = useCallback(async () => {
    const currentHabit = habits.find((entry) => entry.id === habitId)
    const lifestyleArchetype =
      currentHabit?.activity_archetype_id === 'water_intake' ||
      currentHabit?.activity_archetype_id === 'learning'
    if (lifestyleArchetype) {
      setSessions([])
      setPersonalBests([])
      setScenarioPersonalBestGroups([])
      setTrendSummaries([])
      setCategoryTrendSummaries([])
      setScenarioPerformanceRecords([])
      setCategoryPerformanceRecords([])
      setPracticeBlocks([])
      setScenarioSessionContextSignals([])
      setCategorySessionContextSignals([])
      setSessionContextOverviewItems([])
      setAnalyticsLoading(false)
      return
    }

    setAnalyticsLoading(true)

    try {
      const sessions = await fetchSessionsForHabit(supabase, habitId)
      const trendSummaries = computeTrendSummaries(sessions)
      const categoryTrendSummaries = computeCategoryTrendSummaries(sessions)
      const performanceAnalytics = buildPerformanceAnalytics({
        sessions,
        trendSummaries,
        categoryTrendSummaries,
        referenceDate: evaluationReferenceDate,
      })
      const sessionContextAnalytics = buildSessionContextAnalytics(sessions)

      setSessions(sessions)
      setPersonalBests(computePersonalBests(sessions))
      setScenarioPersonalBestGroups(
        groupScenarioPersonalBests(computeScenarioPersonalBests(sessions))
      )
      setTrendSummaries(trendSummaries)
      setCategoryTrendSummaries(categoryTrendSummaries)
      setScenarioPerformanceRecords(performanceAnalytics.scenarioRecords)
      setCategoryPerformanceRecords(performanceAnalytics.categoryRecords)
      setPracticeBlocks(sessionContextAnalytics.practiceBlocks)
      setScenarioSessionContextSignals(sessionContextAnalytics.scenarioSignals)
      setCategorySessionContextSignals(sessionContextAnalytics.categorySignals)
      setSessionContextOverviewItems(sessionContextAnalytics.overviewItems)
    } catch (error) {
      console.error('refreshAnalytics failed', error)
      setSessions([])
      setPersonalBests([])
      setScenarioPersonalBestGroups([])
      setTrendSummaries([])
      setCategoryTrendSummaries([])
      setScenarioPerformanceRecords([])
      setCategoryPerformanceRecords([])
      setPracticeBlocks([])
      setScenarioSessionContextSignals([])
      setCategorySessionContextSignals([])
      setSessionContextOverviewItems([])
    } finally {
      setAnalyticsLoading(false)
    }
  }, [habitId, habits, evaluationReferenceDate])

  const refreshAll = useCallback(async () => {
    await Promise.all([refreshMetrics(), refreshLogs(), refreshAnalytics()])
  }, [refreshAnalytics, refreshLogs, refreshMetrics])

  const refreshAfterLogMutation = useCallback(async () => {
    await Promise.all([refreshLogs(), refreshAnalytics()])
  }, [refreshAnalytics, refreshLogs])

  const deleteHabit = useCallback(async () => {
    await supabase.from('habits').delete().eq('id', habitId)
    await refreshHabits()
  }, [habitId, refreshHabits])

  useEffect(() => {
    const init = async () => {
      const {
        data: { user: authUser },
      } = await supabase.auth.getUser()

      if (!authUser) {
        setUser(null)
        return
      }

      setUser({ id: authUser.id, email: authUser.email })
    }

    init()
  }, [])

  useEffect(() => {
    if (!user) {
      return
    }

    refreshHabits()
  }, [user, refreshHabits])

  useEffect(() => {
    const selected = habits.find((entry) => entry.id === habitId) ?? null
    setHabit(selected)
  }, [habits, habitId])

  useEffect(() => {
    if (!habitId || !user) {
      return
    }

    refreshAll()
  }, [habitId, user, refreshAll])

  const value = useMemo<HabitContextValue>(
    () => ({
      user,
      habit,
      habitId,
      habits,
      metrics,
      logs,
      sessions,
      personalBests,
      scenarioPersonalBestGroups,
      trendSummaries,
      categoryTrendSummaries,
      scenarioPerformanceRecords,
      categoryPerformanceRecords,
      practiceBlocks,
      scenarioSessionContextSignals,
      categorySessionContextSignals,
      sessionContextOverviewItems,
      analyticsLoading,
      refreshHabits,
      refreshMetrics,
      refreshLogs,
      refreshAnalytics,
      refreshAfterLogMutation,
      refreshAll,
      deleteHabit,
    }),
    [
      user,
      habit,
      habitId,
      habits,
      metrics,
      logs,
      sessions,
      personalBests,
      scenarioPersonalBestGroups,
      trendSummaries,
      categoryTrendSummaries,
      scenarioPerformanceRecords,
      categoryPerformanceRecords,
      practiceBlocks,
      scenarioSessionContextSignals,
      categorySessionContextSignals,
      sessionContextOverviewItems,
      analyticsLoading,
      refreshHabits,
      refreshMetrics,
      refreshLogs,
      refreshAnalytics,
      refreshAfterLogMutation,
      refreshAll,
      deleteHabit,
    ]
  )

  return (
    <HabitContext.Provider value={value}>{children}</HabitContext.Provider>
  )
}

export function useHabitContext(): HabitContextValue {
  const context = useContext(HabitContext)
  if (!context) {
    throw new Error('useHabitContext must be used within HabitProvider')
  }

  return context
}

export type { ImportResult }
