'use client'

import { useMemo } from 'react'
import Link from 'next/link'
import { Eye } from 'lucide-react'
import { Card, Empty } from '@/components/chef/ChefPage'
import DatePicker, { DayLegend } from '@/components/shared/DatePicker'
import { aParis } from '@/lib/time'
import { dayKey, workingRanges, type Agenda } from '@/lib/api/agenda'

/**
 * Le mois ne montre pas le temps à l'échelle, il montre l'état des jours : le
 * calendrier partagé s'en charge, et la liste dessous donne la suite dans
 * l'ordre — ce qu'une grille de cases ne sait pas faire lisiblement.
 */
export function MonthView({
  month,
  agenda,
  selected,
  onSelect,
  onMonthChange,
}: {
  month: Date
  agenda: Agenda
  selected: Date | null
  onSelect: (d: Date) => void
  onMonthChange: (d: Date) => void
}) {
  const jourDe = (iso: string) => dayKey(aParis(iso))

  const modifiers = useMemo(() => {
    const booked = agenda.prestations.map((p) => aParis(p.startsAt))
    const pending = agenda.requests
      .filter((r) => r.startsAt)
      .map((r) => aParis(r.startsAt!))
    const blocked = agenda.blocks.map((b) => aParis(b.startsAt))
    const held = (agenda.held ?? []).map((h) => aParis(h.startsAt))
    const pris = new Set([...booked, ...pending, ...held].map((d) => dayKey(d)))

    /* « Libre » ne se devine pas : c'est un jour travaillé où rien n'est
       encore posé. Sans ça, un mois vide et un mois fermé se ressemblent. */
    const free: Date[] = []
    const closed: Date[] = []
    const premier = new Date(month.getFullYear(), month.getMonth(), 1)
    for (let i = 0; i < 31; i += 1) {
      const d = new Date(premier)
      d.setDate(premier.getDate() + i)
      if (d.getMonth() !== month.getMonth()) break
      const ouvre = workingRanges(d, agenda.schedule).length > 0
      if (!ouvre) closed.push(d)
      else if (!pris.has(dayKey(d))) free.push(d)
    }
    return { booked, pending, blocked, free, closed }
  }, [agenda, month])

  const suite = useMemo(() => {
    const items = [
      ...agenda.prestations.map((p) => ({
        id: p.id,
        at: p.startsAt,
        title: p.client?.name ?? 'Client',
        sub: [p.timeSlot, p.city].filter(Boolean).join(' · '),
        href: '/espace-chef/prestations',
        ton: 'bg-navy text-white',
      })),
      ...agenda.requests
        .filter((r) => r.startsAt)
        .map((r) => ({
          id: r.id,
          at: r.startsAt!,
          title: r.title ?? 'Demande sur-mesure',
          sub: r.stage === 'to_answer' ? 'À chiffrer' : 'Offre envoyée',
          href: '/espace-chef/offres',
          ton: 'bg-amber-soft text-navy',
        })),
      ...(agenda.held ?? []).map((h) => ({
        id: h.id,
        at: h.startsAt,
        title: h.client.name ?? 'Client régulier',
        sub: 'Créneau gardé, le client doit encore le confirmer',
        href: '/espace-chef/prestations',
        ton: 'border-[1.5px] border-dashed border-navy text-navy',
      })),
    ]
      .filter((i) => aParis(i.at).getMonth() === month.getMonth())
      .sort((a, b) => a.at.localeCompare(b.at))
    return items
  }, [agenda, month])

  return (
    <div className="space-y-5">
      <Card>
        <DatePicker
          mode="single"
          month={month}
          onMonthChange={onMonthChange}
          selected={selected ?? undefined}
          onSelect={(d) => d && onSelect(d)}
          modifiers={modifiers}
          /* Le mois est déjà titré par la barre du haut. */
          hideNavigation
          classNames={{ month_caption: 'hidden' }}
          className="lf-rdp-wide mx-auto w-full"
        />
        <DayLegend
          className="mt-3 justify-center border-t border-[rgba(31,42,55,0.07)] pt-3"
          items={[
            {
              tone: 'booked',
              label: 'Prestation',
              help: 'Au moins une réservation confirmée par un client ce jour-là.',
            },
            {
              tone: 'pending',
              label: 'Demande',
              help: 'Une demande sur-mesure d’un client pour ce jour-là. Rien n’est réservé tant qu’il n’a pas accepté votre offre.',
            },
            {
              tone: 'blocked',
              label: 'Bloqué par vous',
              help: 'Vous avez bloqué un moment ce jour-là : aucun client ne peut réserver sur ces heures.',
            },
            {
              tone: 'free',
              label: 'Encore libre',
              help: 'Vous travaillez ce jour-là et rien n’est encore réservé ni demandé.',
            },
            {
              tone: 'closed',
              label: 'Fermé',
              help: 'Vous ne travaillez pas ce jour-là d’après vos horaires.',
            },
          ]}
        />
      </Card>

      <Card title="Dans ce mois">
        {suite.length === 0 ? (
          <Empty text="Rien de prévu ce mois-ci." />
        ) : (
          <ul className="space-y-2">
            {suite.map((i) => (
              <li key={`${i.id}-${i.at}`}>
                <Link
                  href={i.href}
                  className={`flex items-center gap-3 rounded-xl p-2.5 transition-opacity hover:opacity-90 ${i.ton}`}
                >
                  <span className="w-12 shrink-0 text-center">
                    <span className="block text-xs uppercase tracking-wide opacity-70">
                      {new Date(i.at).toLocaleDateString('fr-FR', { weekday: 'short', timeZone: 'Europe/Paris' })}
                    </span>
                    <span className="block font-display text-lg font-bold tabular-nums leading-none">
                      {aParis(i.at).getDate()}
                    </span>
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-semibold">{i.title}</span>
                    {i.sub && (
                      <span className="block truncate text-xs opacity-70">{i.sub}</span>
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.preventDefault()
                      onSelect(aParis(i.at))
                    }}
                    aria-label={`Ouvrir le ${aParis(i.at).getDate()}`}
                    className="hit shrink-0 rounded-full p-1 opacity-60 hover:opacity-100"
                  >
                    <Eye className="h-3.5 w-3.5" aria-hidden />
                  </button>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  )
}
