import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Field, FormError, formValues } from '@/components/field'
import { focusRing, PageHeader, primaryButton } from '@/components/hippocampe'
import { useSignIn } from '@/hooks/accounts'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/login')({ component: Login })

const inputStyle = cn('h-hc-action rounded-hc-photo border-hc-muted/40 bg-hc-paper px-4 md:text-base', focusRing)

function Login() {
  const signIn = useSignIn()
  const navigate = useNavigate()

  return (
    <div className="memoire live-auth">
      <section className="w-full max-w-md px-2 sm:px-0">
        <img src="/memoire/logo.webp" alt="Hippocampe" width="128" className="mb-6 mix-blend-multiply" />
        <PageHeader title="Connexion" />
        <form
          className="mm-card mt-5 grid gap-5"
          aria-label="Connexion"
          onSubmit={(e) => {
            e.preventDefault()
            const v = formValues(e)
            signIn.mutate({ email: v.email, password: v.password }, { onSuccess: () => navigate({ to: '/' }) })
          }}
        >
          <Field id="email" label="Email" type="email" autoComplete="email" className={inputStyle} />
          <Field
            id="password"
            label="Mot de passe"
            type="password"
            autoComplete="current-password"
            className={inputStyle}
          />
          <FormError error={signIn.error} />
          <button type="submit" className={primaryButton} disabled={signIn.isPending}>
            {signIn.isPending ? 'Connexion en cours…' : 'Se connecter'}
          </button>
        </form>
        <p className="mt-5 text-center text-hc-muted">
          Pas encore de compte ?{' '}
          <Link to="/signup" className={cn('font-medium text-hc-ink underline underline-offset-4', focusRing)}>
            Créer un compte
          </Link>
        </p>
      </section>
    </div>
  )
}
