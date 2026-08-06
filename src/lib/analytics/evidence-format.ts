export type EvidenceItem = {
  label: string
  value: string
}

/** Scan-friendly bullet text — avoids redundant "Label: label value" phrasing. */
export function formatEvidenceBullet(item: EvidenceItem): string {
  const label = item.label.trim()
  const value = item.value.trim()

  if (!value) {
    return label
  }
  if (!label) {
    return value
  }

  const lowerValue = value.toLowerCase()
  const lowerLabel = label.toLowerCase()

  if (lowerValue.startsWith(lowerLabel)) {
    return value
  }
  if (lowerLabel === 'confidence') {
    return `Confidence: ${value}`
  }

  return `${label} ${value}`
}
