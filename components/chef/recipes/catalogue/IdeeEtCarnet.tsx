'use client'

import { useState } from 'react'
import Link from 'next/link'
import { AlertTriangle, Camera, Mic } from 'lucide-react'
import RecipeImportDialog, {
  type DepartImport,
} from '@/components/chef/recipes/RecipeImportDialog'
import { PrepareParArtemis } from '@/components/shared/PrepareParArtemis'
import { useDismissRecipeIdea, useRecipeIdea, type RecipeIdea } from '@/lib/api/chef-assistant'
import { useImportAvailability } from '@/lib/api/recipe-imports'
import { cn } from '@/lib/utils'

type Idee = NonNullable<RecipeIdea['idea']>

/**
 * Au-dessus des plats : une recette à laquelle le batch cooker n'a pas pensé, et ses
 * recettes à lui, sur papier ou en tête, à faire entrer. Le carnet ne prend de la place
 * qu'avec une idée, ou tant qu'il y a peu de plats ; le bouton d'import reste, lui.
 */
export function IdeeEtCarnet({ peuDePlats }: { peuDePlats: boolean }) {
  const idee = useRecipeIdea().data?.idea ?? null
  const importOuvert = useImportAvailability().data?.enabled ?? false
  const ecarter = useDismissRecipeIdea()
  /** Chaque ouverture remonte la fenêtre sur son propre départ. */
  const [depart, setDepart] = useState<{ n: number; quoi: DepartImport } | null>(null)
  const ouvrir = (quoi: DepartImport) => setDepart((d) => ({ n: (d?.n ?? 0) + 1, quoi }))
  const carnet = importOuvert && (!!idee || peuDePlats)
  if (!idee && !carnet) return null

  return (
    <div className={cn('mb-6 grid items-start gap-5', idee && carnet && 'lg:grid-cols-[3fr_2fr]')}>
      {idee && (
        <IdeeCarte
          idee={idee}
          importOuvert={importOuvert}
          plusTard={() => ecarter.mutate()}
          enCours={ecarter.isPending}
          onBrouillon={() => ouvrir({ sourceType: 'title', title: idee.name })}
        />
      )}
      {carnet && <CarnetCarte ouvrir={ouvrir} />}
      {depart && (
        <RecipeImportDialog
          key={depart.n}
          open
          depart={depart.quoi}
          onClose={() => setDepart(null)}
          onBrouillon={depart.quoi.sourceType === 'title' ? () => ecarter.mutate() : undefined}
        />
      )}
    </div>
  )
}

function IdeeCarte({
  idee,
  importOuvert,
  plusTard,
  enCours,
  onBrouillon,
}: {
  idee: Idee
  importOuvert: boolean
  plusTard: () => void
  enCours: boolean
  onBrouillon: () => void
}) {
  return (
    <section className="panel p-5 lg:p-6" aria-labelledby="idee-recette">
      <h2 id="idee-recette" className="font-display text-xl font-bold text-navy">
        Une nouvelle recette ?
      </h2>
      <p className="mt-0.5 text-sm text-ink-mid">
        {idee.asked
          ? `${idee.clients} client${idee.clients > 1 ? 's vous ont' : ' vous a'} demandé ${idee.asked} ce mois-ci.`
          : `Un plat de saison : ${idee.season}.`}
      </p>
      <PrepareParArtemis className="mt-4" />
      <h3 className="mt-2.5 font-display text-lg font-bold text-navy">{idee.name}</h3>
      <p className="mt-1 text-sm leading-relaxed text-ink-mid">{idee.pitch}</p>
      {importOuvert && (
        <p className="mt-1 text-[13px] leading-relaxed text-ink-mid">
          Artemis pré-remplit les ingrédients, les étapes et la conservation. Rien n’est publié.
        </p>
      )}
      <p className="mt-3 flex items-start gap-2.5 rounded-xl bg-[var(--bad-soft)] px-3.5 py-3 text-[13px] font-semibold leading-relaxed text-[var(--bad-ink)]">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
        {idee.allergens.length > 0
          ? `Allergènes à vérifier par vous : ${idee.allergens.map((a) => a.label.toLowerCase()).join(', ')}.`
          : 'Allergènes à vérifier par vous avant de publier.'}
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <button type="button" onClick={plusTard} disabled={enCours} className="btn btn-outline">
          Plus tard
        </button>
        {importOuvert ? (
          <button type="button" onClick={onBrouillon} className="btn btn-amber flex-1 sm:flex-none">
            Ouvrir le brouillon
          </button>
        ) : (
          <Link
            href={`/espace-chef/recettes/nouveau?nom=${encodeURIComponent(idee.name)}`}
            className="btn btn-amber flex-1 sm:flex-none"
          >
            Écrire la recette
          </Link>
        )}
      </div>
    </section>
  )
}

function CarnetCarte({ ouvrir }: { ouvrir: (quoi: DepartImport) => void }) {
  return (
    <section className="panel p-5 lg:p-6" aria-labelledby="carnet">
      <h2 id="carnet" className="font-display text-lg font-bold text-navy">
        Importer mon carnet
      </h2>
      <p className="mt-1 text-sm leading-relaxed text-ink-mid">
        Photographiez ou dictez vos recettes : Artemis en fait des fiches complètes, à relire.
      </p>
      <div className="mt-4 flex flex-wrap gap-3">
        <label className="btn btn-outline cursor-pointer focus-within:ring-2 focus-within:ring-amber">
          <Camera className="h-4 w-4" aria-hidden /> Prendre une photo
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            className="sr-only"
            onChange={(e) => {
              const files = Array.from(e.target.files ?? [])
              e.target.value = ''
              if (files.length) ouvrir({ sourceType: 'file', files })
            }}
          />
        </label>
        <button type="button" onClick={() => ouvrir({ sourceType: 'text' })} className="btn btn-outline">
          <Mic className="h-4 w-4" aria-hidden /> Dicter
        </button>
      </div>
    </section>
  )
}
