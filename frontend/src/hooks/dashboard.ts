import { useQuery } from '@tanstack/react-query'
import { api } from '@/lib/api'
import { aggregate, type DashboardSession } from '@/lib/dashboard'

/** The patient's sessions (refetched on every visit) and the aggregates the dashboard shows. */
export function useDashboard(patientId: string) {
  return useQuery({
    queryKey: ['patients', patientId, 'sessions'],
    queryFn: () => api<DashboardSession[]>(`/patients/${patientId}/sessions`),
    select: aggregate,
  })
}
