import { createFileRoute, Link } from '@tanstack/react-router'
import type { FormEvent, ReactNode } from 'react'
import { AppHeader } from '@/components/app-header'
import { Field, FormError, formValues } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { VoiceProfilesCard } from '@/components/voice-profiles-card'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import {
  type Patient,
  useAddFamilyMember,
  useCreatePatient,
  useCreatePatientAccount,
  useCurrentPatient,
  useMe,
  usePatient,
} from '@/hooks/accounts'
import { MEMORY_STATUS_LABELS, usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/family')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: FamilySpace,
})

function FamilySpace() {
  const { data: me } = useMe()
  const { patients, current, select } = useCurrentPatient(me)
  const { data: patient } = usePatient(current?.id)

  return (
    <>
      <AppHeader>
        {patients.length > 1 && current && (
          <Select
            value={current.id}
            onValueChange={(id) => id && select(id)}
            items={patients.map((p) => ({ value: p.id, label: p.display_name }))}
          >
            <SelectTrigger aria-label="Patient courant" className="w-56">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {patients.map((p) => (
                <SelectItem key={p.id} value={p.id}>
                  {p.display_name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
        {patients.length === 1 && <span className="text-muted-foreground">{current?.display_name}</span>}
      </AppHeader>
      <div className="mx-auto grid max-w-2xl gap-6 px-6 py-10">
        <div className="flex items-center justify-between gap-4">
          <h1 className="text-2xl font-medium">Bonjour {me?.profile.display_name}</h1>
          {patient && (
            <div className="flex gap-2">
              <Button variant="outline" nativeButton={false} render={<Link to="/family/dashboard" />}>
                Suivi des sessions
              </Button>
              <Button nativeButton={false} render={<Link to="/family/memories/new" />}>Nouveau souvenir</Button>
            </div>
          )}
        </div>
        {patient && (
          <>
            <LibraryCard key={`l-${patient.id}`} patientId={patient.id} />
            <MembersCard key={`m-${patient.id}`} patient={patient} />
            {!patient.members.some((m) => m.role === 'patient') && <PatientAccountCard key={`a-${patient.id}`} patientId={patient.id} />}
            <AddFamilyMemberCard key={`f-${patient.id}`} patientId={patient.id} />
            {me && (
              <VoiceProfilesCard key={`v-${patient.id}`} patientId={patient.id} defaultName={me.profile.display_name} />
            )}
          </>
        )}
        <CreatePatientCard first={patients.length === 0} onCreated={select} />
      </div>
    </>
  )
}

function LibraryCard({ patientId }: { patientId: string }) {
  const { data: memories } = usePatientMemories(patientId)
  return (
    <Card>
      <CardHeader>
        <CardTitle>Souvenirs</CardTitle>
        <CardDescription>
          {memories?.length === 0 ? 'Aucun souvenir pour le moment.' : 'Les souvenirs préparés pour ce patient.'}
        </CardDescription>
      </CardHeader>
      {!!memories?.length && (
        <CardContent>
          <ul className="divide-y">
            {memories.map((m) => (
              <li key={m.id}>
                <Link
                  to={m.status === 'ready' || m.status === 'published' ? '/family/memories/$memoryId/preview' : '/family/memories/$memoryId'}
                  params={{ memoryId: m.id }}
                  className="flex justify-between gap-4 py-2 text-sm hover:underline"
                >
                  <span>{m.title}</span>
                  <span className="text-muted-foreground">{MEMORY_STATUS_LABELS[m.status]}</span>
                </Link>
              </li>
            ))}
          </ul>
        </CardContent>
      )}
    </Card>
  )
}

function MembersCard({ patient }: { patient: Patient }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{patient.display_name}</CardTitle>
        <CardDescription>Comptes rattachés à ce patient.</CardDescription>
      </CardHeader>
      <CardContent>
        <ul className="divide-y">
          {patient.members.map((m) => (
            <li key={m.profile_id} className="flex justify-between py-2 text-sm">
              <span>
                {m.display_name} <span className="text-muted-foreground">· {m.email}</span>
              </span>
              <span className="text-muted-foreground">{m.role === 'patient' ? 'Patient' : 'Proche'}</span>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  )
}

function FormCard(props: {
  title: string
  description: string
  submit: string
  pending: boolean
  error: Error | null
  onSubmit: (e: FormEvent<HTMLFormElement>) => void
  children: ReactNode
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{props.title}</CardTitle>
        <CardDescription>{props.description}</CardDescription>
      </CardHeader>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          props.onSubmit(e)
        }}
      >
        <CardContent className="grid gap-4">
          {props.children}
          <FormError error={props.error} />
        </CardContent>
        <CardFooter className="mt-6">
          <Button type="submit" disabled={props.pending}>
            {props.submit}
          </Button>
        </CardFooter>
      </form>
    </Card>
  )
}

function CreatePatientCard({ first, onCreated }: { first: boolean; onCreated: (id: string) => void }) {
  const create = useCreatePatient()
  return (
    <FormCard
      title={first ? 'Créer le profil du patient' : 'Ajouter un autre patient'}
      description="La personne que vous accompagnez et pour qui vous préparez des souvenirs."
      submit="Créer le patient"
      pending={create.isPending}
      error={create.error}
      onSubmit={(e) => {
        const form = e.currentTarget
        create.mutate(
          { display_name: formValues(e).display_name },
          {
            onSuccess: (p) => {
              form.reset()
              onCreated(p.id)
            },
          },
        )
      }}
    >
      <Field id="display_name" label="Nom affiché" placeholder="Mamie Jeanne" />
    </FormCard>
  )
}

function PatientAccountCard({ patientId }: { patientId: string }) {
  const create = useCreatePatientAccount(patientId)
  return (
    <FormCard
      title="Créer le compte du patient"
      description="Choisissez l'email et le mot de passe avec lesquels le patient se connectera."
      submit="Créer le compte"
      pending={create.isPending}
      error={create.error}
      onSubmit={(e) => {
        const v = formValues(e)
        create.mutate({ email: v.email, password: v.password })
      }}
    >
      <Field id="patient_email" name="email" label="Email du patient" type="email" autoComplete="off" />
      <Field
        id="patient_password"
        name="password"
        label="Mot de passe"
        type="password"
        minLength={6}
        autoComplete="new-password"
      />
    </FormCard>
  )
}

function AddFamilyMemberCard({ patientId }: { patientId: string }) {
  const add = useAddFamilyMember(patientId)
  return (
    <FormCard
      title="Rattacher un proche"
      description="Saisissez l'email d'un proche déjà inscrit."
      submit="Rattacher"
      pending={add.isPending}
      error={add.error}
      onSubmit={(e) => {
        const form = e.currentTarget
        add.mutate({ email: formValues(e).email }, { onSuccess: () => form.reset() })
      }}
    >
      <Field id="member_email" name="email" label="Email du proche" type="email" autoComplete="off" />
    </FormCard>
  )
}
