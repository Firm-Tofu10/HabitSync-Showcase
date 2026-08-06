import { createServerClient } from '@supabase/ssr'
import { createClient, type User } from '@supabase/supabase-js'
import { cookies } from 'next/headers'

import type { Database } from '@/lib/database.types'

type SupabaseServerClient = ReturnType<typeof createClient<Database>>

function getSupabaseEnv(): { url: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY

  if (!url || !anonKey) {
    throw new Error('Missing Supabase environment variables')
  }

  return { url, anonKey }
}

function extractBearerToken(request?: Request): string | null {
  const authHeader = request?.headers.get('authorization')
  if (!authHeader?.startsWith('Bearer ')) {
    return null
  }

  const token = authHeader.slice('Bearer '.length).trim()
  return token || null
}

/**
 * Server-side Supabase client scoped to the current request.
 * Uses Authorization bearer token when present, otherwise cookie session.
 */
export async function createServerSupabaseClient(
  request?: Request
): Promise<SupabaseServerClient> {
  const { url, anonKey } = getSupabaseEnv()
  const bearerToken = extractBearerToken(request)

  if (bearerToken) {
    return createClient<Database>(url, anonKey, {
      global: {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
      auth: {
        persistSession: false,
        autoRefreshToken: false,
      },
    })
  }

  const cookieStore = await cookies()

  return createServerClient<Database>(url, anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll()
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(name, value, options)
          })
        } catch {
          // Cookie writes can fail outside Route Handlers; reads still work.
        }
      },
    },
  })
}

export type AuthenticatedSupabaseContext =
  | {
      ok: true
      supabase: SupabaseServerClient
      user: User
    }
  | {
      ok: false
      status: 401
    }

/** Require an authenticated Supabase user for API routes. */
export async function requireAuthenticatedUser(
  request?: Request
): Promise<AuthenticatedSupabaseContext> {
  const supabase = await createServerSupabaseClient(request)
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser()

  if (error || !user) {
    return { ok: false, status: 401 }
  }

  return { ok: true, supabase, user }
}
