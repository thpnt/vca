import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Field, FormError, formValues } from '@/components/field'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card'
import { useSignIn } from '@/hooks/accounts'

export const Route = createFileRoute('/login')({ component: Login })

function Login() {
  const signIn = useSignIn()
  const navigate = useNavigate()

  return (
    <div className="mx-auto max-w-sm px-4 pt-24">
      <Card>
        <CardHeader>
          <CardTitle>Connexion</CardTitle>
          <CardDescription>Accédez à votre espace Réminiscence.</CardDescription>
        </CardHeader>
        <form
          onSubmit={(e) => {
            e.preventDefault()
            const v = formValues(e)
            signIn.mutate({ email: v.email, password: v.password }, { onSuccess: () => navigate({ to: '/' }) })
          }}
        >
          <CardContent className="grid gap-4">
            <Field id="email" label="Email" type="email" autoComplete="email" />
            <Field id="password" label="Mot de passe" type="password" autoComplete="current-password" />
            <FormError error={signIn.error} />
          </CardContent>
          <CardFooter className="mt-6 flex flex-col gap-3">
            <Button type="submit" className="w-full" disabled={signIn.isPending}>
              Se connecter
            </Button>
            <p className="text-sm text-muted-foreground">
              Pas encore de compte ?{' '}
              <Link to="/signup" className="underline underline-offset-4">
                Créer un compte
              </Link>
            </p>
          </CardFooter>
        </form>
      </Card>
    </div>
  )
}
