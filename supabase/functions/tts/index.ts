import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import * as jose from "https://deno.land/x/jose@v4.15.4/index.ts"

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
}

interface TTSRequest {
  text: string
  voice?: string // 'male' or 'female'
  rate?: number // 0.5 to 2.0
  pitch?: number // 0.5 to 2.0
}

// Get available Google Cloud voices
const VOICES = {
  female: [
    "en-US-Neural2-C", // Female voice
    "en-US-Neural2-A",
  ],
  male: [
    "en-US-Neural2-B", // Male voice
    "en-US-Neural2-D",
  ],
}

async function getGoogleAccessToken(): Promise<string> {
  const privateKey = Deno.env.get("GOOGLE_CLOUD_PRIVATE_KEY")
  const clientEmail = Deno.env.get("GOOGLE_CLOUD_CLIENT_EMAIL")

  if (!privateKey || !clientEmail) {
    throw new Error("Missing Google Cloud credentials")
  }

  const algorithm = { name: "RS256", hash: "SHA-256" }
  const key = await jose.importPKCS8(privateKey, "RS256")

  const payload = {
    iss: clientEmail,
    scope: "https://www.googleapis.com/auth/cloud-platform",
    aud: "https://oauth2.googleapis.com/token",
    exp: Math.floor(Date.now() / 1000) + 3600,
    iat: Math.floor(Date.now() / 1000),
  }

  const jwt = await jose.SignJWT.create(payload)
    .setProtectedHeader({ alg: "RS256" })
    .sign(key)

  const response = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: jwt,
    }).toString(),
  })

  const data = await response.json()
  return data.access_token
}

async function synthesizeSpeech(
  text: string,
  voice: string,
  rate: number,
  pitch: number
): Promise<string> {
  const accessToken = await getGoogleAccessToken()
  const voiceGender = voice === "male" ? "male" : "female"
  const selectedVoice =
    VOICES[voiceGender as keyof typeof VOICES][0]

  const requestBody = {
    input: { text },
    voice: {
      languageCode: "en-US",
      name: selectedVoice,
    },
    audioConfig: {
      audioEncoding: "MP3",
      pitch: pitch - 1, // Google API uses -20 to 20, we'll use pitch offset
      speakingRate: rate,
    },
  }

  const response = await fetch(
    "https://texttospeech.googleapis.com/v1/text:synthesize",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify(requestBody),
    }
  )

  const data = await response.json()

  if (!response.ok) {
    throw new Error(`Google TTS error: ${data.error?.message || "Unknown error"}`)
  }

  return `data:audio/mp3;base64,${data.audioContent}`
}

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders })
  }

  try {
    const { text, voice = "female", rate = 1, pitch = 1 } = await req.json() as TTSRequest

    if (!text) {
      return new Response(
        JSON.stringify({ error: "Missing text parameter" }),
        { status: 400, headers: corsHeaders }
      )
    }

    const audioDataUrl = await synthesizeSpeech(
      text,
      voice,
      Math.max(0.25, Math.min(4, rate)), // Clamp to valid range
      Math.max(0.5, Math.min(2, pitch))
    )

    return new Response(JSON.stringify({ audio: audioDataUrl }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
    })
  } catch (error) {
    console.error("TTS Error:", error)
    return new Response(
      JSON.stringify({ error: error.message }),
      { status: 500, headers: corsHeaders }
    )
  }
})
