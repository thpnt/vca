import { Link, useNavigate } from '@tanstack/react-router'
import { ChartColumn, House, Images, LogOut, Plus, Users } from 'lucide-react'
import type { ReactNode } from 'react'
import { type PatientRole, useCurrentPatient, useMe, useSignOut } from '@/hooks/accounts'
import { cn } from '@/lib/utils'

// Hippocampe building blocks (see design.md): glass cards, ink and paper pills, the display serif.
export const glass = 'rounded-hc-card border border-hc-glass-edge bg-hc-glass shadow-hc-glass backdrop-blur-hc-glass'
export const focusRing = 'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hc-ink'
export const display = 'font-hc-display font-normal tracking-hc-display'
const pill = cn('inline-flex min-h-hc-action items-center justify-center gap-2 rounded-hc-pill px-6 text-hc-body font-medium', focusRing)
export const primaryButton = cn(pill, 'bg-hc-ink text-hc-paper shadow-hc-action disabled:opacity-40')
export const secondaryButton = cn(pill, 'bg-hc-paper text-hc-ink disabled:opacity-40')
/** The large session buttons on the patient's tablet. */
export const sessionButton = cn(
  'inline-flex min-h-hc-session-action items-center justify-center gap-3 rounded-hc-pill px-12 text-hc-session-body font-medium disabled:opacity-40',
  focusRing,
)

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span aria-hidden className={cn('grid size-10 shrink-0 place-items-center rounded-full bg-hc-avatar-peach font-medium text-hc-ink', className)}>
      {name[0]?.toUpperCase()}
    </span>
  )
}

/** The relative's portrait between two thin rings, at the heart of the session screens. */
export function Rings({ name }: { name: string }) {
  return (
    <div className="grid place-items-center rounded-full border border-hc-ink/10 p-6">
      <div className="grid place-items-center rounded-full border border-hc-ink/15 p-6">
        <Avatar name={name} className="size-40 text-6xl" />
      </div>
    </div>
  )
}

export function PageHeader({ above, title, action }: { above: ReactNode; title: ReactNode; action?: ReactNode }) {
  return (
    <header className="mb-8 flex flex-wrap items-end justify-between gap-6">
      <div>
        <p className="text-hc-meta text-hc-muted">{above}</p>
        <h1 className={cn(display, 'mt-1 text-hc-desktop-title')}>{title}</h1>
      </div>
      {action}
    </header>
  )
}

const NAV = [
  { to: '/family', label: 'Accueil', icon: House },
  { to: '/family/memories', label: 'Souvenirs', icon: Images },
  { to: '/family/memories/new', label: 'Créer', icon: Plus },
  { to: '/family/dashboard', label: 'Suivi', icon: ChartColumn },
  { to: '/family/proches', label: 'Proches et voix', icon: Users },
] as const

type NavTo = (typeof NAV)[number]['to']

/** The family space on desktop: a glass navigation rail on the left, the page on the warm background. */
export function FamilyShell({
  active,
  children,
}: {
  active: NavTo
  /** `select` switches the current patient for the rail and the page together. */
  children: (patient: PatientRole | undefined, select: (id: string) => void, patientCount: number) => ReactNode
}) {
  const { data: me } = useMe()
  const { patients, current, select } = useCurrentPatient(me)
  const signOut = useSignOut()
  const navigate = useNavigate()

  return (
    <div className="flex min-h-svh gap-hc-desktop-gap bg-hc-desktop p-hc-desktop-gap font-hc-ui text-hc-ink">
      <nav aria-label="Espace famille" className={cn(glass, 'sticky top-6 flex h-[calc(100svh-3rem)] w-hc-rail shrink-0 flex-col p-4')}>
        <p className={cn(display, 'px-3 py-2 text-hc-step')}>Hippocampe.</p>
        {patients.length > 1 && current && (
          <label className="mt-4 grid gap-1 px-3 text-hc-meta text-hc-muted">
            Pour
            <select
              value={current.id}
              onChange={(e) => select(e.target.value)}
              className={cn('min-h-hc-touch rounded-hc-card border border-hc-glass-edge bg-hc-paper/70 px-2 text-hc-body text-hc-ink', focusRing)}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name}
                </option>
              ))}
            </select>
          </label>
        )}
        <ul className="mt-6 grid gap-1">
          {NAV.map(({ to, label, icon: Icon }) => (
            <li key={to}>
              <Link
                to={to}
                aria-current={active === to ? 'page' : undefined}
                className={cn(
                  'flex min-h-hc-touch items-center gap-3 rounded-hc-card px-3 text-hc-body',
                  active === to ? 'bg-hc-nav-active font-medium' : 'text-hc-muted hover:text-hc-ink',
                  focusRing,
                )}
              >
                <Icon className="size-5" strokeWidth={1.5} aria-hidden />
                {label}
              </Link>
            </li>
          ))}
        </ul>
        {me && (
          <div className="mt-auto flex items-center gap-3 px-3 py-2">
            <Avatar name={me.profile.display_name} />
            <div className="min-w-0 flex-1">
              <p className="truncate text-hc-body font-medium">{me.profile.display_name}</p>
              {current && <p className="truncate text-hc-meta text-hc-muted">Proche de {current.display_name}</p>}
            </div>
            <button
              type="button"
              aria-label="Se déconnecter"
              onClick={() => signOut().then(() => navigate({ to: '/login' }))}
              className={cn('grid size-hc-touch place-items-center rounded-full text-hc-muted hover:text-hc-ink', focusRing)}
            >
              <LogOut className="size-5" strokeWidth={1.5} aria-hidden />
            </button>
          </div>
        )}
      </nav>
      <div className="mx-auto w-full max-w-6xl min-w-0 py-6">{children(current, select, patients.length)}</div>
    </div>
  )
}

/** Shown by family pages that need a patient before there is one. */
export function NoPatientYet() {
  return (
    <section className={cn(glass, 'p-hc-panel')}>
      <p className="text-hc-lead">
        Commencez par créer le profil de la personne que vous accompagnez, depuis{' '}
        <Link to="/family" className={cn('underline underline-offset-4', focusRing)}>
          l'accueil
        </Link>
        .
      </p>
    </section>
  )
}
