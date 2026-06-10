import { useState, useRef } from 'react'

export function ScriptDisplay({ script, stepNumber, call }) {
  const [speaking, setSpeaking] = useState(false)
  const audioRef = useRef(null)

  if (!script) {
    return <div className="text-center py-8 text-gray-500">Loading script...</div>
  }

  // For Step 4, show Path A or B content based on which path was taken
  let displayText = script.script_text
  let pathLabel = null

  if (stepNumber === 4 && call?.path_taken) {
    if (call.path_taken === 'A') {
      displayText = script.path_a_content || script.script_text
      pathLabel = 'Path A: Named System'
    } else if (call.path_taken === 'B') {
      displayText = script.path_b_content || script.script_text
      pathLabel = 'Path B: Manual/Paper'
    }
  }

  const speakScript = async () => {
    // Stop if currently playing
    if (audioRef.current && speaking) {
      audioRef.current.pause()
      audioRef.current = null
      setSpeaking(false)
      return
    }

    setSpeaking(true)

    try {
      const voiceGender = localStorage.getItem('narrationVoice') || 'female'
      const voiceIds = {
        female: '21m00Tcm4TlvDq8ikWAM', // Rachel
        male: 'pNInz6obpgDQGcFmaJgB', // Adam
      }

      const response = await fetch(
        `https://api.elevenlabs.io/v1/text-to-speech/${voiceIds[voiceGender]}`,
        {
          method: 'POST',
          headers: {
            'xi-api-key': import.meta.env.VITE_ELEVENLABS_API_KEY,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            text: displayText,
            model_id: 'eleven_monolingual_v1',
            voice_settings: {
              stability: 0.5,
              similarity_boost: 0.75,
            },
          }),
        }
      )

      if (!response.ok) {
        throw new Error(`API Error: ${response.status}`)
      }

      const audioBlob = await response.blob()
      const audioUrl = URL.createObjectURL(audioBlob)
      const audio = new Audio(audioUrl)
      audioRef.current = audio

      audio.onended = () => {
        setSpeaking(false)
        URL.revokeObjectURL(audioUrl)
        audioRef.current = null
      }
      audio.onerror = () => {
        setSpeaking(false)
        audioRef.current = null
      }
      audio.play()
    } catch (error) {
      console.error('TTS Error:', error)
      setSpeaking(false)
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold text-gray-900">
          Step {stepNumber} of 7
        </h2>
        <div className="flex items-center gap-3">
          <button
            onClick={speakScript}
            className={`px-4 py-2 rounded-lg font-medium transition-colors ${
              speaking
                ? 'bg-red-500 text-white hover:bg-red-600'
                : 'bg-purple-500 text-white hover:bg-purple-600'
            }`}
            title="Play narration"
          >
            {speaking ? '⏹️ Stop' : '🔊 Hear It'}
          </button>
          <div className="text-sm text-gray-600">
            {script.timer_seconds_min}–{script.timer_seconds_max}s
          </div>
        </div>
      </div>

      <div>
        <h3 className="text-lg font-semibold text-gray-900 mb-2">
          {script.step_title}
        </h3>
        <div className="bg-blue-50 border-l-4 border-blue-500 p-4 rounded">
          <p className="text-sm text-gray-700">{script.goal}</p>
        </div>
      </div>

      {pathLabel && (
        <div className="bg-purple-50 border-l-4 border-purple-500 p-4 rounded">
          <p className="text-sm font-semibold text-purple-900">{pathLabel}</p>
        </div>
      )}

      {script.delivery_tip && (
        <div className="bg-amber-50 border-l-4 border-amber-400 p-4 rounded">
          <p className="text-sm font-semibold text-amber-900 mb-2">💡 Delivery Tip:</p>
          <p className="text-sm text-amber-800">{script.delivery_tip}</p>
        </div>
      )}

      <div className="py-8 px-6 bg-gray-50 rounded-lg border border-gray-300 text-gray-900 leading-relaxed break-words max-w-none">
        {displayText?.startsWith('<') ? (
          <div className="text-lg sm:text-xl md:text-2xl font-medium" dangerouslySetInnerHTML={{ __html: displayText }} />
        ) : (
          <p className="text-lg sm:text-xl md:text-2xl font-medium whitespace-pre-wrap">"{displayText}"</p>
        )}
      </div>
    </div>
  )
}
