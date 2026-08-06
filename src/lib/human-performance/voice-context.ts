import type { DailyContextEntry } from './daily-context'
import type { EnergyLevel, FocusLevel, SleepQuality } from './types'

/**
 * Voice Context Foundation — architecture only, no speech APIs.
 * Pipeline: Voice Note → Context Extraction → Daily Context
 */

export type VoiceNote = {
  noteId: string
  habitId: string
  recordedAt: string
  /** Raw transcript or placeholder text until speech APIs are integrated. */
  transcript: string
  source: 'manual_transcript' | 'voice_capture'
}

export type ExtractedContextFields = {
  sleepQuality: SleepQuality | null
  focusLevel: FocusLevel | null
  energyLevel: EnergyLevel | null
  gymToday: boolean | null
  freeformNotes: string | null
}

export type ContextExtractionResult = {
  extractionId: string
  noteId: string
  fields: ExtractedContextFields
  confidence: 'low' | 'medium' | 'high'
  extractedAt: string
}

/** Pluggable extractor — keyword stub until NLP/voice integration. */
export type ContextExtractor = {
  extract(note: VoiceNote): ContextExtractionResult
}

export type VoiceContextPipelineResult = {
  note: VoiceNote
  extraction: ContextExtractionResult
  dailyContextEntry: DailyContextEntry
}

export type VoiceContextPipeline = {
  process(note: VoiceNote, habitId: string, date: string): VoiceContextPipelineResult
}

function keywordContextExtractor(): ContextExtractor {
  return {
    extract(note) {
      const text = note.transcript.toLowerCase()
      const fields: ExtractedContextFields = {
        sleepQuality: text.includes('poor sleep')
          ? 'poor'
          : text.includes('good sleep')
            ? 'good'
            : null,
        focusLevel: text.includes('distracted')
          ? 'distracted'
          : text.includes('focused')
            ? 'focused'
            : null,
        energyLevel: text.includes('low energy')
          ? 'low'
          : text.includes('high energy')
            ? 'high'
            : null,
        gymToday: text.includes('gym') ? true : null,
        freeformNotes: note.transcript,
      }

      const filled = Object.values(fields).filter((value) => value !== null).length

      return {
        extractionId: `extract:${note.noteId}`,
        noteId: note.noteId,
        fields,
        confidence: filled >= 2 ? 'medium' : 'low',
        extractedAt: new Date().toISOString(),
      }
    },
  }
}

export function createVoiceContextPipeline(): VoiceContextPipeline {
  const extractor = keywordContextExtractor()

  return {
    process(note, habitId, date) {
      const extraction = extractor.extract(note)
      const dailyContextEntry = {
        date,
        habitId,
        sleepQuality: extraction.fields.sleepQuality,
        focusLevel: extraction.fields.focusLevel,
        energyLevel: extraction.fields.energyLevel,
        gymToday: extraction.fields.gymToday,
        updatedAt: extraction.extractedAt,
      }

      return { note, extraction, dailyContextEntry }
    },
  }
}
