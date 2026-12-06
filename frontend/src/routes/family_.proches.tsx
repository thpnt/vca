import { createFileRoute } from '@tanstack/react-router'
import { useState } from 'react'
import { FamilyShell, NoPatientYet, PageHeader, primaryButton } from '@/components/hippocampe'
import { AddFamilyMemberForm, CreatePatientForm, PatientAccountForm } from '@/components/patient-forms'
import { VoiceProfilesCard } from '@/components/voice-profiles-card'
import { useMe, usePatient, type Member, type PatientRole } from '@/hooks/accounts'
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
  const relatives = (patient?.members.filter((m) => m.role === 'family') ?? []).sort(
    (a, b) => Number(!!b.portrait_url) - Number(!!a.portrait_url),
  )
  const orbit = relatives.length > 6 ? relatives.slice(0, 5) : relatives
  const others = relatives.slice(orbit.length)
  const patientMember = patient?.members.find((m) => m.role === 'patient')
  const member = relatives.find((m) => m.profile_id === (selected || me?.profile.id)) ?? relatives[0]
  const recordings = voices.data?.filter((v) => v.owner_id === member?.profile_id)
  return (
    <>
      <PageHeader
        title={'Le cercle de ' + current.display_name}
        lead={
          patient &&
          `${relatives.length} proche${relatives.length > 1 ? 's' : ''} autour de ${current.display_name}.` +
            (voices.data?.length ? ` ${voices.data.length} voix de narration disponibles.` : '')
        }
        action={
          <button className={primaryButton} onClick={() => add(!adding)}>
            {adding ? 'Fermer' : '＋ Ajouter un proche'}
          </button>
        }
      />
      {error && <p role="alert">{error.message}</p>}
      {adding && <AddFamilyMemberForm patientId={current.id} />}
      <div className="mm-family">
        <section>
          <div className="mm-orbit">
            <div className="mm-center">
              <Portrait url={patientMember?.portrait_url} name={current.display_name} large />
              <h2>{current.display_name}</h2>
              {patientMember?.nickname && <small>{patientMember.nickname}</small>}
            </div>
            {orbit.map((m, i) => {
              const a = (2 * Math.PI * i) / orbit.length - Math.PI / 2
              return (
                <button
                  key={m.profile_id}
                  aria-pressed={m.profile_id === member?.profile_id}
                  style={{ left: 50 + 49 * Math.cos(a) + '%', top: 50 + 49 * Math.sin(a) + '%' }}
                  onClick={() => choose(m.profile_id)}
                >
                  <Portrait url={m.portrait_url} name={m.display_name} />
                  <span>
                    {m.display_name}
                    {m.relationship && <small>{m.relationship}</small>}
                  </span>
                </button>
              )
            })}
          </div>
          {others.length > 0 && (
            <details className="live-management">
              <summary>Les autres proches ({others.length})</summary>
              <div className="mm-tabs">
                {others.map((m) => (
                  <button
                    key={m.profile_id}
                    className={'mm-chip ' + (member?.profile_id === m.profile_id ? 'on' : '')}
                    aria-pressed={member?.profile_id === m.profile_id}
                    onClick={() => choose(m.profile_id)}
                  >
                    {m.display_name}
                  </button>
                ))}
              </div>
            </details>
          )}
        </section>
        {member && (
          <article className="mm-card mm-profile">
            <div className="mm-person">
              <Portrait url={member.portrait_url} name={member.display_name} />
              <div>
                <h2>{member.display_name}</h2>
                <small>{[member.relationship, member.about].filter(Boolean).join(', ') || member.email}</small>
              </div>
            </div>
            {member.nickname && (
              <>
                <small>Comment {patientMember?.nickname ?? current.display_name} l’appelle</small>
                <h3>« {member.nickname} »</h3>
              </>
            )}
            <h4>Sa voix</h4>
            {voices.error ? (
              <p role="alert">{voices.error.message}</p>
            ) : recordings?.length ? (
              recordings.map((v) => (
                <div key={v.id}>
                  <p>{v.name}</p>
                  {v.preview_url && (
                    <audio controls preload="metadata" className="my-2 w-full" src={v.preview_url} aria-label={v.name} />
                  )}
                  <small>
                    Enregistrée le {new Date(v.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}
                  </small>
                </div>
              ))
            ) : (
              <small>{voices.isPending ? 'Chargement…' : 'Aucune voix enregistrée.'}</small>
            )}
            {member.traits.length > 0 && (
              <div className="mm-tags">
                {member.traits.map((trait) => (
                  <span className="mm-chip" key={trait}>{trait}</span>
                ))}
              </div>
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
          {patientMember?.email}
          {patient && !patientMember && <PatientAccountForm patientId={current.id} />}
          <CreatePatientForm first={false} onCreated={select} />
        </details>
      </div>
    </>
  )
}

function Portrait({ url, name, large }: { url?: Member['portrait_url']; name: string; large?: boolean }) {
  if (url) return <img src={url} alt="" />
  return <span className={'member-initial' + (large ? ' large' : '')}>{name[0]}</span>
}
