export function goalsListPath(): string {
  return '/goals'
}

export function goalDetailPath(goalId: string): string {
  return `/goals/${goalId}`
}
