'use client'

import { useRef, useState } from 'react'

import { LogPerformedDateField } from '@/components/logs/LogPerformedDateField'
import { useHabitContext } from '@/contexts/HabitContext'
import { useLoggingPerformedDateDefaults } from '@/hooks/useLoggingPerformedDateDefaults'
import { usePerformedDateState } from '@/hooks/usePerformedDateState'
import type { ImportResult } from '@/lib/import/adapters/types'
import { supabase } from '@/lib/supabase'

const btn = {
  padding: '6px 12px',
  borderRadius: 6,
  border: 'none' as const,
  cursor: 'pointer',
  marginLeft: 8,
}

export function KovaaksImportPanel() {
  const { habit, refreshAfterLogMutation } = useHabitContext()
  const [importFiles, setImportFiles] = useState<File[]>([])
  const [importLoading, setImportLoading] = useState(false)
  const [importResult, setImportResult] = useState<ImportResult | null>(null)
  const [importError, setImportError] = useState<string | null>(null)
  const { defaultPerformedDate, calendarTodayDateKey, settings } = useLoggingPerformedDateDefaults()
  const [performedDate, setPerformedDate] = usePerformedDateState(defaultPerformedDate)
  const importFileInputRef = useRef<HTMLInputElement>(null)

  const importKovaaks = async () => {
    if (!habit || importFiles.length === 0 || importLoading) return

    const {
      data: { session },
    } = await supabase.auth.getSession()
    if (!session) {
      setImportError('Not authenticated')
      return
    }

    setImportLoading(true)
    setImportResult(null)
    setImportError(null)

    const formData = new FormData()
    formData.append('habitId', habit.id)
    formData.append('performedDate', performedDate)
    formData.append('calendarTodayDateKey', calendarTodayDateKey)
    for (const file of importFiles) {
      formData.append('files', file)
    }

    try {
      const response = await fetch('/api/import/kovaaks', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        body: formData,
      })

      const data = await response.json()

      if (!response.ok) {
        setImportError(typeof data.error === 'string' ? data.error : `HTTP ${response.status}`)
        if (data.filesReceived !== undefined) {
          setImportResult(data as ImportResult)
        }
        return
      }

      setImportResult(data as ImportResult)
      await refreshAfterLogMutation()
    } catch {
      setImportError('Import request failed')
    } finally {
      setImportLoading(false)
    }
  }

  if (!habit) {
    return null
  }

  return (
    <div
      style={{
        padding: 20,
        border: '1px solid var(--accent)',
        borderRadius: 8,
        color: 'var(--foreground)',
      }}
    >
      <p style={{ margin: '0 0 16px', fontSize: 14, color: 'var(--muted-foreground)' }}>
        Upload Kovaaks stats CSV exports into{' '}
        <strong style={{ color: 'var(--foreground)' }}>{habit.name}</strong>.
      </p>

      <ol style={{ margin: '0 0 16px', paddingLeft: 20, fontSize: 14, lineHeight: 1.6 }}>
        <li>
          Choose when the sessions happened (defaults to your suggested performed date, which
          may be yesterday before your late-night cutoff).
        </li>
        <li>Select one or more Kovaaks CSV files.</li>
        <li>Click Import.</li>
      </ol>

      <div
        style={{
          padding: 12,
          border: '1px solid var(--border)',
          borderRadius: 6,
          background: 'var(--surface)',
          marginBottom: 12,
          maxWidth: 320,
        }}
      >
        <LogPerformedDateField
          value={performedDate}
          onChange={setPerformedDate}
          calendarTodayDateKey={calendarTodayDateKey}
          timeSettings={settings}
          disabled={importLoading}
          id="import-performed-date"
        />
      </div>

      <div
        style={{
          padding: 12,
          border: '1px solid var(--border)',
          borderRadius: 6,
          background: 'var(--surface)',
          marginBottom: 12,
        }}
      >
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Step 1 — Choose files</div>
        <input
          ref={importFileInputRef}
          type="file"
          accept=".csv"
          multiple
          disabled={importLoading}
          style={{ display: 'none' }}
          onChange={(e) => {
            setImportFiles(Array.from(e.target.files ?? []))
            setImportResult(null)
            setImportError(null)
          }}
        />
        <button
          type="button"
          style={{
            ...btn,
            background: importLoading ? 'var(--button-disabled)' : 'var(--accent)',
            color: 'white',
            marginLeft: 0,
            cursor: importLoading ? 'not-allowed' : 'pointer',
          }}
          disabled={importLoading}
          onClick={() => importFileInputRef.current?.click()}
        >
          Select Kovaaks CSV Files
        </button>

        {importFiles.length > 0 && (
          <ul style={{ margin: '12px 0 0', paddingLeft: 20, fontSize: 13, color: 'var(--foreground)' }}>
            {importFiles.map((file) => (
              <li key={file.name}>{file.name}</li>
            ))}
          </ul>
        )}

        <div
          style={{
            marginTop: 12,
            padding: '8px 12px',
            borderRadius: 6,
            background: importFiles.length > 0 ? 'var(--success-surface)' : 'var(--surface-muted)',
            border: importFiles.length > 0 ? '1px solid var(--success-border)' : '1px solid var(--border)',
            fontSize: 14,
            color: 'var(--foreground)',
          }}
        >
          <strong style={{ fontSize: 18 }}>{importFiles.length}</strong>{' '}
          {importFiles.length === 1 ? 'file selected' : 'files selected'}
          {importFiles.length === 0 && (
            <span style={{ color: 'var(--muted-foreground)' }}> — required before import</span>
          )}
        </div>
      </div>

      <div style={{ marginBottom: 12 }}>
        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Step 2 — Import</div>
        <button
          style={{
            ...btn,
            background: importLoading || importFiles.length === 0 ? 'var(--button-disabled)' : 'var(--accent)',
            color: 'white',
            marginLeft: 0,
            cursor: importLoading || importFiles.length === 0 ? 'not-allowed' : 'pointer',
          }}
          disabled={importLoading || importFiles.length === 0}
          onClick={importKovaaks}
        >
          {importLoading ? 'Importing…' : 'Import'}
        </button>

        {importFiles.length === 0 && !importLoading && (
          <span style={{ marginLeft: 12, fontSize: 13, color: 'var(--muted-foreground)' }}>
            Select at least one CSV file to enable Import.
          </span>
        )}

        {importLoading && (
          <span style={{ marginLeft: 12, fontSize: 14, color: 'var(--accent)' }}>
            Uploading and processing…
          </span>
        )}
      </div>

      {importError && (
        <div
          style={{
            marginTop: 12,
            padding: 12,
            borderRadius: 6,
            background: 'var(--error-surface)',
            border: '1px solid var(--error-border)',
            color: 'var(--error-foreground)',
            fontSize: 14,
          }}
        >
          <strong>Error:</strong> {importError}
        </div>
      )}

      {importResult && (
        <div
          style={{
            marginTop: 16,
            padding: 16,
            borderRadius: 6,
            background: 'var(--surface)',
            border: '1px solid var(--border)',
            color: 'var(--foreground)',
          }}
        >
          <h4 style={{ margin: '0 0 12px', fontSize: 16 }}>Import result</h4>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))',
              gap: 8,
              marginBottom: 16,
            }}
          >
            {[
              { label: 'Files received', value: importResult.filesReceived },
              { label: 'Imported', value: importResult.imported },
              { label: 'Skipped (duplicates)', value: importResult.skippedDuplicates },
              { label: 'Failed', value: importResult.failed },
            ].map((stat) => (
              <div
                key={stat.label}
                style={{
                  padding: 10,
                  borderRadius: 6,
                  background: 'var(--surface-muted)',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: 22, fontWeight: 700 }}>{stat.value}</div>
                <div style={{ fontSize: 12, color: 'var(--muted-foreground)' }}>{stat.label}</div>
              </div>
            ))}
          </div>

          <div style={{ fontSize: 14, marginBottom: 8 }}>
            <strong>New scenarios</strong>
            {importResult.newScenarios.length > 0 ? (
              <ul style={{ margin: '4px 0 0', paddingLeft: 20 }}>
                {importResult.newScenarios.map((scenario) => (
                  <li key={scenario}>{scenario}</li>
                ))}
              </ul>
            ) : (
              <span style={{ color: 'var(--muted-foreground)' }}> — none</span>
            )}
          </div>

          <div style={{ fontSize: 14, marginBottom: 8 }}>
            <strong>Errors</strong>
            {importResult.errors.length > 0 ? (
              <ul style={{ margin: '4px 0 0', paddingLeft: 20, color: 'var(--error-foreground)' }}>
                {importResult.errors.map((error, index) => (
                  <li key={`${error.fileName}-${index}`}>
                    {error.fileName}: {error.reason}
                  </li>
                ))}
              </ul>
            ) : (
              <span style={{ color: 'var(--muted-foreground)' }}> — none</span>
            )}
          </div>

          <div style={{ fontSize: 14 }}>
            <strong>Warnings</strong>
            {importResult.warnings.length > 0 ? (
              <ul style={{ margin: '4px 0 0', paddingLeft: 20, color: 'var(--warning-foreground)' }}>
                {importResult.warnings.map((warning, index) => (
                  <li key={`${warning.fileName}-${index}`}>
                    {warning.fileName}: {warning.reason}
                  </li>
                ))}
              </ul>
            ) : (
              <span style={{ color: 'var(--muted-foreground)' }}> — none</span>
            )}
          </div>
        </div>
      )}
    </div>
  )
}
