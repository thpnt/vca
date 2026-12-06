import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { LogOut } from 'lucide-react'
import { useEffect, useState } from 'react'
import { focusRing } from '@/components/hippocampe'
import { useMe, useSignOut } from '@/hooks/accounts'
import { type LibraryMemory, usePatientMemories } from '@/hooks/memories'
import { Tablette } from '@/components/tablette'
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
    <Tablette>
      <SignOut />
      {me && patientId && <Home patientId={patientId} name={me.profile.display_name} />}
    </Tablette>
  )
}

function Home({ patientId, name }: { patientId: string; name: string }) {
  const { data: memories, error } = usePatientMemories(patientId)
  const [later, setLater] = useState(false)
  const unopened = memories?.find((m) => m.session_count === 0)
  if (!memories) return <p role="status">{error?.message ?? 'Chargement des souvenirs…'}</p>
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
      className={cn(
        'absolute top-4 right-4 z-10 grid size-hc-touch place-items-center rounded-full text-hc-muted',
        focusRing,
      )}
    >
      <LogOut className="size-5" strokeWidth={1.5} aria-hidden />
    </button>
  )
}

function Received({ memory, onLater }: { memory: LibraryMemory; onLater: () => void }) {
  return (
    <div className="mamie-received">
      <div className="mamie-rings">
        <span className="live-monogram">{memory.author_name[0]}</span>
      </div>
      <h1>
        {memory.author_name} t’a envoyé un <em>souvenir.</em>
      </h1>
      <p>{memory.title}</p>
      <Link to="/patient/memories/$memoryId" params={{ memoryId: memory.id }} className="mamie-action">
        ▶　Regarder
      </Link>
      <button className="live-secondary" onClick={onLater}>
        Plus tard
      </button>
    </div>
  )
}

function Rest({ name, memories }: { name: string; memories: LibraryMemory[] }) {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30000)
    return () => clearInterval(timer)
  }, [])
  const [latest, ...older] = memories
  return (
    <>
      <div className="mamie-rest">
        <div>
          <p>{now.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })}</p>
          <h1>
            Bonjour
            <br />
            {name}.
          </h1>
          <p>Il est {now.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')}.</p>
          {!latest && <p>Vos souvenirs apparaîtront ici.</p>}
        </div>
        {latest && <Print memory={latest} />}
      </div>
      {older.length > 0 && (
        <details className="live-older">
          <summary>Vos autres souvenirs</summary>
          <div>
            {older.map((m) => (
              <Print key={m.id} memory={m} />
            ))}
          </div>
        </details>
      )}
    </>
  )
}
function Print({ memory }: { memory: LibraryMemory }) {
  return (
    <Link className="mamie-print" to="/patient/memories/$memoryId" params={{ memoryId: memory.id }}>
      <img src={memory.cover_url} alt="" />
      <span>{memory.title}</span>
    </Link>
  )
}
