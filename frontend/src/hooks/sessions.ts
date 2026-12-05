import { useMutation } from '@tanstack/react-query'
import { api } from '@/lib/api'

export type Session = {
  id: string
  exercise_id: string
  patient_id: string
  status: 'in_progress' | 'completed' | 'abandoned'
  started_at: string
  finished_at: string | null
  score: number | null
  question_count: number
}

/** A question as the patient gets it: the right answer is only revealed once answered. */
export type PatientQuestion = { id: string; prompt: string; options: { id: string; text: string }[] }

export type SessionStarted = Session & { exercise: { questions: PatientQuestion[] } }

/** After a wrong first answer: `answer_id` stays hidden and `hint` holds the two options left to choose from. */
export type AnswerResult = { correct: boolean; answer_id: string | null; hint: string[] | null; session: Session }

/** Each start is a new attempt on the latest exercise version. */
export function useStartSession(memoryId: string) {
  return useMutation({
    mutationFn: () => api<SessionStarted>(`/memories/${memoryId}/sessions`, { method: 'POST' }),
  })
}

export function useAnswer() {
  return useMutation({
    mutationFn: (v: { sessionId: string; question_id: string; option_id: string; response_ms: number }) =>
      api<AnswerResult>(`/sessions/${v.sessionId}/answers`, {
        method: 'POST',
        body: { question_id: v.question_id, option_id: v.option_id, response_ms: v.response_ms },
      }),
  })
}

export function useQuitSession() {
  return useMutation({
    mutationFn: (sessionId: string) => api<Session>(`/sessions/${sessionId}/quit`, { method: 'POST' }),
  })
}
