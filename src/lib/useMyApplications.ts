import { useCallback, useEffect, useState } from 'react'
import { supabase } from './supabase'
import { useAuth } from './auth'
import type { MyApplication } from './types'

export function useMyApplications() {
  const { session, profile } = useAuth()
  const [apps, setApps] = useState<MyApplication[] | null>(null)
  const [error, setError] = useState(false)
  const load = useCallback(async () => {
    if (!session || profile?.role !== 'candidato') { setApps([]); return }
    const { data, error } = await supabase.rpc('my_applications')
    setError(!!error)
    setApps((data as MyApplication[]) ?? [])
  }, [session, profile?.role])
  useEffect(() => { load() }, [load])
  return { apps, error, reload: load }
}
