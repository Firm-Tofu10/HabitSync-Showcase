import type { BenchmarkGoalProfile, CommunityBenchmark } from './types'

/**
 * MOCK community benchmark datasets.
 *
 * ⚠️  These numbers are ILLUSTRATIVE ONLY. They are hand-picked to exercise the
 * engine and are NOT sourced from any real population. Real datasets will
 * replace this module wholesale (see docs/community-benchmark-engine.md →
 * "Future Data Sources"). Do not surface these as authoritative figures.
 *
 * All values are on the 0..100 Skill Rating scale (`scale: 'skill_rating_0_100'`)
 * so they compare directly against `SkillRating.score`.
 */

const MOCK_LAST_UPDATED = '2026-01-01'
const MOCK_SAMPLE_SIZE = 12_000

/** A few illustrative goal profiles, expressed on the 0..100 rating scale. */
function mockGoalProfiles(base: {
  jade: number
  diamond: number
  faceit10: number
  radiant: number
}): BenchmarkGoalProfile[] {
  return [
    {
      id: 'voltaic_jade',
      label: 'Voltaic Jade',
      system: 'voltaic',
      targetValue: base.jade,
      description: 'Intermediate Voltaic benchmark tier (mock).',
    },
    {
      id: 'voltaic_diamond',
      label: 'Voltaic Diamond',
      system: 'voltaic',
      targetValue: base.diamond,
      description: 'Advanced Voltaic benchmark tier (mock).',
    },
    {
      id: 'faceit_10',
      label: 'Faceit Level 10',
      system: 'faceit',
      targetValue: base.faceit10,
      description: 'Top Faceit skill level (mock).',
    },
    {
      id: 'radiant',
      label: 'Radiant',
      system: 'valorant',
      targetValue: base.radiant,
      description: 'Top Valorant rank (mock).',
    },
  ]
}

/** Small helper to keep each mock benchmark terse and consistent. */
function mockAimBenchmark(
  category: string,
  thresholds: {
    populationAverage: number
    median: number
    top25: number
    top10: number
    elite: number
  },
  goals: { jade: number; diamond: number; faceit10: number; radiant: number }
): CommunityBenchmark {
  return {
    archetypeId: 'aim_training',
    category,
    scale: 'skill_rating_0_100',
    ...thresholds,
    goalProfiles: mockGoalProfiles(goals),
    sampleSize: MOCK_SAMPLE_SIZE,
    lastUpdated: MOCK_LAST_UPDATED,
    source: 'mock',
  }
}

/** Mock aim-training benchmarks per category. */
export const MOCK_COMMUNITY_BENCHMARKS: readonly CommunityBenchmark[] = [
  mockAimBenchmark(
    'clicking',
    { populationAverage: 52, median: 50, top25: 66, top10: 80, elite: 92 },
    { jade: 68, diamond: 82, faceit10: 85, radiant: 93 }
  ),
  mockAimBenchmark(
    'tracking',
    { populationAverage: 50, median: 48, top25: 64, top10: 78, elite: 90 },
    { jade: 66, diamond: 80, faceit10: 83, radiant: 91 }
  ),
  mockAimBenchmark(
    'switching',
    { populationAverage: 51, median: 49, top25: 65, top10: 79, elite: 91 },
    { jade: 67, diamond: 81, faceit10: 84, radiant: 92 }
  ),
  mockAimBenchmark(
    'movement',
    { populationAverage: 48, median: 46, top25: 62, top10: 76, elite: 88 },
    { jade: 64, diamond: 78, faceit10: 81, radiant: 89 }
  ),
]

/** Build a fast `${archetypeId}:${category}` → benchmark lookup. */
function indexBenchmarks(
  benchmarks: readonly CommunityBenchmark[]
): Map<string, CommunityBenchmark> {
  return new Map(
    benchmarks.map((benchmark) => [
      `${benchmark.archetypeId}:${benchmark.category}`,
      benchmark,
    ])
  )
}

const MOCK_BENCHMARK_INDEX = indexBenchmarks(MOCK_COMMUNITY_BENCHMARKS)

/** Look up a mock benchmark for an archetype + category (undefined if absent). */
export function getMockBenchmark(
  archetypeId: string,
  category: string
): CommunityBenchmark | undefined {
  return MOCK_BENCHMARK_INDEX.get(`${archetypeId}:${category}`)
}
