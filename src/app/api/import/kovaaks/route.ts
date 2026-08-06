import { NextResponse } from 'next/server'

import { kovaaksImportAdapter } from '@/lib/import/adapters/kovaaks/adapter'
import { parseImportFormData, resolveImportHttpStatus } from '@/lib/import/import-http'
import { importFiles } from '@/lib/import/import-service'
import { requireAuthenticatedUser } from '@/lib/supabase/server'

export async function POST(request: Request) {
  try {
    const auth = await requireAuthenticatedUser(request)
    if (!auth.ok) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
    }

    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return NextResponse.json(
        { error: 'Invalid multipart form data' },
        { status: 400 }
      )
    }

    const parsedForm = await parseImportFormData(formData)
    if (!parsedForm.ok) {
      return NextResponse.json({ error: parsedForm.error }, { status: 400 })
    }

    const result = await importFiles({
      supabase: auth.supabase,
      userId: auth.user.id,
      habitId: parsedForm.habitId,
      adapter: kovaaksImportAdapter,
      files: parsedForm.files,
      performedDate: parsedForm.performedDate,
      calendarTodayDateKey: parsedForm.calendarTodayDateKey,
      referenceDate: parsedForm.referenceDate,
    })

    const status = resolveImportHttpStatus(result)
    return NextResponse.json(result, { status })
  } catch {
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
