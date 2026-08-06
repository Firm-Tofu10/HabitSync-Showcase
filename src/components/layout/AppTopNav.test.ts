/**
 * @vitest-environment node
 *
 * Product Readiness QoL: Developer Workspace entry must be development-gated
 * in App Top Nav — never a permanent production chrome item.
 */
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { describe, expect, it } from 'vitest'

const root = process.cwd()

describe('AppTopNav — Developer Workspace discoverability', () => {
  it('links to /developer only through isDeveloperWorkspaceNavVisible', () => {
    const source = readFileSync(
      resolve(root, 'src/components/layout/AppTopNav.tsx'),
      'utf8'
    )
    expect(source).toContain("'/developer'")
    expect(source).toContain('isDeveloperWorkspaceNavVisible')
    expect(source).toContain('Developer')
    expect(source).not.toMatch(/HABITSYNC_DEVELOPER_WORKSPACE/)
  })
})
