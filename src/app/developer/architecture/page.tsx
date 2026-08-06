'use client'

import { useState } from 'react'

import {
  DeveloperModuleHeader,
  DeveloperPanel,
  StatusPill,
} from '@/components/developer-workspace/DeveloperWorkspaceShell'
import { getEngineeringSummary } from '@/lib/developer-workspace'

export default function DeveloperArchitecturePage() {
  const summary = getEngineeringSummary()
  const docs = summary.architectureDocs
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState('all')

  const categories = ['all', ...new Set(docs.map((doc) => doc.category))]
  const q = query.trim().toLowerCase()
  const filtered = docs.filter((doc) => {
    if (category !== 'all' && doc.category !== category) return false
    if (!q) return true
    return (
      doc.title.toLowerCase().includes(q) ||
      doc.path.toLowerCase().includes(q) ||
      doc.summary.toLowerCase().includes(q) ||
      doc.category.toLowerCase().includes(q) ||
      doc.maturity.toLowerCase().includes(q)
    )
  })
  const groupedCategories = [...new Set(filtered.map((doc) => doc.category))]

  return (
    <>
      <DeveloperModuleHeader
        title="Architecture Documents"
        description="Catalog-indexed contracts with maturity. Docs remain the source of truth."
      />

      <DeveloperPanel style={{ marginBottom: 16 }}>
        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
          <input
            type="search"
            placeholder="Filter by title, path, maturity, or summary…"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            style={{
              flex: '1 1 220px',
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: 'var(--background)',
              color: 'var(--foreground)',
              fontSize: 14,
            }}
          />
          <select
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            style={{
              padding: '8px 10px',
              borderRadius: 8,
              border: '1px solid var(--border)',
              background: 'var(--background)',
              color: 'var(--foreground)',
              fontSize: 14,
            }}
          >
            {categories.map((entry) => (
              <option key={entry} value={entry}>
                {entry === 'all' ? 'All categories' : entry}
              </option>
            ))}
          </select>
        </div>
        <p style={{ margin: '10px 0 0', fontSize: 12, color: 'var(--muted-foreground)' }}>
          Showing {filtered.length} of {docs.length}
        </p>
      </DeveloperPanel>

      <div style={{ display: 'grid', gap: 16 }}>
        {groupedCategories.length === 0 ? (
          <DeveloperPanel>
            <p style={{ margin: 0, color: 'var(--muted-foreground)', fontSize: 13 }}>
              No documents match this filter.
            </p>
          </DeveloperPanel>
        ) : (
          groupedCategories.map((group) => (
            <DeveloperPanel key={group} title={group}>
              <div style={{ display: 'grid', gap: 10 }}>
                {filtered
                  .filter((doc) => doc.category === group)
                  .map((doc) => (
                    <div
                      key={doc.id}
                      style={{
                        padding: 12,
                        borderRadius: 8,
                        border: '1px solid var(--border)',
                        background: 'var(--background)',
                      }}
                    >
                      <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                        <strong style={{ fontSize: 14 }}>{doc.title}</strong>
                        <StatusPill label={doc.category} tone="neutral" />
                        <StatusPill
                          label={summary.labels.documentMaturity(doc.maturity)}
                          tone={
                            doc.maturity === 'stable'
                              ? 'good'
                              : doc.maturity === 'deprecated'
                                ? 'warn'
                                : 'accent'
                          }
                        />
                      </div>
                      <p style={{ margin: '6px 0', fontSize: 13, color: 'var(--muted-foreground)' }}>
                        {doc.summary}
                      </p>
                      <code style={{ fontSize: 12 }}>{doc.path}</code>
                    </div>
                  ))}
              </div>
            </DeveloperPanel>
          ))
        )}
      </div>
    </>
  )
}
