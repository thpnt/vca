import { queryOptions, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { api } from '@/lib/api'
import { supabase } from '@/lib/supabase'

export type Role = 'family' | 'patient'
export type PatientRole = { id: string; display_name: string; role: Role }
export type Me = { profile: { id: string; email: string; display_name: string }; patients: PatientRole[] }
export type Member = {
  profile_id: string
  email: string
  display_name: string
  role: Role
  relationship: string | null
  nickname: string | null
  about: string | null
  traits: string[]
  portrait_url: string | null
}
export type Patient = { id: string; display_name: string; session_rhythm: string | null; members: Member[] }

export const meQuery = queryOptions({ queryKey: ['me'], queryFn: () => api<Me>('/me') })

/** Where a signed-in user lands: patient accounts go to their own space, everyone else to the family space. */
export const homeFor = (me: Me) => (me.patients.some((p) => p.role === 'patient') ? '/patient' : '/family')

export function useMe() {
  return useQuery(meQuery)
}

export function usePatient(patientId: string | undefined) {
  return useQuery({
    queryKey: ['patients', patientId],
    queryFn: () => api<Patient>(`/patients/${patientId}`),
    enabled: !!patientId,
  })
}

export async function signIn(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password })
  if (error) throw new Error('Email ou mot de passe incorrect')
}

export function useSignIn() {
  return useMutation({ mutationFn: (v: { email: string; password: string }) => signIn(v.email, v.password) })
}

export function useSignUp() {
  return useMutation({
    mutationFn: async (v: { email: string; password: string; display_name: string }) => {
      await api('/signup', { method: 'POST', body: v })
      await signIn(v.email, v.password)
    },
  })
}

export function useSignOut() {
  const queryClient = useQueryClient()
  return async () => {
    await supabase.auth.signOut()
    queryClient.clear()
  }
}

// shortcut: demo-only accounts from backend seed.py, public by design; drop before real users.
const DEMO_ACCOUNTS = { '/family': 'demo-proche@vca-demo.dev', '/patient': 'demo-patient@vca-demo.dev' } as const

/** Demo: replaces sign-out, jumping straight into the other seeded account. */
export function useSwitchAccount() {
  const signOut = useSignOut()
  return async (to: keyof typeof DEMO_ACCOUNTS) => {
    await signOut()
    await signIn(DEMO_ACCOUNTS[to], 'demo-vca-2026')
  }
}

/** Patient-scoped mutations refresh both the patient and the user's patient list. */
function usePatientMutation<V>(mutationFn: (v: V) => Promise<Patient>) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: (patient) => {
      queryClient.setQueryData(['patients', patient.id], patient)
      return queryClient.invalidateQueries({ queryKey: ['me'] })
    },
  })
}

export const useCreatePatient = () =>
  usePatientMutation((v: { display_name: string }) => api<Patient>('/patients', { method: 'POST', body: v }))

export const useCreatePatientAccount = (patientId: string) =>
  usePatientMutation((v: { email: string; password: string }) =>
    api<Patient>(`/patients/${patientId}/account`, { method: 'POST', body: v }),
  )

export const useAddFamilyMember = (patientId: string) =>
  usePatientMutation((v: { email: string }) =>
    api<Patient>(`/patients/${patientId}/members`, { method: 'POST', body: v }),
  )

const CURRENT_PATIENT_KEY = 'currentPatientId'

/** The patient the family member is working on, among those they are a family member of (remembered locally). */
export function useCurrentPatient(me: Me | undefined) {
  const [storedId, setStoredId] = useState(() => localStorage.getItem(CURRENT_PATIENT_KEY))
  const patients = me?.patients.filter((p) => p.role === 'family') ?? []
  const current = patients.find((p) => p.id === storedId) ?? patients[0]
  const select = (id: string) => {
    localStorage.setItem(CURRENT_PATIENT_KEY, id)
    setStoredId(id)
  }
  return { patients, current, select }
}
