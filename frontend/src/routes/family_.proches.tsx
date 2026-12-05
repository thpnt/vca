import { createFileRoute } from '@tanstack/react-router'
import { Avatar, display, FamilyShell, glass, NoPatientYet, PageHeader } from '@/components/hippocampe'
import { AddFamilyMemberForm, CreatePatientForm, PatientAccountForm } from '@/components/patient-forms'
import { VoiceProfilesCard } from '@/components/voice-profiles-card'
import { type PatientRole, useMe, usePatient } from '@/hooks/accounts'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/proches')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: RelativesPage,
})

function RelativesPage() {
  return <FamilyShell active="/family/proches">{(patient, select) => (patient ? <Relatives key={patient.id} current={patient} select={select} /> : <NoPatientYet />)}</FamilyShell>
}

function Relatives({ current, select }: { current: PatientRole; select: (id: string) => void }) {
  const { data: me } = useMe()
  const { data: patient } = usePatient(current.id)
  return (
    <>
      <PageHeader above={`Autour de ${current.display_name}`} title="Proches et voix" />
      <div className="grid gap-hc-desktop-gap lg:grid-cols-2">
        <div className="grid content-start gap-hc-desktop-gap">
          <section className={cn(glass, 'p-hc-panel')}>
            <h2 className={cn(display, 'text-hc-step')}>Proches</h2>
            <ul className="mt-4 grid gap-3">
              {patient?.members.map((m) => (
                <li key={m.profile_id} className="flex items-center gap-3">
                  <Avatar name={m.display_name} className={m.role === 'patient' ? 'bg-hc-avatar-sage' : undefined} />
                  <span className="min-w-0">
                    <span className="block text-hc-body font-medium">{m.display_name}</span>
                    <span className="block truncate text-hc-meta text-hc-muted">
                      {m.role === 'patient' ? 'Compte de la tablette' : 'Proche'} · {m.email}
                    </span>
                  </span>
                </li>
              ))}
            </ul>
          </section>
          {patient && !patient.members.some((m) => m.role === 'patient') && <PatientAccountForm patientId={patient.id} />}
          <AddFamilyMemberForm patientId={current.id} />
        </div>
        <div className="grid content-start gap-hc-desktop-gap">
          {me && <VoiceProfilesCard patientId={current.id} defaultName={me.profile.display_name} />}
          <CreatePatientForm first={false} onCreated={select} />
        </div>
      </div>
    </>
  )
}
