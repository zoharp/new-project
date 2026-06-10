import { useEffect, useState } from 'react'
import { useNavigate, useParams, useSearchParams } from 'react-router-dom'
import { useAuth } from '../../hooks/useAuth'
import { useCall } from '../../hooks/useCall'
import { useScripts } from '../../hooks/useScripts'
import { useToast } from '../../hooks/useToast'
import { ScriptDisplay } from './ScriptDisplay'
import { Drawer } from './Drawer'
import { RichTextEditor } from '../Editor/RichTextEditor'
import { supabase } from '../../lib/supabase'

export function CallScreen() {
  const { callId } = useParams()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { addToast } = useToast()
  const { call, fetchCall, updateCall } = useCall()
  const { scripts, handlers, getScriptByStep, refreshScripts } = useScripts()
  const initialStep = parseInt(searchParams.get('step')) || 1
  const [currentStep, setCurrentStep] = useState(initialStep)
  const [showDrawer, showDrawerTab] = useState(null)
  const [editingScript, setEditingScript] = useState(null)
  const [callStartedAt] = useState(new Date())

  useEffect(() => {
    if (callId && user) {
      fetchCall(callId)
    }
  }, [callId, user])

  // Update currentStep when URL changes
  useEffect(() => {
    const stepFromUrl = parseInt(searchParams.get('step')) || 1
    setCurrentStep(stepFromUrl)
  }, [searchParams])

  // Ensure component re-renders when scripts update (for real-time changes)
  useEffect(() => {
    // This effect exists only to create a dependency on scripts
    // so the component re-renders when scripts change
  }, [scripts])

  const script = getScriptByStep(currentStep)
  const prevScript = currentStep > 1 ? getScriptByStep(currentStep - 1) : null
  const nextScript = currentStep < 7 ? getScriptByStep(currentStep + 1) : null

  const handleNext = () => {
    if (currentStep === 7) {
      navigate(`/call/${callId}/capture`)
    } else if (currentStep === 3) {
      // Step 3 → Show branching screen (legacy: Step 4 Path A/B)
      navigate(`/call/${callId}/branch`)
    } else {
      // Use next_step_id from database
      const nextStepId = script?.next_step_id
      if (nextStepId) {
        const nextScript = scripts.find(s => s.id === nextStepId)
        if (nextScript) {
          setCurrentStep(nextScript.step_number)
        }
      }
    }
  }

  const handleBack = () => {
    if (currentStep > 1) {
      setCurrentStep(currentStep - 1)
    }
  }

  const handleEndCall = () => {
    navigate(`/call/${callId}/capture`)
  }

  const saveEditedScript = async (updatedScript) => {
    try {
      const { error } = await supabase
        .from('call_scripts')
        .update({
          step_title: updatedScript.step_title,
          goal: updatedScript.goal,
          script_text: updatedScript.script_text,
          delivery_tip: updatedScript.delivery_tip,
          timer_seconds_min: updatedScript.timer_seconds_min,
          timer_seconds_max: updatedScript.timer_seconds_max,
          path_a_content: updatedScript.path_a_content,
          path_b_content: updatedScript.path_b_content,
        })
        .eq('id', updatedScript.id)

      if (error) throw error

      await refreshScripts()
      setEditingScript(null)
      addToast('Script updated!', 'success')
    } catch (err) {
      console.error('Error saving script:', err)
      addToast('Error saving script', 'error')
    }
  }

  if (!script) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-center">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-500 mx-auto mb-4"></div>
          <p className="text-gray-600">Loading script...</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-50">

      {/* Main Layout with Side Context */}
      <div className="flex gap-6 max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Left Sidebar - Previous & Next Steps */}
        <div className="hidden lg:block w-72 flex-shrink-0 space-y-6">
          {/* Previous Step */}
          <div className={`${prevScript ? 'opacity-100' : 'opacity-40'}`}>
            <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">← Previous</p>
            {prevScript ? (
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200 max-h-96 overflow-y-auto">
                <p className="font-bold text-sm text-gray-900 mb-2">Step {currentStep - 1}</p>
                <p className="text-xs font-semibold text-gray-700 mb-3">{prevScript.step_title}</p>
                <p className="text-xs text-gray-700 leading-relaxed">{prevScript.script_text}</p>
              </div>
            ) : (
              <div className="p-4 bg-gray-50 rounded-lg border border-gray-200">
                <p className="text-xs text-gray-500 italic">Start of call</p>
              </div>
            )}
          </div>

          {/* Next Step */}
          <div className={`${nextScript ? 'opacity-100' : 'opacity-40'}`}>
            <p className="text-xs font-semibold text-blue-600 uppercase tracking-wider mb-3">Next Step →</p>
            {nextScript ? (
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200 max-h-96 overflow-y-auto">
                <p className="font-bold text-sm text-gray-900 mb-2">Step {currentStep + 1}</p>
                <p className="text-xs font-semibold text-gray-700 mb-3">{nextScript.step_title}</p>
                <p className="text-xs text-gray-700 leading-relaxed">{nextScript.script_text}</p>
              </div>
            ) : (
              <div className="p-4 bg-blue-50 rounded-lg border border-blue-200">
                <p className="text-xs text-gray-600 italic">Post-call capture form</p>
              </div>
            )}
          </div>
        </div>

        {/* Main Content */}
        <div className="flex-1 min-w-0">
          <ScriptDisplay script={script} stepNumber={currentStep} call={call} />

          {/* Footer Controls */}
          <div className="mt-12 space-y-6">
          {/* Icon Buttons */}
          <div className="flex gap-3 justify-center">
            <button
              onClick={() => setEditingScript(script)}
              className="p-3 bg-green-100 text-green-600 rounded-lg hover:bg-green-200 transition-colors"
              title="Edit this step"
            >
              <span className="text-xl">✏️</span>
            </button>
            <button
              onClick={() => showDrawerTab(showDrawerTab === 'help' ? null : 'help')}
              className="p-3 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors"
              title="Help / SOS"
            >
              <span className="text-xl">❓</span>
            </button>
            <button
              onClick={() => showDrawerTab(showDrawerTab === 'handlers' ? null : 'handlers')}
              className="p-3 bg-blue-100 text-blue-600 rounded-lg hover:bg-blue-200 transition-colors"
              title="Resistance Handlers"
            >
              <span className="text-xl">🛡️</span>
            </button>
          </div>

          {/* Navigation Buttons */}
          <div className="flex gap-3 justify-center">
            <button
              onClick={handleBack}
              disabled={currentStep === 1}
              className="px-6 py-2 bg-gray-300 text-gray-900 rounded-lg hover:bg-gray-400 disabled:opacity-50 disabled:cursor-not-allowed font-medium"
            >
              ← Back
            </button>

            {currentStep === 7 ? (
              <button
                onClick={handleEndCall}
                className="px-6 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 font-medium"
              >
                End Call
              </button>
            ) : (
              <button
                onClick={handleNext}
                className="px-6 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium"
              >
                Next Step →
              </button>
            )}
          </div>
        </div>
        </div>
      </div>

      {/* Drawer Sidebar */}
      {showDrawer && (
        <Drawer
          tab={showDrawerTab}
          script={script}
          handlers={handlers}
          onClose={() => showDrawerTab(null)}
        />
      )}

      {/* Edit Script Modal */}
      {editingScript && (
        <EditScriptModal
          script={editingScript}
          onSave={saveEditedScript}
          onClose={() => setEditingScript(null)}
        />
      )}
    </div>
  )
}

function EditScriptModal({ script, onSave, onClose }) {
  const [formData, setFormData] = useState(script)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)
    await onSave(formData)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-3xl w-full max-h-[90vh] flex flex-col">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Edit Step {script.step_number}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Step Title
            </label>
            <input
              type="text"
              value={formData.step_title}
              onChange={(e) =>
                setFormData({ ...formData, step_title: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Goal
            </label>
            <input
              type="text"
              value={formData.goal}
              onChange={(e) =>
                setFormData({ ...formData, goal: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          {script.step_number === 4 ? (
            <>
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-2">
                <p className="text-sm text-blue-800">
                  Step 4 is a branching step. Edit the content for each path below.
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path A: Named System
                </label>
                <RichTextEditor
                  value={formData.path_a_content}
                  onChange={(content) =>
                    setFormData({ ...formData, path_a_content: content })
                  }
                  placeholder="Script for prospects using a named system (TrackWise, Arena, etc.)..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path B: Manual / Paper / Excel
                </label>
                <RichTextEditor
                  value={formData.path_b_content}
                  onChange={(content) =>
                    setFormData({ ...formData, path_b_content: content })
                  }
                  placeholder="Script for prospects using manual processes, spreadsheets, or paper..."
                />
              </div>
            </>
          ) : (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Script Text
                </label>
                <RichTextEditor
                  value={formData.script_text}
                  onChange={(content) =>
                    setFormData({ ...formData, script_text: content })
                  }
                  placeholder="Enter script with formatting..."
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Delivery Tip
                </label>
                <RichTextEditor
                  value={formData.delivery_tip}
                  onChange={(content) =>
                    setFormData({ ...formData, delivery_tip: content })
                  }
                  placeholder="Enter delivery tips..."
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Min Timer (seconds)
                  </label>
                  <input
                    type="number"
                    value={formData.timer_seconds_min || 0}
                    onChange={(e) =>
                      setFormData({ ...formData, timer_seconds_min: parseInt(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    Max Timer (seconds)
                  </label>
                  <input
                    type="number"
                    value={formData.timer_seconds_max || 0}
                    onChange={(e) =>
                      setFormData({ ...formData, timer_seconds_max: parseInt(e.target.value) })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </>
          )}

          <div className="flex gap-3 pt-4 sticky bottom-0 bg-white border-t border-gray-200 -mx-6 px-6 py-4">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 font-medium"
            >
              {saving ? 'Saving...' : 'Save Changes'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-gray-300 text-gray-900 rounded-lg hover:bg-gray-400 font-medium"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}
