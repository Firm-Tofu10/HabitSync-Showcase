import { scenarioCacheKey } from '@/lib/import/scenario-resolver'

/** Case-insensitive lookup key for curated maps and rule matching. */
export function scenarioClassificationKey(name: string): string {
  return scenarioCacheKey(name)
}
