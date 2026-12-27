'use client'

import { use } from 'react'
import Link from 'next/link'
import { ArrowLeft, CalendarX2, RotateCw } from 'lucide-react'
import { refusSerie } from '@/components/client/series/ChangerLaDate'
import { ConfirmerSession } from '@/components/client/series/ConfirmerSession'
import { useSessionAConfirmer } from '@/lib/api/series'

/** Confirmer une session régulière : l'adresse des e-mails et de la cloche. */
export default function ConfirmerSessionPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = use(params)
  const session = useSessionAConfirmer(id)

  if (session.isPending) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <div className="h-[32rem] animate-pulse rounded-2xl bg-paper" />
        <div className="h-96 animate-pulse rounded-3xl bg-paper" />
      </div>
    )
  }

  if (session.isError) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <CalendarX2 className="mx-auto h-8 w-8 text-ink-soft" aria-hidden />
        <h2 className="mt-4 font-display text-2xl font-bold text-navy">
          Cette date ne peut pas être confirmée
        </h2>
        <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-ink-mid">
          {refusSerie(session.error, 'La page n’a pas pu être chargée. Réessayez dans un instant.')}
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button type="button" onClick={() => session.refetch()} className="btn btn-outline text-xs">
            <RotateCw className="h-3.5 w-3.5" aria-hidden /> Réessayer
          </button>
          <Link href="/espace-client/commandes" className="btn btn-primary text-xs">
            <ArrowLeft className="h-3.5 w-3.5" aria-hidden /> Mes sessions
          </Link>
        </div>
      </div>
    )
  }

  // Une autre date choisie : l'écran repart de la réponse de l'API.
  return <ConfirmerSession key={session.data.date.startsAt} session={session.data} />
}
