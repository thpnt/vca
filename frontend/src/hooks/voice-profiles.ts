import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type VoiceProfile = {
  id: string
  name: string
  voice_id: string
  consent_text: string
  consented_at: string
  mode: 'mock' | 'live'
  created_at: string
  owner_id: string
  owner_name: string
  preview_url: string | null
}

export function useVoiceConsent() {
  return useQuery({
    queryKey: ['voice-consent'],
    queryFn: () => api<{ text: string }>('/voice-profiles/consent'),
    staleTime: Infinity,
  })
}

/** Voice profiles usable for a patient: those of every family member linked to it. */
export function usePatientVoiceProfiles(patientId: string) {
  return useQuery({
    queryKey: ['patients', patientId, 'voice-profiles'],
    queryFn: () => api<VoiceProfile[]>(`/patients/${patientId}/voice-profiles`),
  })
}

export function useCreateVoiceProfile() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { name: string; consent: boolean; sample: Blob }) => {
      const body = new FormData()
      body.append('name', v.name)
      body.append('consent', String(v.consent))
      body.append('sample', v.sample, 'sample.webm')
      return api<VoiceProfile>('/voice-profiles', { method: 'POST', body })
    },
    // The new voice is usable for every patient its owner is linked to.
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['patients'] }),
  })
}
