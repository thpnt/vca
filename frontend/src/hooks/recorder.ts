import { useEffect, useRef, useState } from 'react'

export const formatTime = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

/** Records the microphone in the browser; stops by itself after `maxSeconds`. */
export function useRecorder(maxSeconds: number) {
  const recorder = useRef<MediaRecorder | null>(null)
  const [seconds, setSeconds] = useState(0)
  const [recording, setRecording] = useState(false)
  const [sample, setSample] = useState<{ blob: Blob; url: string; seconds: number } | null>(null)
  const [error, setError] = useState<Error | null>(null)

  useEffect(() => {
    if (!recording) return
    const started = Date.now()
    const timer = setInterval(() => {
      const elapsed = Math.floor((Date.now() - started) / 1000)
      setSeconds(elapsed)
      if (elapsed >= maxSeconds) recorder.current?.stop()
    }, 250)
    return () => clearInterval(timer)
  }, [recording, maxSeconds])

  useEffect(() => () => recorder.current?.stream.getTracks().forEach((t) => t.stop()), [])

  async function start() {
    setError(null)
    let stream: MediaStream
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true })
    } catch {
      setError(new Error("Impossible d'accéder au micro : autorisez-le dans votre navigateur"))
      return
    }
    const chunks: Blob[] = []
    const rec = new MediaRecorder(stream)
    rec.ondataavailable = (e) => chunks.push(e.data)
    rec.onstop = () => {
      stream.getTracks().forEach((t) => t.stop())
      const blob = new Blob(chunks, { type: rec.mimeType })
      setSample((old) => {
        if (old) URL.revokeObjectURL(old.url)
        return { blob, url: URL.createObjectURL(blob), seconds: Math.floor((Date.now() - startedAt) / 1000) }
      })
      setRecording(false)
    }
    const startedAt = Date.now()
    rec.start()
    recorder.current = rec
    setSeconds(0)
    setRecording(true)
  }

  return { start, stop: () => recorder.current?.stop(), recording, seconds, sample, error }
}
