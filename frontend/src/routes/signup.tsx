import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Field, FormError, formValues } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useSignUp } from '@/hooks/accounts'

export const Route = createFileRoute('/signup')({ component: Signup })

function Signup() {
  const signUp = useSignUp()
  const navigate = useNavigate()

  return (
    <div className="memoire live-auth">
      <Card className="mm-card w-full max-w-sm"><img src="/memoire/logo.webp" alt="Hippocampe" width="128" className="mx-auto mb-4"/>
        <CardHeader>
          <CardTitle>Créer un compte proche</CardTitle>
          <CardDescription>Préparez des souvenirs pour la personne que vous accompagnez.</CardDescription>
        </CardHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const v = formValues(e)
            signUp.mutate(
              { display_name: v.display_name, email: v.email, password: v.password },
              { onSuccess: () => navigate({ to: '/' }) },
            )
          }}
        >
          <CardContent className="grid gap-4">
            <Field id="display_name" label="Votre nom" autoComplete="name" />
            <Field id="email" label="Email" type="email" autoComplete="email" />
            <Field id="password" label="Mot de passe" type="password" minLength={6} autoComplete="new-password" />
            <FormError error={signUp.error} />
          </CardContent>
          <CardFooter className="mt-6 flex flex-col gap-3">
            <Button type="submit" className="mm-action w-full" disabled={signUp.isPending}>
              Créer mon compte
            </Button>
            <p className="text-sm text-muted-foreground">
              Déjà inscrit ?{' '}
              <Link to="/login" className="underline underline-offset-4">
                Se connecter
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
