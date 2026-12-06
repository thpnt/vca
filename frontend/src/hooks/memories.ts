import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type MemoryStatus = 'draft' | 'generating' | 'ready' | 'published' | 'failed'
export const MEMORY_STATUS_LABELS: Record<MemoryStatus, string> = {
  draft: 'Brouillon',
  generating: 'En génération',
  ready: 'Prêt à publier',
  published: 'Publié',
  failed: 'Échec',
}

export type StepStatus = 'pending' | 'running' | 'succeeded' | 'failed'

export type Memory = {
  id: string
  patient_id: string
  voice_profile_id: string
  title: string
  status: MemoryStatus
  description: string | null
  script: string | null
  scheduled_for: string | null
  published_at: string | null
  created_at: string
}

export type Question = {
  id: string
  prompt: string
  options: { id: string; text: string }[]
  answer_id: string
}

/** A library entry, with its first photo (signed URL, 1 h). */
export type LibraryMemory = Memory & {
  upcoming: boolean
  cover_url: string
  author_name: string
  narrator_name: string
  /** Exercise sessions started on it: 0 means the patient has not opened it yet. */
  session_count: number
}

/** A memory with its preview: signed film URL (1 h) and latest exercise, right answers included (null for the patient). */
export type MemoryDetail = Memory & {
  author_name: string
  /** Owner of the voice reading the script. */
  narrator_name: string
  film_url: string | null
  exercise: { questions: Question[] } | null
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

type Upload = { kind: 'photo'; position: number; signed_url: string }

/** Creates the draft, then sends every photo straight to Storage through its signed upload URL. */
export function useCreateMemory(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: async (v: { title: string; voice_profile_id: string; photos: File[]; description: string }) => {
      const created = await api<{ memory: Memory; uploads: Upload[] }>(`/patients/${patientId}/memories`, {
        method: 'POST',
        body: {
          title: v.title,
          voice_profile_id: v.voice_profile_id,
          photos: v.photos.map((p) => p.type),
          description: v.description,
        },
      })
      await Promise.all(
        created.uploads.map(async (u) => {
          const file = v.photos[u.position]
          const res = await fetch(u.signed_url, { method: 'PUT', headers: { 'Content-Type': file.type }, body: file })
          if (!res.ok) throw new Error("L'envoi d'un fichier a échoué, réessayez")
        }),
      )
      return created.memory
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['patients', patientId, 'memories'] }),
  })
}

/** The patient's library, newest first. */
export function usePatientMemories(patientId: string) {
  return useQuery({
    queryKey: ['patients', patientId, 'memories'],
    queryFn: () => api<LibraryMemory[]>(`/patients/${patientId}/memories`),
  })
}

export function useMemory(memoryId: string) {
  return useQuery({ queryKey: ['memories', memoryId], queryFn: () => api<MemoryDetail>(`/memories/${memoryId}`) })
}

export function usePublish(memoryId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => api<Memory>(`/memories/${memoryId}/publish`, { method: 'POST' }),
    onSuccess: (m) => {
      queryClient.invalidateQueries({ queryKey: ['memories', memoryId] })
      queryClient.invalidateQueries({ queryKey: ['patients', m.patient_id, 'memories'] })
    },
  })
}

export function useDeleteMemory(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (memoryId: string) => api<null>(`/memories/${memoryId}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['patients', patientId, 'memories'] }),
  })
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
