'use client'

import { useState } from 'react'
import Link from 'next/link'
import { Check, Image as ImageIcon, Loader2, X } from 'lucide-react'
import { countryLabel } from '@/lib/chef/countries'
import { refLabel, useAllergens, useDiets, useDishCategories } from '@/lib/api/referentials'
import {
  DISH_STATUS_LABEL,
  publishBlockers,
  type Dish,
  type Menu,
  type MenuInput,
} from '@/lib/api/chef-catalog'
import { PERIODS, STATUS_STYLE } from './constantes'
import { PastillesAllergenes } from './PastillesAllergenes'

/**
 * Composer une carte, ou la reprendre : titre, accroche, courses et plats.
 *
 * Une carte publiée le reste pendant qu'on la modifie, donc l'API n'y accepte
 * que des plats déjà publiés : le choix ne propose qu'eux.
 */
export function MenuForm({
  initial,
  dishes,
  submitLabel,
  pending,
  onSubmit,
  onCancel,
}: {
  initial?: Menu
  dishes: Dish[]
  submitLabel: string
  pending: boolean
  onSubmit: (input: MenuInput) => void
  onCancel: () => void
}) {
  const [title, setTitle] = useState(initial?.title ?? '')
  const [pitch, setPitch] = useState(initial?.pitch ?? '')
  const [period, setPeriod] = useState(initial?.period ?? 'week')
  const [shoppingIncluded, setShoppingIncluded] = useState(initial?.shoppingIncluded ?? false)
  const [picked, setPicked] = useState<string[]>(initial?.dishes.map((d) => d.id) ?? [])
  const published = initial?.status === 'published'

  return (
    <div className="mt-4 space-y-5 card-shell rounded-2xl p-5 lg:p-6">
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-navy">
            Titre de la carte <span className="text-amber-ink">*</span>
          </span>
          <input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Tour du monde en sept plats"
            className="input-base"
          />
        </label>
        <label className="block">
          <span className="mb-1.5 block text-[13px] font-semibold text-navy">
            Accroche
          </span>
          <input
            value={pitch}
            onChange={(e) => setPitch(e.target.value)}
            placeholder="Sept plats, sept pays, une semaine de frigo."
            className="input-base"
          />
          <span className="mt-1 block text-xs text-ink-soft">
            Une phrase, lue par le client sur votre carte.
          </span>
        </label>
      </div>

      <fieldset>
        <legend className="mb-1.5 text-[13px] font-semibold text-navy">Durée de la carte</legend>
        <div className="flex flex-wrap gap-1.5">
          {PERIODS.map((p) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setPeriod(p.id)}
              aria-pressed={period === p.id}
              className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                period === p.id
                  ? 'bg-navy text-white'
                  : 'bg-cream-soft text-ink-mid hover:text-navy'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
      </fieldset>

      <button
        type="button"
        onClick={() => setShoppingIncluded((v) => !v)}
        aria-pressed={shoppingIncluded}
        className={`flex w-full items-start gap-2.5 rounded-xl border px-3.5 py-3 text-left transition-colors ${
          shoppingIncluded
            ? 'border-mint-deep bg-mint/40'
            : 'border-[rgba(31,42,55,0.12)] hover:border-mint-deep'
        }`}
      >
        <span
          aria-hidden
          className={`mt-0.5 flex h-4 w-4 shrink-0 items-center justify-center rounded border ${
            shoppingIncluded
              ? 'border-mint-ink bg-mint-ink text-white'
              : 'border-ink-soft/40'
          }`}
        >
          {shoppingIncluded && <Check className="h-2.5 w-2.5" strokeWidth={3.5} />}
        </span>
        <span className="text-[13px] leading-snug">
          <span className="block font-semibold text-navy">
            Je fais les courses pour cette carte
          </span>
          <span className="mt-0.5 block text-ink-mid">
            Décoché, le client achète lui-même les ingrédients de la liste.
          </span>
        </span>
      </button>

      {published && (
        <p className="rounded-xl bg-cream-soft px-3.5 py-3 text-[13px] text-ink-mid">
          Cette carte est publiée : seuls vos plats publiés peuvent y entrer.
          Pour y mettre un brouillon, publiez-le d’abord, ou dépubliez la carte.
        </p>
      )}

      <DishPicker
        dishes={published ? dishes.filter((d) => d.status === 'published') : dishes}
        picked={picked}
        onChange={setPicked}
      />

      <div className="flex flex-wrap gap-2">
        <button
          onClick={() =>
            onSubmit({
              title: title.trim(),
              pitch: pitch.trim() || null,
              period,
              shoppingIncluded,
              dishIds: picked,
            })
          }
          disabled={title.trim().length < 3 || picked.length === 0 || pending}
          className="btn btn-primary text-xs disabled:opacity-50"
        >
          {pending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : null}
          {submitLabel}
        </button>
        <button onClick={onCancel} className="btn btn-outline text-xs">
          Annuler
        </button>
        {picked.length === 0 && (
          <p className="basis-full text-xs text-ink-soft">
            Une carte vide ne peut pas être publiée : choisissez au moins un
            plat.
          </p>
        )}
      </div>
    </div>
  )
}

/**
 * Le choix des plats d'une carte.
 *
 * Choisir se fait sur ce qu'on voit : une liste de noms obligeait à ouvrir
 * chaque plat ailleurs pour savoir s'il allait avec les autres. La photo, les
 * portions, les temps et les régimes sont là, et l'ordre retenu se règle
 * ensuite — c'est celui dans lequel le client lira la carte.
 */
function DishPicker({
  dishes,
  picked,
  onChange,
}: {
  dishes: Dish[]
  picked: string[]
  onChange: (v: string[]) => void
}) {
  const diets = useDiets()
  const allergens = useAllergens()
  const categories = useDishCategories()
  const [query, setQuery] = useState('')
  const [place, setPlace] = useState<string | null>(null)

  const q = query.trim().toLowerCase()
  const visible = dishes
    .filter((d) => !place || d.category === place)
    .filter(
      (d) =>
        !q ||
        d.name.toLowerCase().includes(q) ||
        (d.description ?? '').toLowerCase().includes(q) ||
        (countryLabel(d.country) || '').toLowerCase().includes(q),
    )

  const places = categories.filter((c) => dishes.some((d) => d.category === c.code))
  const retenus = picked
    .map((id) => dishes.find((d) => d.id === id))
    .filter((d): d is Dish => d !== undefined)

  const toggle = (id: string) =>
    onChange(picked.includes(id) ? picked.filter((x) => x !== id) : [...picked, id])

  const move = (i: number, delta: number) => {
    const j = i + delta
    if (j < 0 || j >= picked.length) return
    const next = [...picked]
    ;[next[i], next[j]] = [next[j], next[i]]
    onChange(next)
  }

  if (dishes.length === 0) {
    return (
      <p className="rounded-xl bg-cream-soft px-3.5 py-3 text-sm text-ink-mid">
        Écrivez d’abord un plat : une carte se compose des vôtres.{' '}
        <Link href="/espace-chef/recettes/nouveau" className="font-semibold text-amber-ink">
          Nouveau plat
        </Link>
      </p>
    )
  }

  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] font-semibold text-navy">
          Les plats de cette carte
          <span className="ml-2 font-normal text-ink-soft">
            {picked.length} choisi{picked.length > 1 ? 's' : ''}
          </span>
        </p>
        <input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Rechercher un plat…"
          aria-label="Rechercher un de vos plats"
          className="input-base w-full py-2 sm:w-56"
        />
      </div>

      {places.length > 1 && (
        <div className="mt-2.5 flex flex-wrap gap-1.5">
          <button
            type="button"
            onClick={() => setPlace(null)}
            aria-pressed={place === null}
            className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
              place === null ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:text-navy'
            }`}
          >
            Tous
          </button>
          {places.map((c) => (
            <button
              key={c.code}
              type="button"
              onClick={() => setPlace(c.code)}
              aria-pressed={place === c.code}
              className={`rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${
                place === c.code
                  ? 'bg-navy text-white'
                  : 'bg-cream-soft text-ink-mid hover:text-navy'
              }`}
            >
              {c.label}
            </button>
          ))}
        </div>
      )}

      {visible.length === 0 ? (
        <p className="mt-3 text-sm text-ink-soft">
          Aucun de vos plats ne correspond{q ? ` à « ${query} »` : ' à ce filtre'}.
        </p>
      ) : (
        <ul className="mt-3 max-h-96 space-y-2 overflow-y-auto pr-1">
          {visible.map((d) => {
            const on = picked.includes(d.id)
            const blockers = publishBlockers(d)
            return (
              <li key={d.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggle(d.id)}
                  className={`flex w-full items-start gap-3 rounded-2xl p-2.5 text-left transition-colors ${
                    on ? 'bg-mint/30' : 'bg-cream-soft hover:bg-cream-deep'
                  }`}
                >
                  {d.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      loading="lazy"
                      decoding="async"
                      src={d.imageUrl}
                      alt=""
                      className="h-16 w-16 shrink-0 rounded-xl object-cover"
                    />
                  ) : (
                    <span
                      aria-hidden
                      className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-paper text-ink-soft"
                    >
                      <ImageIcon className="h-5 w-5" />
                    </span>
                  )}

                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
                      <span className="text-sm font-semibold text-navy">{d.name}</span>
                      <span
                        className={`inline-flex items-center gap-1.5 text-xs font-semibold ${STATUS_STYLE[d.status].text}`}
                      >
                        <span
                          aria-hidden
                          className={`h-1.5 w-1.5 rounded-full ${STATUS_STYLE[d.status].dot}`}
                        />
                        {DISH_STATUS_LABEL[d.status]}
                      </span>
                    </span>

                    <span className="mt-0.5 block text-xs text-ink-soft">
                      {[
                        countryLabel(d.country) || 'Origine à préciser',
                        `${d.portions} portions`,
                        d.cookMinutes
                          ? `${d.prepMinutes} + ${d.cookMinutes} min`
                          : `${d.prepMinutes} min`,
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>

                    {d.description && (
                      <span className="mt-1 line-clamp-1 block text-[12px] leading-relaxed text-ink-mid">
                        {d.description}
                      </span>
                    )}

                    <span className="mt-1.5 flex flex-wrap gap-1.5">
                      {d.diets.slice(0, 4).map((x) => (
                        <span
                          key={x}
                          className="rounded-full bg-mint/50 px-2 py-0.5 text-xs text-mint-ink"
                        >
                          {refLabel(diets, x)}
                        </span>
                      ))}
                      <PastillesAllergenes
                        dish={d}
                        libelles={allergens}
                        confirmes={!!d.allergensVerifiedAt}
                      />
                      {d.status === 'draft' && blockers.length > 0 && (
                        <span className="text-xs font-semibold text-amber-ink">
                          publier la carte le publiera : il manque {blockers.length} chose
                          {blockers.length > 1 ? 's' : ''}
                        </span>
                      )}
                    </span>
                  </span>

                  <span
                    aria-hidden
                    className={`mt-1 flex h-5 w-5 shrink-0 items-center justify-center rounded border ${
                      on ? 'border-navy bg-navy text-white' : 'border-ink-soft/40 bg-paper'
                    }`}
                  >
                    {on && <Check className="h-3 w-3" strokeWidth={3} />}
                  </span>
                </button>
              </li>
            )
          })}
        </ul>
      )}

      {retenus.length > 1 && (
        <div className="mt-4 border-t border-[rgba(31,42,55,0.07)] pt-4">
          <p className="text-[13px] font-semibold text-navy">
            L’ordre de lecture
            <span className="ml-2 font-normal text-ink-soft">
              c’est dans cet ordre que le client les verra
            </span>
          </p>
          <ol className="mt-2 space-y-1.5">
            {retenus.map((d, i) => (
              <li key={d.id} className="flex items-center gap-2 rounded-xl bg-cream-soft p-2">
                <span
                  aria-hidden
                  className="flex h-6 w-6 shrink-0 items-center justify-center rounded bg-paper text-xs font-semibold tabular-nums text-navy"
                >
                  {i + 1}
                </span>
                <span className="min-w-0 flex-1 truncate text-[13px] text-navy">{d.name}</span>
                <button
                  type="button"
                  onClick={() => move(i, -1)}
                  disabled={i === 0}
                  aria-label={`Monter ${d.name}`}
                  className="px-1.5 text-ink-soft hover:text-navy disabled:opacity-30"
                >
                  ↑
                </button>
                <button
                  type="button"
                  onClick={() => move(i, 1)}
                  disabled={i === retenus.length - 1}
                  aria-label={`Descendre ${d.name}`}
                  className="px-1.5 text-ink-soft hover:text-navy disabled:opacity-30"
                >
                  ↓
                </button>
                <button
                  type="button"
                  onClick={() => toggle(d.id)}
                  aria-label={`Retirer ${d.name} de la carte`}
                  className="px-1 text-ink-soft hover:text-red-700"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ol>
        </div>
      )}
    </div>
  )
}
