import { useState, useEffect, useRef } from 'react'
import { useAuth } from '../hooks/useAuth'
import { useToast } from '../hooks/useToast'
import { RichTextEditor } from '../components/Editor/RichTextEditor'
import { supabase } from '../lib/supabase'

export function AdminPage() {
  const { user } = useAuth()
  const { addToast } = useToast()
  const [scripts, setScripts] = useState([])
  const [handlers, setHandlers] = useState([])
  const [options, setOptions] = useState([])
  const [loading, setLoading] = useState(true)
  const [editingScript, setEditingScript] = useState(null)
  const [editingHandler, setEditingHandler] = useState(null)
  const [editingOption, setEditingOption] = useState(null)
  const [selectedStepForOptions, setSelectedStepForOptions] = useState(null)
  const [creatingOption, setCreatingOption] = useState(false)
  const [creatingScript, setCreatingScript] = useState(false)
  const [activeTab, setActiveTab] = useState('scripts')

  // Narration settings
  const [narrationVoice, setNarrationVoice] = useState(() => {
    return localStorage.getItem('narrationVoice') || ''
  })
  const [speakingScriptId, setSpeakingScriptId] = useState(null)
  const audioRef = useRef(null)
  const [availableVoices, setAvailableVoices] = useState([])

  useEffect(() => {
    loadData()
    loadVoices()
  }, [])

  const loadVoices = async () => {
    try {
      const response = await fetch(
        'https://api.elevenlabs.io/v1/voices',
        {
          headers: {
            'xi-api-key': import.meta.env.VITE_ELEVENLABS_API_KEY,
          },
        }
      )
      if (response.ok) {
        const data = await response.json()
        setAvailableVoices(data.voices || [])
      }
    } catch (error) {
      console.error('Error loading voices:', error)
      addToast('Failed to load voices', 'error')
    }
  }


  const speakText = async (text, scriptId) => {
    // Stop if this script is currently playing
    if (audioRef.current && speakingScriptId === scriptId) {
      audioRef.current.pause()
      audioRef.current = null
      setSpeakingScriptId(null)
      return
    }

    if (!narrationVoice) {
      addToast('Please select a voice first', 'warning')
      return
    }

    setSpeakingScriptId(scriptId)

    try {
      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${narrationVoice}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': import.meta.env.VITE_ELEVENLABS_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text,
            model_id: 'eleven_monolingual_v1',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        }
      )

      if (response.status === 402) {
        addToast('ElevenLabs: Out of credits. Add payment method.', 'error')
        setSpeakingScriptId(null)
        return
      }

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`)
      }

      const audioBlob = await response.blob()
      const audioUrl = URL.createObjectURL(audioBlob)
      const audio = new Audio(audioUrl)
      audioRef.current = audio

      audio.onended = () => {
        setSpeakingScriptId(null)
        URL.revokeObjectURL(audioUrl)
        audioRef.current = null
      }
      audio.onerror = () => {
        setSpeakingScriptId(null)
        audioRef.current = null
      }
      audio.play()
    } catch (error) {
      console.error('TTS Error:', error)
      setSpeakingScriptId(null)
      addToast('Error: ' + error.message, 'error')
    }
  }

  const loadData = async () => {
    try {
      setLoading(true)
      const [scriptsRes, handlersRes, optionsRes] = await Promise.all([
        supabase.from('call_scripts').select('*').order('step_number'),
        supabase.from('resistance_handlers').select('*').order('id'),
        supabase.from('step_options').select('*').order('step_id, display_order'),
      ])

      if (scriptsRes.data) setScripts(scriptsRes.data)
      if (handlersRes.data) setHandlers(handlersRes.data)
      if (optionsRes.data) setOptions(optionsRes.data)
    } catch (err) {
      console.error('Error loading data:', err)
    } finally {
      setLoading(false)
    }
  }

  const loadOptionsForStep = async (stepId) => {
    try {
      const { data } = await supabase
        .from('step_options')
        .select('*')
        .eq('step_id', stepId)
        .order('display_order')

      if (data) setOptions(data)
      setSelectedStepForOptions(stepId)
    } catch (err) {
      console.error('Error loading options:', err)
    }
  }

  const updateOption = async (option) => {
    try {
      const { error } = await supabase
        .from('step_options')
        .update({
          option_label: option.option_label,
          option_content: option.option_content,
          next_step_id: option.next_step_id,
        })
        .eq('id', option.id)

      if (error) throw error

      setOptions(options.map(o => o.id === option.id ? option : o))
      setEditingOption(null)
      addToast('Option updated!', 'success')
    } catch (err) {
      console.error('Error updating option:', err)
      addToast('Error updating option', 'error')
    }
  }

  const createOption = async (newOption) => {
    try {
      const { error } = await supabase
        .from('step_options')
        .insert({
          step_id: newOption.step_id,
          option_label: newOption.option_label,
          option_content: newOption.option_content,
          next_step_id: newOption.next_step_id,
          display_order: (options.filter(o => o.step_id === newOption.step_id).length),
        })

      if (error) throw error

      setCreatingOption(false)
      await loadOptionsForStep(newOption.step_id)
      addToast('Option created!', 'success')
    } catch (err) {
      console.error('Error creating option:', err)
      addToast('Error creating option', 'error')
    }
  }

  const updateScript = async (script) => {
    try {
      const { error } = await supabase
        .from('call_scripts')
        .update({
          step_title: script.step_title,
          goal: script.goal,
          script_text: script.script_text,
          delivery_tip: script.delivery_tip,
          timer_seconds_min: script.timer_seconds_min,
          timer_seconds_max: script.timer_seconds_max,
          path_a_content: script.path_a_content,
          path_b_content: script.path_b_content,
          next_step_id: script.next_step_id,
        })
        .eq('id', script.id)

      if (error) throw error

      setScripts(scripts.map(s => s.id === script.id ? script : s))
      setEditingScript(null)
      addToast('Script updated!', 'success')
    } catch (err) {
      console.error('Error updating script:', err)
      addToast('Error updating script', 'error')
    }
  }

  const updateHandler = async (handler) => {
    try {
      const { error } = await supabase
        .from('resistance_handlers')
        .update({
          title: handler.title,
          response_text: handler.response_text,
        })
        .eq('id', handler.id)

      if (error) throw error

      setHandlers(handlers.map(h => h.id === handler.id ? handler : h))
      setEditingHandler(null)
      addToast('Handler updated!', 'success')
    } catch (err) {
      console.error('Error updating handler:', err)
      addToast('Error updating handler', 'error')
    }
  }

  const createScript = async (newScript) => {
    try {
      const { error } = await supabase
        .from('call_scripts')
        .insert({
          step_number: newScript.step_number,
          step_title: newScript.step_title,
          goal: newScript.goal,
          script_text: newScript.script_text,
          delivery_tip: newScript.delivery_tip,
          timer_seconds_min: newScript.timer_seconds_min,
          timer_seconds_max: newScript.timer_seconds_max,
          path_a_content: newScript.path_a_content || null,
          path_b_content: newScript.path_b_content || null,
        })

      if (error) throw error

      setCreatingScript(false)
      await loadData()
      addToast('Step created!', 'success')
    } catch (err) {
      console.error('Error creating script:', err)
      addToast('Error creating script', 'error')
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <h1 className="text-3xl font-bold text-gray-900">Admin Panel</h1>
          <p className="text-sm text-gray-600 mt-1">Edit call scripts, tips, and resistance handlers</p>
        </div>
      </div>

      {/* Narration Settings */}
      <div className="bg-blue-50 border-b border-blue-200">
        <div className="max-w-7xl mx-auto px-4 py-6 sm:px-6 lg:px-8">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">🔊 Select Narration Voice</h2>
          <div className="flex gap-4 items-center">
            <select
              value={narrationVoice}
              onChange={(e) => {
                setNarrationVoice(e.target.value)
                localStorage.setItem('narrationVoice', e.target.value)
              }}
              className="px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- Choose a voice --</option>
              {availableVoices.map(voice => (
                <option key={voice.voice_id} value={voice.voice_id}>
                  {voice.name}
                </option>
              ))}
            </select>
            {availableVoices.length === 0 && (
              <p className="text-sm text-gray-600">Loading voices...</p>
            )}
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
        {/* Tabs */}
        <div className="flex gap-4 mb-8 border-b border-gray-200">
          <button
            onClick={() => setActiveTab('scripts')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'scripts'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Call Scripts (7)
          </button>
          <button
            onClick={() => setActiveTab('options')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'options'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Step Options 🌳
          </button>
          <button
            onClick={() => setActiveTab('handlers')}
            className={`px-4 py-3 font-medium transition-colors ${
              activeTab === 'handlers'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-600 hover:text-gray-900'
            }`}
          >
            Resistance Handlers (3)
          </button>
        </div>

        {/* Scripts Tab */}
        {activeTab === 'scripts' && (
          <div className="space-y-4">
            <div className="flex justify-end mb-4">
              <button
                onClick={() => setCreatingScript(true)}
                className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-medium"
              >
                + Create New Step
              </button>
            </div>
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : (
              scripts.map(script => (
                <div
                  key={script.id}
                  className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900">
                        Step {script.step_number}: {script.step_title}
                      </h3>
                      <p className="text-sm text-gray-600 mt-1">{script.goal}</p>
                      <p className="text-xs text-gray-500 mt-2">
                        Timer: {script.timer_seconds_min}–{script.timer_seconds_max}s
                      </p>
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={() => speakText(script.script_text, script.id)}
                        className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                          speakingScriptId === script.id
                            ? 'bg-red-500 text-white hover:bg-red-600'
                            : 'bg-purple-500 text-white hover:bg-purple-600'
                        }`}
                        title="Play narration"
                      >
                        {speakingScriptId === script.id ? '⏹️' : '🔊'}
                      </button>
                      <button
                        onClick={() => setEditingScript(script)}
                        className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium"
                      >
                        Edit
                      </button>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {/* Options Tab */}
        {activeTab === 'options' && (
          <div className="space-y-6">
            {/* Step selector */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">
                Select a step to manage its decision options:
              </label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {scripts.map(script => (
                  <button
                    key={script.id}
                    onClick={() => loadOptionsForStep(script.id)}
                    className={`px-4 py-2 rounded-lg font-medium transition-colors ${
                      selectedStepForOptions === script.id
                        ? 'bg-blue-500 text-white'
                        : 'bg-gray-100 text-gray-900 hover:bg-gray-200'
                    }`}
                  >
                    Step {script.step_number}
                  </button>
                ))}
              </div>
            </div>

            {/* Options for selected step */}
            {selectedStepForOptions && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-semibold text-gray-900">
                      Options for Step {scripts.find(s => s.id === selectedStepForOptions)?.step_number}: {scripts.find(s => s.id === selectedStepForOptions)?.step_title}
                    </h3>
                    <p className="text-sm text-gray-600 mt-1">
                      {scripts.find(s => s.id === selectedStepForOptions)?.goal}
                    </p>
                  </div>
                  <button
                    onClick={() => setCreatingOption(true)}
                    className="px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 font-medium"
                  >
                    + Add Option
                  </button>
                </div>
                {options.length === 0 ? (
                  <div className="bg-gray-50 rounded-lg border-2 border-dashed border-gray-300 p-8 text-center">
                    <p className="text-gray-600 mb-4">No decision options yet for this step.</p>
                    <p className="text-sm text-gray-500">Create one to add branching logic at this step.</p>
                  </div>
                ) : (
                  options.map(option => (
                    <div
                      key={option.id}
                      className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between">
                        <div className="flex-1">
                          <p className="font-semibold text-gray-900">{option.option_label}</p>
                          <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                            {option.option_content}
                          </p>
                          <p className="text-xs text-gray-500 mt-2">
                            Routes to: <span className="font-semibold">Step {scripts.find(s => s.id === option.next_step_id)?.step_number || '—'}</span> {scripts.find(s => s.id === option.next_step_id)?.step_title && `(${scripts.find(s => s.id === option.next_step_id)?.step_title})`}
                          </p>
                        </div>
                        <button
                          onClick={() => setEditingOption(option)}
                          className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium"
                        >
                          Edit
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            )}
          </div>
        )}

        {/* Handlers Tab */}
        {activeTab === 'handlers' && (
          <div className="space-y-4">
            {loading ? (
              <div className="text-center py-8">Loading...</div>
            ) : (
              handlers.map(handler => (
                <div
                  key={handler.id}
                  className="bg-white rounded-lg border border-gray-200 p-6 hover:shadow-md transition-shadow"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex-1">
                      <h3 className="text-lg font-semibold text-gray-900">
                        {handler.title}
                      </h3>
                      <p className="text-sm text-gray-600 mt-2 line-clamp-2">
                        {handler.response_text}
                      </p>
                    </div>
                    <button
                      onClick={() => setEditingHandler(handler)}
                      className="px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 font-medium"
                    >
                      Edit
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* Edit Script Modal */}
      {editingScript && (
        <EditScriptModal
          script={editingScript}
          scripts={scripts}
          onSave={updateScript}
          onClose={() => setEditingScript(null)}
          addToast={addToast}
        />
      )}

      {/* Edit Handler Modal */}
      {editingHandler && (
        <EditHandlerModal
          handler={editingHandler}
          onSave={updateHandler}
          onClose={() => setEditingHandler(null)}
          addToast={addToast}
        />
      )}

      {/* Edit Option Modal */}
      {editingOption && (
        <EditOptionModal
          option={editingOption}
          scripts={scripts}
          onSave={updateOption}
          onClose={() => setEditingOption(null)}
          addToast={addToast}
        />
      )}

      {/* Create Option Modal */}
      {creatingOption && selectedStepForOptions && (
        <CreateOptionModal
          stepId={selectedStepForOptions}
          scripts={scripts}
          onCreate={createOption}
          onClose={() => setCreatingOption(false)}
          addToast={addToast}
        />
      )}

      {/* Create Script Modal */}
      {creatingScript && (
        <CreateScriptModal
          scripts={scripts}
          onCreate={createScript}
          onClose={() => setCreatingScript(false)}
          addToast={addToast}
        />
      )}
    </div>
  )
}

function EditScriptModal({ script, scripts, onSave, onClose, addToast }) {
  const [formData, setFormData] = useState(script)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.step_title.trim() || !formData.script_text.trim()) {
      addToast('Please fill in all required fields', 'warning')
      return
    }
    setSaving(true)
    await onSave(formData)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-2">
      <div className="bg-white rounded-lg flex flex-col" style={{ width: '90vw', height: '90vh', maxWidth: '1200px' }}>
        <div className="bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between flex-shrink-0">
          <h2 className="text-2xl font-bold">Edit Step {script.step_number}</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-3xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 overflow-y-auto flex-1">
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
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Delivery Tip
            </label>
            <input
              type="text"
              value={formData.delivery_tip || ''}
              onChange={(e) =>
                setFormData({ ...formData, delivery_tip: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timer Min (sec)
              </label>
              <input
                type="number"
                value={formData.timer_seconds_min}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    timer_seconds_min: parseInt(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timer Max (sec)
              </label>
              <input
                type="number"
                value={formData.timer_seconds_max}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    timer_seconds_max: parseInt(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>

          {script.step_number === 4 && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path A Content
                </label>
                <RichTextEditor
                  value={formData.path_a_content || ''}
                  onChange={(content) =>
                    setFormData({ ...formData, path_a_content: content })
                  }
                  placeholder="Enter Path A script..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path B Content
                </label>
                <RichTextEditor
                  value={formData.path_b_content || ''}
                  onChange={(content) =>
                    setFormData({ ...formData, path_b_content: content })
                  }
                  placeholder="Enter Path B script..."
                />
              </div>
            </>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Default Next Step (if no branching options)
            </label>
            <select
              value={formData.next_step_id || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  next_step_id: e.target.value ? parseInt(e.target.value) : null,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">None (End Call)</option>
              {scripts
                .filter((s) => s.id !== script.id)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    Step {s.step_number}: {s.step_title}
                  </option>
                ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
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

function EditHandlerModal({ handler, onSave, onClose, addToast }) {
  const [formData, setFormData] = useState(handler)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.title.trim() || !formData.response_text.trim()) {
      addToast('Please fill in all required fields', 'warning')
      return
    }
    setSaving(true)
    await onSave(formData)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Edit Resistance Handler</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Title
            </label>
            <input
              type="text"
              value={formData.title}
              onChange={(e) =>
                setFormData({ ...formData, title: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Response Text
            </label>
            <RichTextEditor
              value={formData.response_text}
              onChange={(content) =>
                setFormData({ ...formData, response_text: content })
              }
              placeholder="Enter response with formatting..."
            />
          </div>

          <div className="flex gap-3 pt-4">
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

function EditOptionModal({ option, scripts, onSave, onClose, addToast }) {
  const [formData, setFormData] = useState(option)
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.option_label.trim() || !formData.option_content.trim()) {
      addToast('Please fill in all required fields', 'warning')
      return
    }
    setSaving(true)
    await onSave(formData)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Edit Step Option</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Option Label (what user sees)
            </label>
            <input
              type="text"
              value={formData.option_label}
              onChange={(e) =>
                setFormData({ ...formData, option_label: e.target.value })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Option Content (script text for this path)
            </label>
            <RichTextEditor
              value={formData.option_content}
              onChange={(content) =>
                setFormData({ ...formData, option_content: content })
              }
              placeholder="Enter script content with formatting..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Next Step (where this option leads)
            </label>
            <select
              value={formData.next_step_id || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  next_step_id: e.target.value ? parseInt(e.target.value) : null,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="">-- End Call --</option>
              {scripts.map(script => (
                <option key={script.id} value={script.id}>
                  Step {script.step_number}: {script.step_title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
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

function CreateOptionModal({ stepId, scripts, onCreate, onClose, addToast }) {
  const [formData, setFormData] = useState({
    option_label: '',
    option_content: '',
    next_step_id: null,
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.option_label.trim()) {
      addToast('Please enter an option label', 'warning')
      return
    }
    setSaving(true)
    await onCreate({
      step_id: stepId,
      ...formData,
    })
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Create New Option</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Option Label (what user sees)
            </label>
            <input
              type="text"
              value={formData.option_label}
              onChange={(e) =>
                setFormData({ ...formData, option_label: e.target.value })
              }
              placeholder="e.g., They said yes"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Option Content (script text for this choice)
            </label>
            <RichTextEditor
              value={formData.option_content}
              onChange={(content) =>
                setFormData({ ...formData, option_content: content })
              }
              placeholder="Enter the script text that will show when this option is selected..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Next Step (where this option leads)
            </label>
            <select
              value={formData.next_step_id || ''}
              onChange={(e) =>
                setFormData({
                  ...formData,
                  next_step_id: e.target.value ? parseInt(e.target.value) : null,
                })
              }
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            >
              <option value="">-- End Call --</option>
              {scripts.map(script => (
                <option key={script.id} value={script.id}>
                  Step {script.step_number}: {script.step_title}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 font-medium"
            >
              {saving ? 'Creating...' : 'Create Option'}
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

function CreateScriptModal({ scripts, onCreate, onClose, addToast }) {
  const maxStepNumber = scripts.length > 0 ? Math.max(...scripts.map(s => s.step_number)) : 0
  const [formData, setFormData] = useState({
    step_number: maxStepNumber + 1,
    step_title: '',
    goal: '',
    script_text: '',
    delivery_tip: '',
    timer_seconds_min: 30,
    timer_seconds_max: 60,
    path_a_content: '',
    path_b_content: '',
  })
  const [saving, setSaving] = useState(false)

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!formData.step_title.trim() || !formData.script_text.trim()) {
      addToast('Please enter step title and script text', 'warning')
      return
    }
    setSaving(true)
    await onCreate(formData)
    setSaving(false)
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto">
        <div className="sticky top-0 bg-white border-b border-gray-200 px-6 py-4 flex items-center justify-between">
          <h2 className="text-xl font-bold">Create New Step</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-2xl"
          >
            ×
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Step Number
              </label>
              <input
                type="number"
                value={formData.step_number}
                onChange={(e) =>
                  setFormData({ ...formData, step_number: parseInt(e.target.value) })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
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
                placeholder="e.g., Introduction"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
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
              placeholder="e.g., Build rapport and context"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              Script Text
            </label>
            <RichTextEditor
              value={formData.script_text}
              onChange={(content) =>
                setFormData({ ...formData, script_text: content })
              }
              placeholder="Enter the script content for this step with formatting..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              Delivery Tip
            </label>
            <input
              type="text"
              value={formData.delivery_tip}
              onChange={(e) =>
                setFormData({ ...formData, delivery_tip: e.target.value })
              }
              placeholder="e.g., Speak confidently"
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timer Min (sec)
              </label>
              <input
                type="number"
                value={formData.timer_seconds_min}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    timer_seconds_min: parseInt(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                Timer Max (sec)
              </label>
              <input
                type="number"
                value={formData.timer_seconds_max}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    timer_seconds_max: parseInt(e.target.value),
                  })
                }
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              />
            </div>
          </div>

          {formData.step_number === 4 && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path A Content (optional)
                </label>
                <RichTextEditor
                  value={formData.path_a_content}
                  onChange={(content) =>
                    setFormData({ ...formData, path_a_content: content })
                  }
                  placeholder="Script content for Path A..."
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Path B Content (optional)
                </label>
                <RichTextEditor
                  value={formData.path_b_content}
                  onChange={(content) =>
                    setFormData({ ...formData, path_b_content: content })
                  }
                  placeholder="Script content for Path B..."
                />
              </div>
            </>
          )}

          <div className="flex gap-3 pt-4">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 disabled:opacity-50 font-medium"
            >
              {saving ? 'Creating...' : 'Create Step'}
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
