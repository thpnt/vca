import { createFileRoute } from '@tanstack/react-router'
import { useState, type ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from 'recharts'
import { display, FamilyShell, glass, NoPatientYet, PageHeader, secondaryButton } from '@/components/hippocampe'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDashboard } from '@/hooks/dashboard'
import { aggregate, questionCategories, weekStart, type Dashboard, type DashboardSession } from '@/lib/dashboard'
import { requireSpace } from '@/lib/guards'
import { cn } from '@/lib/utils'

export const Route = createFileRoute('/family_/dashboard')({
  beforeLoad: ({ context }) => requireSpace(context.queryClient, '/family'),
  component: DashboardPage,
})

const STATUS_LABELS: Record<DashboardSession['status'], string> = {
  completed: 'Terminée',
  abandoned: 'Abandonnée',
  in_progress: 'En cours',
}

const day = (iso: unknown) =>
  new Date(typeof iso === 'number' ? iso : String(iso)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

function duration(ms: number | null) {
  if (ms === null) return '—'
  const s = Math.round(ms / 1000)
  return `${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s`
}

function DashboardPage() {
  return (
    <FamilyShell active="/family/dashboard">
      {(patient) =>
        patient ? (
          <>
            <PageHeader
              title="Le suivi"
              lead={'Les réponses de ' + patient.display_name + ' au fil des séances.'}
              action={
                <button className={secondaryButton} onClick={() => window.print()}>
                  Exporter en PDF
                </button>
              }
            />
            <DashboardContent key={patient.id} patientId={patient.id} />
          </>
        ) : (
          <NoPatientYet />
        )
      }
    </FamilyShell>
  )
}

function DashboardContent({ patientId }: { patientId: string }) {
  const { data, error } = useDashboard(patientId)
  const [weeks, setWeeks] = useState(8)
  if (error) return <p role="alert">{error.message}</p>
  if (!data) return <p>Chargement…</p>
  if (!data.history.length) return <article className="mm-card">Aucune séance enregistrée.</article>
  const since = weekStart(new Date(data.history[0].started_at))
  since.setDate(since.getDate() - 7 * (weeks - 1))
  const period = aggregate(data.history.filter((s) => new Date(s.started_at) >= since))
  const last = period.history[0]
  return (
    <>
      <div className="mm-tabs">
        {[4, 8, 52].map((n) => (
          <button
            key={n}
            className={'mm-chip ' + (weeks === n ? 'on' : '')}
            aria-pressed={weeks === n}
            onClick={() => setWeeks(n)}
          >
            {n === 52 ? '1 an' : n + ' semaines'}
          </button>
        ))}
      </div>
      <div className="mm-tracking">
        {period.recognition.length ? <RecognitionChart data={period} /> : <ScoreChart data={period} />}
        <article className="mm-card">
          <h4>Séance du {day(last.started_at)}</h4>
          <small>
            {last.memory_title}
            {last.duration_ms !== null && ` · ${duration(last.duration_ms)}`}
          </small>
          {last.answers.map((a) => (
            <div className="mm-result" key={a.question_id}>
              {a.prompt}
              <span className="mm-chip">{a.correct ? (a.with_hint ? 'Avec un indice' : 'Seule') : 'Pas aujourd’hui'}</span>
            </div>
          ))}
        </article>
      </div>
      <details className="live-management">
        <summary>Historique et autres indicateurs</summary>
        <div className="grid gap-6 md:grid-cols-2">
          {period.recognition.length > 0 && <ScoreChart data={period} />}
          <ResponseTimeChart data={period} />
          <PerWeekChart data={period} />
          <CompletionChart data={period} />
        </div>
        <HistoryCard data={period} />
      </details>
      <p className="mt-4 text-hc-meta text-hc-muted">
        Ces repères aident la famille. Ils ne remplacent pas l’avis d’un médecin.
      </p>
    </>
  )
}

function ChartCard({ title, description, children }: { title: string; description: string; children: ReactNode }) {
  return (
    <section className={cn(glass, 'p-hc-panel')}>
      <h2 className={cn(display, 'text-hc-step')}>{title}</h2>
      <p className="mt-1 mb-4 text-hc-meta text-hc-muted">{description}</p>
      {children}
    </section>
  )
}

const recognitionConfig = {
  person: { label: 'Personnes', color: 'var(--series-0)' },
  place: { label: 'Lieux', color: 'var(--series-1)' },
  date: { label: 'Dates', color: 'var(--series-2)' },
} satisfies ChartConfig

function RecognitionChart({ data }: { data: Dashboard }) {
  const latest = data.recognition.at(-1)!
  return (
    <ChartCard
      title="Questions reconnues, par type"
      description={`Part des réponses trouvées depuis le début de la période, jusqu’à la séance du ${day(data.history[0].started_at)}.`}
    >
      <div className="mm-legend">
        {questionCategories.map((category) => (
          <span key={category} style={{ '--series': recognitionConfig[category].color } as React.CSSProperties}>
            {recognitionConfig[category].label}　{latest[category] === undefined ? '—' : `${latest[category]} %`}
          </span>
        ))}
      </div>
      <ChartContainer config={recognitionConfig}>
        <LineChart data={data.recognition} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis
            dataKey="week"
            type="number"
            domain={['dataMin', 'dataMax']}
            tickFormatter={day}
            tickLine={false}
            axisLine={false}
          />
          <YAxis domain={[0, 100]} unit=" %" tickLine={false} axisLine={false} width={44} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={day} />} />
          {questionCategories.map((category) => (
            <Line
              key={category}
              dataKey={category}
              stroke={`var(--color-${category})`}
              strokeWidth={2}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ChartContainer>
    </ChartCard>
  )
}

const scoreConfig = { score: { label: 'Trouvées (%)', color: 'var(--color-hc-chart-alone)' } } satisfies ChartConfig

function ScoreChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Évolution du score" description="Part des questions trouvées, par séance terminée.">
      <ChartContainer config={scoreConfig}>
        <LineChart data={data.scores} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={day} tickLine={false} axisLine={false} />
          <YAxis domain={[0, 100]} unit=" %" tickLine={false} axisLine={false} width={44} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={day} />} />
          <Line dataKey="score" stroke="var(--color-score)" strokeWidth={2} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  )
}

const responseConfig = {
  seconds: { label: 'Temps moyen (s)', color: 'var(--color-hc-chart-hint)' },
} satisfies ChartConfig

function ResponseTimeChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Temps de réponse moyen" description="En secondes, par séance.">
      <ChartContainer config={responseConfig}>
        <LineChart data={data.responseTimes} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="date" tickFormatter={day} tickLine={false} axisLine={false} />
          <YAxis unit=" s" tickLine={false} axisLine={false} width={44} />
          <ChartTooltip
            content={<ChartTooltipContent labelFormatter={day} formatter={(v) => `${Number(v).toFixed(1)} s`} />}
          />
          <Line dataKey="seconds" stroke="var(--color-seconds)" strokeWidth={2} />
        </LineChart>
      </ChartContainer>
    </ChartCard>
  )
}

const weekConfig = { sessions: { label: 'Séances', color: 'var(--color-hc-chart-alone)' } } satisfies ChartConfig

function PerWeekChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Séances par semaine" description="Toutes les séances commencées, semaine du lundi.">
      <ChartContainer config={weekConfig}>
        <BarChart data={data.perWeek} accessibilityLayer>
          <CartesianGrid vertical={false} />
          <XAxis dataKey="week" tickFormatter={day} tickLine={false} axisLine={false} />
          <YAxis allowDecimals={false} tickLine={false} axisLine={false} width={32} />
          <ChartTooltip content={<ChartTooltipContent labelFormatter={(w) => `Semaine du ${day(w)}`} />} />
          <Bar dataKey="sessions" fill="var(--color-sessions)" radius={4} />
        </BarChart>
      </ChartContainer>
    </ChartCard>
  )
}

const completionConfig = {
  completed: { label: 'Terminées', color: 'var(--color-hc-chart-alone)' },
  abandoned: { label: 'Abandonnées', color: 'var(--color-hc-chart-missed)' },
} satisfies ChartConfig

function CompletionChart({ data }: { data: Dashboard }) {
  const { completed, abandoned, rate } = data.completion
  const slices = [
    { status: 'completed', count: completed },
    { status: 'abandoned', count: abandoned },
  ]
  return (
    <ChartCard
      title="Taux de complétion"
      description={
        rate === null
          ? 'Aucune séance finie pour le moment.'
          : `${rate} % des séances finies sont terminées (${completed} terminées, ${abandoned} abandonnées).`
      }
    >
      <ChartContainer config={completionConfig}>
        <PieChart accessibilityLayer>
          <ChartTooltip content={<ChartTooltipContent nameKey="status" hideLabel />} />
          <Pie data={slices} dataKey="count" nameKey="status" innerRadius="55%">
            {slices.map((s) => (
              <Cell key={s.status} fill={`var(--color-${s.status})`} />
            ))}
          </Pie>
        </PieChart>
      </ChartContainer>
    </ChartCard>
  )
}

function HistoryCard({ data }: { data: Dashboard }) {
  return (
    <section className={cn(glass, 'p-hc-panel')}>
      <h2 className={cn(display, 'mb-4 text-hc-step')}>Historique des séances</h2>
      <div className="text-hc-body">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Souvenir</TableHead>
              <TableHead className="text-right">Trouvées</TableHead>
              <TableHead className="text-right">Durée</TableHead>
              <TableHead>Statut</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {data.history.map((s) => (
              <TableRow key={s.id}>
                <TableCell>
                  {new Date(s.started_at).toLocaleString('fr-FR', { dateStyle: 'medium', timeStyle: 'short' })}
                </TableCell>
                <TableCell>{s.memory_title}</TableCell>
                <TableCell className="text-right tabular-nums">
                  {s.score === null ? '—' : `${s.score} / ${s.question_count}`}
                </TableCell>
                <TableCell className="text-right tabular-nums">{duration(s.duration_ms)}</TableCell>
                <TableCell>{STATUS_LABELS[s.status]}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </section>
  )
}
