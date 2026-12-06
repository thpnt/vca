import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { ArrowRight, Play, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { focusRing, sessionButton } from '@/components/hippocampe'
import { useMemory } from '@/hooks/memories'
import { Tablette } from '@/components/tablette'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/patient_/memories/$memoryId')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: PlayerPage,
})

/** The film fills the screen. A tap pauses it and shows a few large buttons; at the end the questions follow. */
function PlayerPage() {
  const { memoryId } = Route.useParams()
  const navigate = useNavigate()
  const { data: memory, error } = useMemory(memoryId)
  const video = useRef<HTMLVideoElement>(null)
  const [unavailable, setUnavailable] = useState(false)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)

  const openQuestions = () =>
    navigate({ to: '/patient/memories/$memoryId/exercise', params: { memoryId }, replace: true })

  const restart = () => {
    if (!video.current) return
    video.current.currentTime = 0
    video.current.play()
  }

  return (
    <Tablette>
      <div className="mamie-film">
        {memory?.film_url && (
          <video
            ref={video}
            src={memory.film_url}
            playsInline
            // Starts by itself; if the browser blocks sound without a tap, the "Regarder" button shows instead.
            onError={()=>setUnavailable(true)}
            onLoadedData={(e) => {
              e.currentTarget.playbackRate = 0.9 // slower for patients; browsers keep the voice's pitch
              e.currentTarget.play().catch(() => setPaused(true))
            }}
            onClick={() => video.current?.pause()}
            onPlay={() => setPaused(false)}
            onPause={() => setPaused(true)}
            onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
            onEnded={openQuestions}
            aria-label={`Film : ${memory.title}`}
            className="absolute inset-0 size-full object-cover"
          />
        )}
        <div className="mamie-caption pointer-events-none">
          <p>{memory?.narrator_name}</p>
          <p>{memory?.title}</p>
        </div>
        {(!memory?.film_url||unavailable) && (
          <div className="absolute inset-0 grid place-content-center gap-4 text-center text-hc-lead">
            {error?.message ?? (memory ? 'Film indisponible.' : 'Chargement du film…')}
            <Link to="/patient">Retour aux souvenirs</Link>
          </div>
        )}
        {paused && memory && !unavailable && (
          <div className="mamie-paused absolute inset-0 grid place-content-center justify-items-center gap-4 bg-hc-media-label">
            <button
              type="button"
              onClick={() => video.current?.play()}
              className={cn(sessionButton, 'bg-hc-paper text-hc-ink')}
            >
              <Play className="size-7" aria-hidden /> {progress > 0 ? 'Reprendre' : 'Regarder'}
            </button>
            {progress > 0 && (
              <button type="button" onClick={restart} className={cn(sessionButton, 'bg-hc-paper/80 text-hc-ink')}>
                <RotateCcw className="size-7" aria-hidden /> Revoir depuis le début
              </button>
            )}
            <Link
              to="/patient"
              className={cn(
                'mt-4 min-h-hc-touch px-4 text-hc-session-body text-hc-paper underline underline-offset-8',
                focusRing,
              )}
            >
              Retour à mes souvenirs
            </Link>
          </div>
        )}
        {memory?.film_url && (
          <button
            type="button"
            onClick={openQuestions}
            className={cn('mamie-action absolute right-4 top-4', focusRing)}
          >
            Passer aux questions <ArrowRight aria-hidden />
          </button>
        )}
      </div>
    </Tablette>
  )
}
