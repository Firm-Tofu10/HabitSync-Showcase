'use client'

import { useCallback, useState } from 'react'

import { useHabitContext } from '@/contexts/HabitContext'
import { deleteLogById } from '@/lib/logs'
import { supabase } from '@/lib/supabase'

/**
 * Deletes a Recent Activity log through the authoritative logging layer,
 * then refreshes habit logs/analytics. Callers may pass `onDeleted` for
 * archetype-local reloads (water entries, study sessions, sleep entries).
 */
export function useDeleteRecentActivityLog(options?: {
  onDeleted?: () => void | Promise<void>
}) {
  const { refreshAfterLogMutation } = useHabitContext()
  const onDeleted = options?.onDeleted
  const [deletingLogId, setDeletingLogId] = useState<string | null>(null)

  const deleteLog = useCallback(
    async (logId: string) => {
      if (!window.confirm('Delete this log? This cannot be undone.')) {
        return
      }

      setDeletingLogId(logId)
      try {
        await deleteLogById(supabase, logId)
        await refreshAfterLogMutation()
        await onDeleted?.()
      } catch (error) {
        console.error('Failed to delete log', error)
        window.alert(error instanceof Error ? error.message : 'Failed to delete log.')
      } finally {
        setDeletingLogId(null)
      }
    },
    [onDeleted, refreshAfterLogMutation]
  )

  return {
    deleteLog,
    deletingLogId,
    isDeleting: deletingLogId !== null,
  }
}
