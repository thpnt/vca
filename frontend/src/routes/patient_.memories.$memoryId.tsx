import { createFileRoute, Link } from '@tanstack/react-router'
import { ArrowLeft, Maximize, Pause, Play, RotateCcw } from 'lucide-react'
import { useRef, useState } from 'react'
import { Button } from '@/components/ui/button'
import { useMemory } from '@/hooks/memories'
import { requireSpace } from '@/lib/guards'

export const Route = createFileRoute('/patient_/memories/$memoryId')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/patient'),
  component: PlayerPage,
})

const big = 'h-16 gap-3 px-6 text-xl [&_svg:not([class*=size-])]:size-7'

/** The film fills the screen, with a few large, labelled controls instead of the browser's small ones. */
function PlayerPage() {
  const { memoryId } = Route.useParams()
  const { data: memory } = useMemory(memoryId)
  const page = useRef<HTMLDivElement>(null)
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(false)

  const toggle = () => (video.current?.paused ? video.current.play() : video.current?.pause())
  const restart = () => {
    if (!video.current) return
    video.current.currentTime = 0
    video.current.play()
  }

  return (
    <div ref={page} className="dark fixed inset-0 flex flex-col bg-background text-foreground">
      <div className="flex items-center gap-4 p-4">
        <Button variant="ghost" className={big} nativeButton={false} render={<Link to="/patient" />}>
          <ArrowLeft /> Mes souvenirs
        </Button>
        <h1 className="flex-1 truncate text-2xl font-medium">{memory?.title}</h1>
      </div>
      {memory?.film_url && (
        <video
          ref={video}
          src={memory.film_url}
          autoPlay
          playsInline
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          aria-label={`Film : ${memory.title}`}
          className="min-h-0 flex-1 object-contain"
        />
      )}
      <div className="flex flex-wrap items-center justify-center gap-4 p-6">
        <Button className={big} onClick={toggle}>
          {playing ? (
            <>
              <Pause /> Pause
            </>
          ) : (
            <>
              <Play /> Lecture
            </>
          )}
        </Button>
        <Button variant="secondary" className={big} onClick={restart}>
          <RotateCcw /> Revoir depuis le début
        </Button>
        {document.fullscreenEnabled && (
          <Button variant="secondary" className={big} onClick={() => page.current?.requestFullscreen()}>
            <Maximize /> Plein écran
          </Button>
        )}
        <Button
          variant="secondary"
          className={big}
          nativeButton={false}
          render={<Link to="/patient/memories/$memoryId/exercise" params={{ memoryId }} />}
        >
          Faire l'exercice
        </Button>
      </div>
    </div>
  )
}
