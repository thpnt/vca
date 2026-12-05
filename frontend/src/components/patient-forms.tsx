import type { FormEvent, ReactNode } from 'react'
import { Field, FormError, formValues } from '@/components/field'
import { display, glass, primaryButton } from '@/components/hippocampe'
import { useAddFamilyMember, useCreatePatient, useCreatePatientAccount } from '@/hooks/accounts'
import { cn } from '@/lib/utils'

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
    <form
      className={cn(glass, 'grid content-start gap-4 p-hc-panel')}
      onSubmit={(e) => {
        e.preventDefault()
        props.onSubmit(e)
      }}
    >
      <div>
        <h2 className={cn(display, 'text-hc-step')}>{props.title}</h2>
        <p className="mt-1 text-hc-body text-hc-muted">{props.description}</p>
      </div>
      {props.children}
      <FormError error={props.error} />
      <button type="submit" className={cn(primaryButton, 'justify-self-start')} disabled={props.pending}>
        {props.submit}
      </button>
    </form>
  )
}

export function CreatePatientForm({ first, onCreated }: { first: boolean; onCreated: (id: string) => void }) {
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

export function PatientAccountForm({ patientId }: { patientId: string }) {
  const create = useCreatePatientAccount(patientId)
  return (
    <FormCard
      title="Créer le compte de la tablette"
      description="L'email et le mot de passe avec lesquels la tablette du patient se connectera."
      submit="Créer le compte"
      pending={create.isPending}
      error={create.error}
      onSubmit={(e) => {
        const v = formValues(e)
        create.mutate({ email: v.email, password: v.password })
      }}
    >
      <Field id="patient_email" name="email" label="Email du patient" type="email" autoComplete="off" />
      <Field id="patient_password" name="password" label="Mot de passe" type="password" minLength={6} autoComplete="new-password" />
    </FormCard>
  )
}

export function AddFamilyMemberForm({ patientId }: { patientId: string }) {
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
