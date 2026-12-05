import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useState } from 'react'
import { display, focusRing, Rings, sessionButton } from '@/components/hippocampe'
import { useMe, useSignOut } from '@/hooks/accounts'
import { type LibraryMemory, usePatientMemories } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/patient')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: PatientSpace,
})

/** The tablet's home: a new memory waits to be watched, or the rest screen with the latest one and the others. */
function PatientSpace() {
  const { data: me } = useMe()
  const patientId = me?.patients.find((p) => p.role === 'patient')?.id
  return (
    <div className="relative min-h-svh bg-hc-session font-hc-ui text-hc-ink">
      <SignOut />
      {me && patientId && <Home patientId={patientId} name={me.profile.display_name} />}
    </div>
  )
}

function Home({ patientId, name }: { patientId: string; name: string }) {
  const { data: memories } = usePatientMemories(patientId)
  const [later, setLater] = useState(false)
  const unopened = memories?.find((m) => m.session_count === 0)
  if (!memories) return null
  if (unopened && !later) return <Received memory={unopened} onLater={() => setLater(true)} />
  return <Rest name={name} memories={memories} />
}

function SignOut() {
  const signOut = useSignOut()
  const navigate = useNavigate()
  return (
    <button
      type="button"
      aria-label="Se déconnecter"
      onClick={() => signOut().then(() => navigate({ to: '/login' }))}
      className={cn('absolute top-4 right-4 grid size-hc-touch place-items-center rounded-full text-hc-muted', focusRing)}
    >
      <LogOut className="size-5" strokeWidth={1.5} aria-hidden />
    </button>
  )
}

function Received({ memory, onLater }: { memory: LibraryMemory; onLater: () => void }) {
  return (
    <div className="grid min-h-svh content-center justify-items-center gap-8 px-8 text-center">
      <Rings name={memory.author_name} />
      <div>
        <h1 className={cn(display, 'text-hc-question')}>{memory.author_name} vous a envoyé un souvenir</h1>
        <p className="mt-3 text-hc-session-body text-hc-muted">{memory.title}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-4">
        <Link to="/patient/memories/$memoryId" params={{ memoryId: memory.id }} className={cn(sessionButton, 'bg-hc-ink text-hc-paper shadow-hc-action')}>
          Regarder
        </Link>
        <button type="button" onClick={onLater} className={cn(sessionButton, 'bg-hc-paper text-hc-ink')}>
          Plus tard
        </button>
      </div>
    </div>
  )
}

function Rest({ name, memories }: { name: string; memories: LibraryMemory[] }) {
  const [latest, ...older] = memories
  const [today] = useState(() => new Date().toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))
  return (
    <div className="grid min-h-svh content-center gap-12 px-12 py-16 lg:px-20">
      <div className="grid items-center gap-12 md:grid-cols-2">
        <div>
          <p className="text-hc-session-body text-hc-muted first-letter:uppercase">{today}</p>
          <h1 className={cn(display, 'mt-2 text-hc-greeting')}>Bonjour {name}</h1>
          <p className="mt-6 text-hc-session-body text-hc-muted">
            {latest ? `${latest.author_name} pense à vous.` : 'Vos souvenirs apparaîtront ici.'}
          </p>
        </div>
        {latest && <Print memory={latest} className="rotate-2" />}
      </div>
      {older.length > 0 && (
        <section>
          <h2 className="text-hc-session-body text-hc-muted">Vos autres souvenirs</h2>
          <ul className="mt-4 flex gap-6 overflow-x-auto pt-2 pb-4">
            {older.map((m) => (
              <li key={m.id} className="w-56 shrink-0">
                <Print memory={m} small />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  )
}

/** A photo print with its caption, touchable to watch the memory again. */
function Print({ memory, small, className }: { memory: LibraryMemory; small?: boolean; className?: string }) {
  return (
    <Link
      to="/patient/memories/$memoryId"
      params={{ memoryId: memory.id }}
      aria-label={`Revoir ${memory.title}`}
      className={cn('block rounded-hc-photo bg-hc-paper p-3 shadow-hc-action transition-transform active:scale-[0.98]', focusRing, className)}
    >
      <img src={memory.cover_url} alt="" className="aspect-[4/3] w-full rounded-sm object-cover" />
      <span className={cn(display, 'block px-1 pt-3 pb-1 text-center', small ? 'text-hc-lead' : 'text-hc-step')}>{memory.title}</span>
    </Link>
  )
}

