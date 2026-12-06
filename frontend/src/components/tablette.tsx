import type { ReactNode } from 'react'

export function Tablette({ children }: { children: ReactNode }) {
  return (
    <section className="mamie" lang="fr" aria-label="Espace tablette">
      <div className="mamie-stage">{children}</div>
    </section>
  )
}
