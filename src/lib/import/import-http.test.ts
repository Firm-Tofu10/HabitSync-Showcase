import { describe, expect, it } from 'vitest'

import type { ImportResult } from './adapters/types'
import { parseImportFormData, resolveImportHttpStatus } from './import-http'

function emptyResult(overrides: Partial<ImportResult> = {}): ImportResult {
  return {
    filesReceived: 0,
    imported: 0,
    skippedDuplicates: 0,
    failed: 0,
    newScenarios: [],
    errors: [],
    warnings: [],
    ...overrides,
  }
}

describe('parseImportFormData', () => {
  it('parses habitId, performedDate, and uploaded files', async () => {
    const formData = new FormData()
    formData.set('habitId', '  habit-123  ')
    formData.set('performedDate', '2026-07-06')
    formData.append('files', new File(['csv-content'], 'test.csv', { type: 'text/csv' }))

    const result = await parseImportFormData(formData)

    expect(result).toEqual({
      ok: true,
      habitId: 'habit-123',
      performedDate: '2026-07-06',
      calendarTodayDateKey: undefined,
      referenceDate: undefined,
      files: [{ fileName: 'test.csv', content: 'csv-content' }],
    })
  })

  it('parses calendarTodayDateKey for server-side validation', async () => {
    const formData = new FormData()
    formData.set('habitId', 'habit-123')
    formData.set('performedDate', '2026-07-07')
    formData.set('calendarTodayDateKey', '2026-07-07')
    formData.append('files', new File(['csv-content'], 'test.csv', { type: 'text/csv' }))

    const result = await parseImportFormData(formData)

    expect(result).toEqual({
      ok: true,
      habitId: 'habit-123',
      performedDate: '2026-07-07',
      calendarTodayDateKey: '2026-07-07',
      referenceDate: '2026-07-07',
      files: [{ fileName: 'test.csv', content: 'csv-content' }],
    })
  })

  it('parses habitId and uploaded files without performedDate', async () => {
    const formData = new FormData()
    formData.set('habitId', '  habit-123  ')
    formData.append('files', new File(['csv-content'], 'test.csv', { type: 'text/csv' }))

    const result = await parseImportFormData(formData)

    expect(result).toEqual({
      ok: true,
      habitId: 'habit-123',
      files: [{ fileName: 'test.csv', content: 'csv-content' }],
      calendarTodayDateKey: undefined,
      referenceDate: undefined,
    })
  })

  it('requires habitId', async () => {
    const formData = new FormData()
    formData.append('files', new File(['x'], 'test.csv'))

    const result = await parseImportFormData(formData)

    expect(result).toEqual({ ok: false, error: 'habitId is required' })
  })

  it('requires at least one uploaded file', async () => {
    const formData = new FormData()
    formData.set('habitId', 'habit-123')

    const result = await parseImportFormData(formData)

    expect(result).toEqual({
      ok: false,
      error: 'At least one file upload is required',
    })
  })
})

describe('resolveImportHttpStatus', () => {
  it('returns 403 for habit ownership failures', () => {
    const status = resolveImportHttpStatus(
      emptyResult({
        filesReceived: 1,
        errors: [
          { fileName: '(batch)', reason: 'Habit not found or access denied' },
        ],
      })
    )

    expect(status).toBe(403)
  })

  it('returns 400 for missing required metrics', () => {
    const status = resolveImportHttpStatus(
      emptyResult({
        filesReceived: 1,
        errors: [
          {
            fileName: '(batch)',
            reason: 'Missing required metrics: Accuracy, Score',
          },
        ],
      })
    )

    expect(status).toBe(400)
  })

  it('returns 500 for unexpected ownership verification failures', () => {
    const status = resolveImportHttpStatus(
      emptyResult({
        errors: [
          {
            fileName: '(batch)',
            reason: 'Failed to verify habit ownership: permission denied',
          },
        ],
      })
    )

    expect(status).toBe(500)
  })

  it('returns 200 when sessions were imported', () => {
    expect(resolveImportHttpStatus(emptyResult({ imported: 2 }))).toBe(200)
  })

  it('returns 200 for duplicate-only imports', () => {
    expect(
      resolveImportHttpStatus(
        emptyResult({ filesReceived: 2, skippedDuplicates: 2 })
      )
    ).toBe(200)
  })

  it('returns 422 when every file failed parsing', () => {
    expect(
      resolveImportHttpStatus(
        emptyResult({
          filesReceived: 3,
          failed: 3,
          errors: [
            { fileName: 'a.csv', reason: 'Invalid filename' },
            { fileName: 'b.csv', reason: 'Invalid filename' },
            { fileName: 'c.csv', reason: 'Invalid filename' },
          ],
        })
      )
    ).toBe(422)
  })

  it('returns 400 when nothing imported and not all-parse failure', () => {
    expect(
      resolveImportHttpStatus(
        emptyResult({
          filesReceived: 1,
          failed: 2,
          errors: [{ fileName: 'a.csv', reason: 'Failed to insert log' }],
        })
      )
    ).toBe(400)
  })
})
