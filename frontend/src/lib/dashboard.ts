/** Dashboard aggregates, computed client-side from the raw sessions the API returns. Pure functions only. */

import type { Session } from '@/hooks/sessions'

// Session status "abandoned" also covers in_progress for over an hour.
export type DashboardSession = Session & {
  memory_id: string
  memory_title: string
  /** `attempt` 2: answered after a hint. `answer_text`: the question's right option. */
  answers: {
    question_id: string
    correct: boolean
    attempt: 1 | 2
    answer_text: string
    response_ms: number
    answered_at: string
  }[]
}

/** Monday 00:00 (local time) of the week holding `d`. */
function weekStart(d: Date) {
  const monday = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7))
  return monday
}

export function aggregate(sessions: DashboardSession[]) {
  const sorted = [...sessions].sort((a, b) => a.started_at.localeCompare(b.started_at))
  const completed = sorted.filter((s) => s.status === 'completed')
  const abandoned = sorted.filter((s) => s.status === 'abandoned').length

  const history = sorted
    .map((s) => ({
      ...s,
      duration_ms: s.finished_at ? Date.parse(s.finished_at) - Date.parse(s.started_at) : null,
    }))
    .reverse()

  // Scores as a percentage: exercise versions may not all have the same number of questions.
  const scores = completed.map((s) => ({
    date: s.started_at,
    score: Math.round(((s.score ?? 0) / s.question_count) * 100),
  }))

  const responseTimes = sorted
    .filter((s) => s.answers.length > 0)
    .map((s) => ({
      date: s.started_at,
      seconds: s.answers.reduce((sum, a) => sum + a.response_ms, 0) / s.answers.length / 1000,
    }))

  // Every week from the first session to the current one, empty weeks included.
  const perWeek: { week: string; sessions: number }[] = []
  if (sorted.length) {
    const counts = new Map<number, number>()
    for (const s of sorted) {
      const w = weekStart(new Date(s.started_at)).getTime()
      counts.set(w, (counts.get(w) ?? 0) + 1)
    }
    const last = weekStart(new Date()).getTime()
    // setDate steps calendar days, so weeks stay on Monday 00:00 across DST changes.
    for (const w = weekStart(new Date(sorted[0].started_at)); w.getTime() <= last; w.setDate(w.getDate() + 7)) {
      perWeek.push({ week: w.toISOString(), sessions: counts.get(w.getTime()) ?? 0 })
    }
  }

  // In-progress sessions (started less than an hour ago) are not finished yet: they don't count.
  const finished = completed.length + abandoned
  const completion = {
    completed: completed.length,
    abandoned,
    rate: finished ? Math.round((completed.length / finished) * 100) : null,
  }

  return { history, scores, responseTimes, perWeek, completion }
}

export type Dashboard = ReturnType<typeof aggregate>
