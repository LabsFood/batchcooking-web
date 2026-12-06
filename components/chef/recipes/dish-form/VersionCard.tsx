'use client'

import { Download, Loader2 } from 'lucide-react'
import { InfoPopover } from '@/components/shared/InfoPopover'
import { useToast } from '@/components/shared/Toaster'
import { apiMessage } from '@/lib/api/messages'
import { useRecipePdf, type Dish } from '@/lib/api/chef-catalog'

// ── Version, PDF ────────────────────────────────────────────────────────────

export function VersionCard({ dish }: { dish: Dish }) {
  const pdf = useRecipePdf()
  const toast = useToast()
  return (
    <section className="card-shell rounded-2xl p-5 lg:p-6">
      <h3 className="flex items-center gap-1 font-display text-base font-bold text-navy">
        Version {dish.recipeVersion}
        <InfoPopover label="Qu’est-ce qu’une version ?">
          Une prestation cuisine la version de la fiche en vigueur au moment de la
          réservation. Une nouvelle version naît quand la fiche redevient Prête, quand
          vous confirmez les allergènes ou quand vous publiez. Le brouillon enregistré
          entre-temps n’en crée pas.
        </InfoPopover>
      </h3>
      <p className="mt-1.5 text-[13px] leading-relaxed text-ink-mid">
        {dish.versionPending
          ? 'Des modifications attendent la prochaine version : les prestations suivent encore la précédente.'
          : 'Les prestations réservées suivent cette version.'}
      </p>
      <div className="mt-3 flex items-center gap-1">
        <button
          type="button"
          onClick={() =>
            pdf.mutate(
              { id: dish.id, name: dish.name },
              { onError: (e) => toast.error('Le PDF n’a pas pu être créé', apiMessage(e)) },
            )
          }
          disabled={pdf.isPending}
          className="btn btn-outline text-xs"
        >
          {pdf.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Download className="h-3.5 w-3.5" aria-hidden />
          )}
          Télécharger la fiche (PDF)
        </button>
        <InfoPopover label="Que contient le PDF ?">
          La fiche telle qu’enregistrée, avec un filigrane LAB’S FOOD sur chaque page :
          ingrédients, étapes, allergènes, matériel, conservation et réchauffage. Les
          modifications non enregistrées n’y figurent pas.
        </InfoPopover>
      </div>
    </section>
  )
}
