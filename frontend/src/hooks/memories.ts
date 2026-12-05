import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type MemoryStatus = 'draft' | 'generating' | 'ready' | 'published' | 'failed'
export type StepStatus = 'pending' | 'running' | 'succeeded' | 'failed'

export type Memory = {
  id: string
  patient_id: string
  voice_profile_id: string
  title: string
  status: MemoryStatus
  transcription: string | null
  script: string | null
  created_at: string
}

export type Step = {
  step: string
  item_index: number
  status: StepStatus
  mode: 'mock' | 'live' | null
  error: string | null
  started_at: string | null
  finished_at: string | null
}

export type Generation = {
  status: MemoryStatus
  job: { id: string; status: string; error: string | null } | null
  steps: Step[]
}

type Upload = { kind: 'photo' | 'recording'; position: number; signed_url: string }

/** Creates the draft, then sends every file straight to Storage through its signed upload URL. */
export function useCreateMemory(patientId: string) {
  return useMutation({
    mutationFn: async (v: { title: string; voice_profile_id: string; photos: File[]; recording: Blob }) => {
      const created = await api<{ memory: Memory; uploads: Upload[] }>(`/patients/${patientId}/memories`, {
        method: 'POST',
        body: {
          title: v.title,
          voice_profile_id: v.voice_profile_id,
          photos: v.photos.map((p) => p.type),
          recording: v.recording.type || 'audio/webm',
        },
      })
      await Promise.all(
        created.uploads.map(async (u) => {
          const file = u.kind === 'photo' ? v.photos[u.position] : v.recording
          const res = await fetch(u.signed_url, {
            method: 'PUT',
            headers: { 'Content-Type': file.type || 'audio/webm' },
            body: file,
          })
          if (!res.ok) throw new Error("L'envoi d'un fichier a échoué, réessayez")
        }),
      )
      return created.memory
    },
  })
}

export function useMemory(memoryId: string) {
  return useQuery({ queryKey: ['memories', memoryId], queryFn: () => api<Memory>(`/memories/${memoryId}`) })
}

/** Generation progress, polled every 2 s while the memory is generating. */
export function useGeneration(memoryId: string) {
  return useQuery({
    queryKey: ['memories', memoryId, 'generation'],
    queryFn: () => api<Generation>(`/memories/${memoryId}/generation`),
    refetchInterval: (q) => (q.state.data?.status === 'generating' ? 2000 : false),
  })
}

export function useGenerate(memoryId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<Generation>(`/memories/${memoryId}/generate`, { method: 'POST' }),
    onSuccess: (g) => queryClient.setQueryData(['memories', memoryId, 'generation'], g),
  })
}
