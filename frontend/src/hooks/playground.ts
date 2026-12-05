import { useMutation, useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** Input field names: `*_path` is one file, `*_paths` several files, anything else text. */
export type PlaygroundStep = { inputs: string[]; config: Record<string, unknown>; mode: 'mock' | 'live' | null }

export type PlaygroundRun = {
  mode: 'mock' | 'live' | null
  output: Record<string, unknown> | null
  urls: Record<string, string>
  duration_ms: number
  error: string | null
}

export const usePlaygroundSteps = () =>
  useQuery({ queryKey: ['playground'], queryFn: () => api<Record<string, PlaygroundStep>>('/playground/steps') })

export const useRunStep = (step: string) =>
  useMutation({ mutationFn: (form: FormData) => api<PlaygroundRun>(`/playground/${step}`, { method: 'POST', body: form }) })
