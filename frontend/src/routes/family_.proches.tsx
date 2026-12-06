import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { FamilyShell, NoPatientYet, PageHeader, primaryButton } from '@/components/hippocampe'
import { AddFamilyMemberForm, CreatePatientForm, PatientAccountForm } from '@/components/patient-forms'
import { VoiceProfilesCard } from '@/components/voice-profiles-card'
import { useMe, usePatient, type PatientRole } from '@/hooks/accounts'
import { usePatientVoiceProfiles } from '@/hooks/voice-profiles'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/family_/proches')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: RelativesPage,
})
function RelativesPage() {
  return (
    <FamilyShell active="/family/proches">
      {(patient, select) =>
        patient ? <Circle key={patient.id} current={patient} select={select} /> : <NoPatientYet />
      }
    </FamilyShell>
  )
}
function Circle({ current, select }: { current: PatientRole; select: (id: string) => void }) {
  const { data: me } = useMe(),
    { data: patient, error } = usePatient(current.id),
    voices = usePatientVoiceProfiles(current.id)
  const [selected, choose] = useState(''),
    [adding, add] = useState(false)
  const relatives = patient?.members.filter((m) => m.role === 'family') ?? []
  const member = relatives.find((m) => m.profile_id === selected) ?? relatives[0]
  const recordings = voices.data?.filter((v) => v.owner_id === member?.profile_id)
  return (
    <>
      <PageHeader
        title={'Le cercle de ' + current.display_name}
        lead={patient ? `${relatives.length} proches autour de ${current.display_name}.` : undefined}
        action={
          <button className={primaryButton} onClick={() => add(!adding)}>
            {adding ? 'Fermer' : '＋ Ajouter un proche'}
          </button>
        }
      />
      {error && <p role="alert">{error.message}</p>}
      {adding && <AddFamilyMemberForm patientId={current.id} />}
      <div className="mm-family">
        <div className={relatives.length > 6 ? 'live-member-list' : 'mm-orbit'}>
          <div className={relatives.length > 6 ? '' : 'mm-center'}>
            <span className="member-initial large">{current.display_name[0]}</span>
            <h2>{current.display_name}</h2>
          </div>
          {relatives.map((m, i) => {
            const a = (2 * Math.PI * i) / relatives.length - Math.PI / 2
            return (
              <button
                key={m.profile_id}
                aria-pressed={m.profile_id === member?.profile_id}
                style={
                  relatives.length <= 6
                    ? { left: 50 + 49 * Math.cos(a) + '%', top: 50 + 49 * Math.sin(a) + '%' }
                    : undefined
                }
                onClick={() => choose(m.profile_id)}
              >
                <span className="member-initial">{m.display_name[0]}</span>
                <span>{m.display_name}</span>
              </button>
            )
          })}
        </div>
        {member && (
          <article className="mm-card mm-profile">
            <div className="mm-person">
              <span className="member-initial">{member.display_name[0]}</span>
              <div>
                <h2>{member.display_name}</h2>
                <small>{member.email}</small>
              </div>
            </div>
            <h4>Sa voix</h4>
            {voices.error ? (
              <p role="alert">{voices.error.message}</p>
            ) : recordings?.length ? (
              recordings.map((v) => (
                <p key={v.id}>
                  {v.name}
                  <small>Enregistrée le {new Date(v.created_at).toLocaleDateString('fr-FR')}</small>
                </p>
              ))
            ) : (
              <small>{voices.isPending ? 'Chargement…' : 'Aucune voix enregistrée.'}</small>
            )}
          </article>
        )}
      </div>
      <div className="live-management">
        <details>
          <summary>Gérer mes voix</summary>
          {me && <VoiceProfilesCard patientId={current.id} defaultName={me.profile.display_name} />}
        </details>
        <details>
          <summary>Comptes et accès</summary>
          {patient?.members.find((m) => m.role === 'patient')?.email}
          {patient && !patient.members.some((m) => m.role === 'patient') && (
            <PatientAccountForm patientId={current.id} />
          )}
          <CreatePatientForm first={false} onCreated={select} />
        </details>
      </div>
    </>
  )
}
