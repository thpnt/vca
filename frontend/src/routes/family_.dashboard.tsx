import { createFileRoute, Link } from '@tanstack/react-router'
import type { ReactNode } from 'react'
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Pie, PieChart, XAxis, YAxis } from 'recharts'
import { AppHeader } from '@/components/app-header'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { type ChartConfig, ChartContainer, ChartTooltip, ChartTooltipContent } from '@/components/ui/chart'
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'
import { useCurrentPatient, useMe } from '@/hooks/accounts'
import { useDashboard } from '@/hooks/dashboard'
import type { Dashboard, DashboardSession } from '@/lib/dashboard'
import { requireSpace } from '@/lib/guards'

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
  const { data: me } = useMe()
  const { current } = useCurrentPatient(me)

  return (
    <>
      <AppHeader>
        <Link to="/family" className="text-sm text-muted-foreground hover:text-foreground">
          ← Espace famille
        </Link>
      </AppHeader>
      <div className="mx-auto grid max-w-4xl gap-6 px-6 py-10">
        <h1 className="text-2xl font-medium">Suivi des sessions{current && ` de ${current.display_name}`}</h1>
        <p role="note" className="rounded-md border bg-muted px-4 py-3 text-sm">
          Ces indicateurs décrivent l'utilisation des exercices. Ils ne mesurent pas l'évolution de la maladie et ne
          remplacent pas un avis médical.
        </p>
        {current && <DashboardContent key={current.id} patientId={current.id} />}
      </div>
    </>
  )
}

function DashboardContent({ patientId }: { patientId: string }) {
  const { data, error } = useDashboard(patientId)
  if (error) return <p className="text-sm text-destructive">{error.message}</p>
  if (!data) return null
  if (!data.history.length) return <p className="text-muted-foreground">Aucune session pour le moment.</p>
  return (
    <>
      <div className="grid gap-6 md:grid-cols-2">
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
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  )
}

const scoreConfig = { score: { label: 'Score (%)', color: 'var(--chart-2)' } } satisfies ChartConfig

function ScoreChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Évolution du score" description="Part de bonnes réponses par session terminée.">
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

const responseConfig = { seconds: { label: 'Temps moyen (s)', color: 'var(--chart-2)' } } satisfies ChartConfig

function ResponseTimeChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Temps de réponse moyen" description="En secondes, par session.">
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

const weekConfig = { sessions: { label: 'Sessions', color: 'var(--chart-2)' } } satisfies ChartConfig

function PerWeekChart({ data }: { data: Dashboard }) {
  return (
    <ChartCard title="Sessions par semaine" description="Toutes les sessions commencées, semaine du lundi.">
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
  completed: { label: 'Terminées', color: 'var(--chart-2)' },
  abandoned: { label: 'Abandonnées', color: 'var(--chart-4)' },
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
          ? 'Aucune session finie pour le moment.'
          : `${rate} % des sessions finies sont terminées (${completed} terminées, ${abandoned} abandonnées).`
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
    <Card>
      <CardHeader>
        <CardTitle>Historique des sessions</CardTitle>
      </CardHeader>
      <CardContent>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Souvenir</TableHead>
              <TableHead className="text-right">Score</TableHead>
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
      </CardContent>
    </Card>
  )
}
