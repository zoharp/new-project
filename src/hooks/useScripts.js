import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export function useScripts() {
  const [scripts, setScripts] = useState([])
  const [handlers, setHandlers] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  useEffect(() => {
    const loadData = async () => {
      try {
        setLoading(true)

        const { data: scriptsData, error: scriptsError } = await supabase
          .from('call_scripts')
          .select('*')
          .order('step_number', { ascending: true })

        if (scriptsError) throw scriptsError

        const { data: handlersData, error: handlersError } = await supabase
          .from('resistance_handlers')
          .select('*')

        if (handlersError) throw handlersError

        setScripts(scriptsData || [])
        setHandlers(handlersData || [])
      } catch (err) {
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    loadData()

    // Subscribe to real-time updates on call_scripts
    const scriptsSubscription = supabase
      .channel('call_scripts_changes')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'call_scripts' },
        async (payload) => {
          try {
            // Reload scripts to get fresh data whenever any script changes
            const { data: scriptsData, error: scriptsError } = await supabase
              .from('call_scripts')
              .select('*')
              .order('step_number', { ascending: true })

            if (!scriptsError && scriptsData) {
              setScripts(scriptsData)
            }
          } catch (err) {
            console.error('Error updating scripts from real-time subscription:', err)
          }
        }
      )
      .subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          console.log('Real-time subscription established for call_scripts')
        }
      })

    return () => {
      supabase.removeChannel(scriptsSubscription)
    }
  }, [])

  const getScriptByStep = (stepNumber) => {
    return scripts.find(s => s.step_number === stepNumber)
  }

  const refreshScripts = async () => {
    try {
      const { data: scriptsData, error: scriptsError } = await supabase
        .from('call_scripts')
        .select('*')
        .order('step_number', { ascending: true })

      if (scriptsError) throw scriptsError
      setScripts(scriptsData || [])
    } catch (err) {
      console.error('Error refreshing scripts:', err)
    }
  }

  return {
    scripts,
    handlers,
    loading,
    error,
    getScriptByStep,
    refreshScripts,
  }
}
