import { createFileRoute } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from 'recharts'
import { display, FamilyShell, glass, NoPatientYet, PageHeader } from '@/components/hippocampe'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useDashboard } from '@/hooks/dashboard'
import type { Dashboard, DashboardSession } from '@/lib/dashboard'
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

const day = (iso: unknown) => new Date(String(iso)).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })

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
            <PageHeader above="Séances sur la tablette" title={`Suivi de ${patient.display_name}`} />
            <div className="grid gap-hc-desktop-gap">
              <p role="note" className={cn(glass, 'px-hc-panel py-4 text-hc-body text-hc-muted')}>
                Ces indicateurs décrivent l'utilisation des exercices. Ils ne mesurent pas l'évolution de la maladie et ne
                remplacent pas un avis médical.
              </p>
              <DashboardContent key={patient.id} patientId={patient.id} />
            </div>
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
  if (error) return <p className="text-hc-body text-destructive">{error.message}</p>
  if (!data) return null
  if (!data.history.length) return <p className={cn(glass, 'p-hc-panel text-hc-lead text-hc-muted')}>Aucune séance pour le moment.</p>
  return (
    <>
      <div className="grid gap-hc-desktop-gap md:grid-cols-2">
        <ScoreChart data={data} />
        <ResponseTimeChart data={data} />
        <PerWeekChart data={data} />
        <CompletionChart data={data} />
      </div>
      <HistoryCard data={data} />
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

const scoreConfig = { score: { label: 'Trouvées seule (%)', color: 'var(--color-hc-chart-alone)' } } satisfies ChartConfig

function ScoreChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Évolution du score" description="Part des questions trouvées du premier coup, sans indice, par séance terminée.">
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

const responseConfig = { seconds: { label: 'Temps moyen (s)', color: 'var(--color-hc-chart-hint)' } } satisfies ChartConfig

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
              <TableHead className="text-right">Trouvées seule</TableHead>
              <TableHead className="text-right">Avec un indice</TableHead>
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
                <TableCell className="text-right tabular-nums">
                  {s.answers.filter((a) => a.attempt === 2 && a.correct).length}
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
