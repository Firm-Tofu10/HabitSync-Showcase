import type { ImportFileInput, ImportResult } from './adapters/types'

export type ParseImportFormDataSuccess = {
  ok: true
  habitId: string
  files: ImportFileInput[]
  performedDate?: string
  calendarTodayDateKey?: string
  referenceDate?: string
}

export type ParseImportFormDataFailure = {
  ok: false
  error: string
}

export type ParseImportFormDataResult =
  | ParseImportFormDataSuccess
  | ParseImportFormDataFailure

const HABIT_OWNERSHIP_DENIED_REASON = 'Habit not found or access denied'

/**
 * Parse multipart import request fields: habitId + files[].
 */
export async function parseImportFormData(
  formData: FormData
): Promise<ParseImportFormDataResult> {
  const habitIdValue = formData.get('habitId')
  if (typeof habitIdValue !== 'string' || !habitIdValue.trim()) {
    return { ok: false, error: 'habitId is required' }
  }

  const uploadFiles = formData
    .getAll('files')
    .filter((entry): entry is File => entry instanceof File)

  if (uploadFiles.length === 0) {
    return { ok: false, error: 'At least one file upload is required' }
  }

  const files = await Promise.all(
    uploadFiles.map(async (file) => ({
      fileName: file.name,
      content: await file.text(),
    }))
  )

  const performedDateValue = formData.get('performedDate')
  const performedDate =
    typeof performedDateValue === 'string' && performedDateValue.trim()
      ? performedDateValue.trim()
      : undefined

  const calendarTodayValue = formData.get('calendarTodayDateKey')
  const referenceDateValue = formData.get('referenceDate')
  const calendarTodayDateKey =
    typeof calendarTodayValue === 'string' && calendarTodayValue.trim()
      ? calendarTodayValue.trim()
      : typeof referenceDateValue === 'string' && referenceDateValue.trim()
        ? referenceDateValue.trim()
        : undefined

  return {
    ok: true,
    habitId: habitIdValue.trim(),
    files,
    performedDate,
    calendarTodayDateKey,
    referenceDate: calendarTodayDateKey,
  }
}

/**
 * Map ImportResult to HTTP status for the Kovaaks import route.
 */
export function resolveImportHttpStatus(result: ImportResult): number {
  const batchError = result.errors.find((error) => error.fileName === '(batch)')

  if (batchError) {
    if (batchError.reason === HABIT_OWNERSHIP_DENIED_REASON) {
      return 403
    }

    if (batchError.reason.startsWith('Failed to verify habit ownership')) {
      return 500
    }

    if (batchError.reason.startsWith('Missing required metrics')) {
      return 400
    }

    return 400
  }

  if (result.imported > 0 || result.skippedDuplicates > 0) {
    return 200
  }

  if (
    result.filesReceived > 0 &&
    result.imported === 0 &&
    result.skippedDuplicates === 0 &&
    result.failed === result.filesReceived
  ) {
    return 422
  }

  return 400
}
