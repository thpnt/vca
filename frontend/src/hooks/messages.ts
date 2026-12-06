import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api } from '@/lib/api'

/** What the patient sends back to the family after a session. */
export type PatientMessage = {
  id: string
  patient_id: string
  memory_id: string | null
  memory_title: string | null
  kind: 'bisou' | 'voice'
  audio_url: string | null
  transcript: string | null
  created_at: string
}

/** The patient's latest messages, newest first (family only). */
export function usePatientMessages(patientId: string) {
  return useQuery({
    queryKey: ['patients', patientId, 'messages'],
    queryFn: () => api<PatientMessage[]>(`/patients/${patientId}/messages`),
  })
}

export function useSendMessage(patientId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (v: { kind: 'bisou' | 'voice'; memoryId: string; audio?: Blob }) => {
      const body = new FormData()
      body.append('kind', v.kind)
      body.append('memory_id', v.memoryId)
      if (v.audio) body.append('audio', v.audio, 'message.webm')
      return api<PatientMessage>(`/patients/${patientId}/messages`, { method: 'POST', body })
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['patients', patientId, 'messages'] }),
  })
}
