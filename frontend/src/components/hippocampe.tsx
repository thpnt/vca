import { Link, useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import type { ReactNode } from 'react'
import { type PatientRole, useCurrentPatient, useMe, useSignOut } from '@/hooks/accounts'
import { cn } from '@/lib/utils'

// Shared controls for the authenticated family and patient screens.
export const glass = 'rounded-hc-card bg-hc-glass shadow-hc-glass'
export const focusRing =
  'outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-hc-ink'
export const display = 'font-hc-display font-normal tracking-hc-display'
const pill = cn(
  'inline-flex min-h-hc-action items-center justify-center gap-2 rounded-hc-pill px-6 text-hc-body font-medium',
  focusRing,
)
export const primaryButton = cn(pill, 'mm-action bg-hc-ink text-hc-paper shadow-hc-action disabled:opacity-40')
export const secondaryButton = cn(pill, 'mm-action secondary bg-hc-paper text-hc-ink disabled:opacity-40')
/** The large session buttons on the patient's tablet. */
export const sessionButton = cn(
  'inline-flex min-h-hc-session-action items-center justify-center gap-3 rounded-hc-pill px-12 text-hc-session-body font-medium disabled:opacity-40',
  focusRing,
)

export function Avatar({ name, className }: { name: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={cn(
        'grid size-10 shrink-0 place-items-center rounded-full bg-hc-avatar-peach font-medium text-hc-ink',
        className,
      )}
    >
      {name[0]?.toUpperCase()}
    </span>
  )
}

export function PageHeader({
  title,
  action,
  lead,
  date,
}: {
  title: ReactNode
  action?: ReactNode
  lead?: string
  date?: string
}) {
  return (
    <header>
      {date && <small>{date}</small>}
      <h1>{title}</h1>
      {lead && <p>{lead}</p>}
      {action && <div className="mm-actions">{action}</div>}
    </header>
  )
}

const NAV = [
  ['/family', 'Accueil', 'accueil'],
  ['/family/memories', 'Souvenirs', 'souvenirs'],
  ['/family/seances', 'Séances', 'seances'],
  ['/family/dashboard', 'Suivi', 'suivi'],
  ['/family/proches', 'Cercle familial', 'proches'],
] as const
type NavTo = (typeof NAV)[number][0] | '/family/memories/new'

/** The family space on desktop: a glass navigation rail on the left, the page on the warm background. */
export function FamilyShell({
  active,
  children,
  memoryPatientId,
}: {
  memoryPatientId?: string
  active: NavTo
  /** `select` switches the current patient for the rail and the page together. */
  children: (patient: PatientRole | undefined, select: (id: string) => void, patientCount: number) => ReactNode
}) {
  const { data: me } = useMe()
  const { patients, current: selected, select } = useCurrentPatient(me)
  const current = patients.find((p) => p.id === memoryPatientId) ?? selected
  const signOut = useSignOut()
  const navigate = useNavigate()

  return (
    <div className="memoire live-family">
      <aside className="mm-rail">
        <img className="mm-logo" src="/memoire/logo.webp" alt="Hippocampe" />
        {patients.length > 1 && current && (
          <label className="mt-4 grid gap-1 px-3 text-hc-meta text-hc-muted">
            Pour
            <select
              value={current.id}
              onChange={(e) => {
                select(e.target.value)
                if (memoryPatientId) navigate({ to: '/family/memories' })
              }}
              className={cn(
                'min-h-hc-touch rounded-hc-card border border-hc-glass-edge bg-hc-paper/70 px-2 text-hc-body text-hc-ink',
                focusRing,
              )}
            >
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.display_name}
                </option>
              ))}
            </select>
          </label>
        )}
        <nav aria-label="Espace famille">
          {NAV.map(([to, label, icon]) => (
            <Link
              key={to}
              to={to}
              activeOptions={{ exact: true }}
              aria-current={
                (active === '/family/memories/new' ? '/family/memories' : active) === to ? 'page' : undefined
              }
            >
              <img alt="" src={'/memoire/icon-' + icon + '.png'} />
              {label}
            </Link>
          ))}
        </nav>
        <div className="mm-settings">
          <button
            type="button"
            onClick={() => signOut().then(() => navigate({ to: '/login' }))}
            aria-label="Se déconnecter"
          >
            <LogOut size={18} /> Se déconnecter
          </button>
        </div>
        {me && (
          <div className="mm-account">
            <span>{me.profile.display_name[0]}</span>
            <div>
              {me.profile.display_name}
              <small>{current && 'Famille de ' + current.display_name}</small>
            </div>
          </div>
        )}
      </aside>
      <div className="mm-main">{children(current, select, patients.length)}</div>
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
