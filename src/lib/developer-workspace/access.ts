/**
 * Developer Workspace access gate.
 *
 * Isolated from end-user navigation. Authorization is intentionally light for
 * Home Alpha / local Product Readiness — expand via developer-role.md later.
 */

/** Route / layout gate — development, tests, or explicit Home Alpha env. */
export function isDeveloperWorkspaceEnabled(): boolean {
  if (process.env.NODE_ENV === 'development' || process.env.NODE_ENV === 'test') {
    return true
  }
  return process.env.HABITSYNC_DEVELOPER_WORKSPACE === '1'
}

/**
 * Product UI entry point (App Top Nav).
 * Development only — never show in production builds, even if the workspace
 * route is enabled via HABITSYNC_DEVELOPER_WORKSPACE.
 */
export function isDeveloperWorkspaceNavVisible(): boolean {
  return process.env.NODE_ENV === 'development'
}
