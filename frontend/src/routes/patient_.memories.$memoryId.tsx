import { createFileRoute, Link, useNavigate } from '@tanstack/react-router'
import { Play, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { Avatar, focusRing, sessionButton } from '@/components/hippocampe'
import { useMemory } from '@/hooks/memories'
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
  const { data: memory } = useMemory(memoryId)
  const video = useRef<HTMLVideoElement>(null)
  const [paused, setPaused] = useState(false)
  const [progress, setProgress] = useState(0)

  const restart = () => {
    if (!video.current) return
    video.current.currentTime = 0
    video.current.play()
  }

  return (
    <div className="fixed inset-0 bg-hc-ink font-hc-ui">
      {memory?.film_url && (
        <video
          ref={video}
          src={memory.film_url}
          playsInline
          // Starts by itself; if the browser blocks sound without a tap, the "Regarder" button shows instead.
          onLoadedData={(e) => {
            e.currentTarget.playbackRate = 0.9 // slower for patients; browsers keep the voice's pitch
            e.currentTarget.play().catch(() => setPaused(true))
          }}
          onClick={() => video.current?.pause()}
          onPlay={() => setPaused(false)}
          onPause={() => setPaused(true)}
          onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime / (e.currentTarget.duration || 1))}
          onEnded={() => navigate({ to: '/patient/memories/$memoryId/exercise', params: { memoryId }, replace: true })}
          aria-label={`Film : ${memory.title}`}
          className="absolute inset-0 size-full object-cover"
        />
      )}
      {memory && (
        <p className="absolute top-6 left-6 flex items-center gap-3 rounded-hc-pill bg-hc-media-label py-2 pr-5 pl-2 text-hc-lead text-hc-paper">
          <Avatar name={memory.narrator_name} /> {memory.narrator_name} raconte
        </p>
      )}
      <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-hc-caption px-24 pt-32 pb-12 text-center">
        <p className="text-hc-session-body text-hc-paper">{memory?.title}</p>
        <div className="mx-auto mt-6 h-1 max-w-md overflow-hidden rounded-full bg-hc-paper/30" aria-hidden>
          <div className="h-full origin-left bg-hc-paper" style={{ transform: `scaleX(${progress})` }} />
        </div>
      </div>
      {paused && memory && (
        <div className="absolute inset-0 grid place-content-center justify-items-center gap-4 bg-hc-media-label">
          <button type="button" onClick={() => video.current?.play()} className={cn(sessionButton, 'bg-hc-paper text-hc-ink')}>
            <Play className="size-7" aria-hidden /> {progress > 0 ? 'Reprendre' : 'Regarder'}
          </button>
          {progress > 0 && (
            <button type="button" onClick={restart} className={cn(sessionButton, 'bg-hc-paper/80 text-hc-ink')}>
              <RotateCcw className="size-7" aria-hidden /> Revoir depuis le début
            </button>
          )}
          <Link to="/patient" className={cn('mt-4 min-h-hc-touch px-4 text-hc-session-body text-hc-paper underline underline-offset-8', focusRing)}>
            Retour à mes souvenirs
          </Link>
        </div>
      )}
    </div>
  )
}
