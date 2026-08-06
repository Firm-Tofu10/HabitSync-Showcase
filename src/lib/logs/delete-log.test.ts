import { describe, expect, it, vi } from 'vitest'

import { deleteLogById } from './delete-log'

describe('deleteLogById', () => {
  it('deletes the logs row by id', async () => {
    const eq = vi.fn().mockResolvedValue({ error: null })
    const deleteFn = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ delete: deleteFn }))

    await deleteLogById({ from } as never, 'log-1')

    expect(from).toHaveBeenCalledWith('logs')
    expect(deleteFn).toHaveBeenCalled()
    expect(eq).toHaveBeenCalledWith('id', 'log-1')
  })

  it('throws when supabase returns an error', async () => {
    const eq = vi.fn().mockResolvedValue({ error: { message: 'denied' } })
    const deleteFn = vi.fn(() => ({ eq }))
    const from = vi.fn(() => ({ delete: deleteFn }))

    await expect(deleteLogById({ from } as never, 'log-1')).rejects.toThrow(
      'Failed to delete log log-1: denied'
    )
  })
})
