import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { useCall } from '../../hooks/useCall'
import { supabase } from '../../lib/supabase'

export function DecisionScreen() {
  const { callId } = useParams()
  const navigate = useNavigate()
  const { call, updateCall } = useCall()
  const [options, setOptions] = useState([])
  const [currentStep, setCurrentStep] = useState(null)
  const [loading, setLoading] = useState(true)
  const [selectedLoading, setSelectedLoading] = useState(false)

  // Load current step from URL or call record
  React.useEffect(() => {
    loadDecisionStep()
  }, [callId])

  const loadDecisionStep = async () => {
    try {
      setLoading(true)

      // Get current call to find which step we're on
      const { data: callData } = await supabase
        .from('calls')
        .select('*')
        .eq('id', callId)
        .single()

      if (callData) {
        // Determine which step to show options for
        // For now, assume we're at step 4 on first decision
        // Later this would be smarter based on call flow
        const stepToShowOptionsFor = 4

        // Load options for this step
        const { data: optionsData } = await supabase
          .from('step_options')
          .select('*')
          .eq('step_id', stepToShowOptionsFor)
          .order('display_order')

        setCurrentStep(stepToShowOptionsFor)
        setOptions(optionsData || [])
      }
    } catch (err) {
      console.error('Error loading decision step:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleSelectOption = async (option) => {
    try {
      setSelectedLoading(true)

      // Save which option was selected
      await updateCall(callId, {
        path_taken: null, // Clear old path system
        system_named: null,
      })

      // Navigate to next step, or show summary if no next step
      if (option.next_step_id) {
        navigate(`/call/${callId}?step=${option.next_step_id}`)
      } else {
        // End of decision tree - go to post-call
        navigate(`/call/${callId}/capture`)
      }
    } catch (err) {
      console.error('Error selecting option:', err)
    } finally {
      setSelectedLoading(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading options...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-50 to-indigo-100 flex items-center justify-center px-4">
      <div className="w-full max-w-2xl bg-white rounded-lg shadow-lg p-8 space-y-8">
        <div className="text-center">
          <h1 className="text-3xl font-bold text-gray-900 mb-2">
            Step {currentStep}: Decision Point
          </h1>
          <p className="text-gray-600">
            What is the prospect's situation?
          </p>
        </div>

        {/* Options */}
        <div className="space-y-4">
          {options.map((option) => (
            <button
              key={option.id}
              onClick={() => handleSelectOption(option)}
              disabled={selectedLoading}
              className="w-full p-6 text-left bg-blue-50 border-2 border-blue-300 rounded-lg hover:bg-blue-100 hover:border-blue-500 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <p className="font-semibold text-blue-900 text-lg">
                {option.option_label}
              </p>
              <p className="text-sm text-blue-700 mt-2 line-clamp-2">
                {option.option_content}
              </p>
            </button>
          ))}
        </div>

        {options.length === 0 && (
          <div className="text-center py-8 text-gray-500">
            <p>No options configured for this step</p>
          </div>
        )}
      </div>
    </div>
  )
}
