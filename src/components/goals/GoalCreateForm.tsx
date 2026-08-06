'use client'

import { useState, type FormEvent } from 'react'

import {
  FormErrorMessage,
  FormSuccessMessage,
  formInputStyle,
  formPrimaryButtonStyle,
} from '@/components/feedback/FormFeedback'

type GoalCreateFormProps = {
  disabled?: boolean
  onCreate: (title: string, description?: string) => Promise<void>
}

export function GoalCreateForm({ disabled = false, onCreate }: GoalCreateFormProps) {
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const trimmed = title.trim()
    if (!trimmed) {
      setError('Title is required')
      return
    }

    setSubmitting(true)
    setError(null)
    setSuccess(null)
    try {
      await onCreate(trimmed, description.trim() || undefined)
      setTitle('')
      setDescription('')
      setSuccess('Goal created. It now appears in your portfolio list above.')
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Failed to create goal')
    } finally {
      setSubmitting(false)
    }
  }

  const isDisabled = disabled || submitting

  return (
    <form onSubmit={(event) => void handleSubmit(event)} style={{ display: 'grid', gap: 12 }}>
      <label style={{ fontSize: 14 }}>
        Title
        <input
          type="text"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Graduate College"
          style={formInputStyle}
          disabled={isDisabled}
        />
      </label>
      <label style={{ fontSize: 14 }}>
        Description <span style={{ color: 'var(--muted-foreground)' }}>(optional)</span>
        <textarea
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder="Why this matters to you"
          rows={2}
          style={{ ...formInputStyle, resize: 'vertical' as const }}
          disabled={isDisabled}
        />
      </label>
      <FormErrorMessage message={error} />
      <FormSuccessMessage message={success} />
      <button
        type="submit"
        disabled={isDisabled}
        style={{ ...formPrimaryButtonStyle(isDisabled), justifySelf: 'start' }}
      >
        {submitting ? 'Creating…' : 'Create goal'}
      </button>
    </form>
  )
}
