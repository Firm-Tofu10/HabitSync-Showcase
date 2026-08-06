'use client'

import { formSuccessStyle, formErrorStyle } from '@/components/feedback/FormFeedback'

export function LogSuccessMessage({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p style={formSuccessStyle} role="status">
      {message}
    </p>
  )
}

export function LogErrorMessage({ message }: { message: string | null }) {
  if (!message) {
    return null
  }

  return (
    <p style={formErrorStyle} role="alert">
      {message}
    </p>
  )
}
