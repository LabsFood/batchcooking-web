'use client'

import { useState } from 'react'
import { lundiDe, moisLabel, weekLabel } from '@/lib/api/menus'
import DatePicker, { DAY_MODIFIERS } from '@/components/shared/DatePicker'
import { bornes, cleMois, type MenuFilters, semaineRelative } from './etat'
import { dayKey } from '@/lib/time'

/**
 * Le filtre de dates : un seul calendrier, toujours sous les yeux.
 *
 * Il y avait deux façons de dire « quand » — un bouton « à la semaine » avec
 * son champ et son calendrier caché, un bouton « au mois » avec sa liste — et
 * il fallait choisir la façon avant de choisir la date. Il n'y a plus qu'un
 * geste : on clique un jour, sa semaine est retenue (l'API filtre à la
 * semaine, `week` accepte n'importe quel jour de la semaine voulue). Au
 * survol, toute la ligne se colore : on voit qu'on choisit sept jours, pas
 * une date. Pour voir large, « Tout le mois » retient le mois affiché.
 *
 * La période choisie est dite en toutes lettres au-dessus : le calendrier
 * montre, la phrase confirme.
 */
export function PeriodeCalendrier({ filters }: { filters: MenuFilters }) {
  const { mode, setMode, semaine, setSemaine, semaines, mois, setMois, moisListe } = filters
  const [survol, setSurvol] = useState<string | null>(null)
  const auMois = mode === 'mois'

  const choisie = bornes(semaine)
  const premier = bornes(semaines[0]).from
  // Le calendrier va jusqu'à la fin du dernier mois proposé : une semaine s'y
  // choisit aussi loin qu'un mois entier.
  const [anFin, moisFin] = moisListe[moisListe.length - 1].split('-').map(Number)
  const dernier = new Date(anFin, moisFin, 0)
  const [anDebut, moisDebut] = moisListe[0].split('-').map(Number)
  const premierMois = new Date(anDebut, moisDebut - 1, 1)

  /* Le mois affiché suit ce qui est choisi, y compris quand le choix vient
     d'ailleurs (remise à zéro, raccourcis) : ajustement pendant le rendu. */
  const cle = auMois ? `m:${mois}` : `s:${semaine}`
  const [vue, setVue] = useState(cle)
  const [affiche, setAffiche] = useState(() =>
    choisie.from < premierMois ? premierMois : choisie.from,
  )
  if (cle !== vue) {
    setVue(cle)
    if (auMois) {
      const [a, m] = mois.split('-').map(Number)
      setAffiche(new Date(a, m - 1, 1))
    } else {
      setAffiche(choisie.from < premierMois ? premierMois : choisie.from)
    }
  }

  // Le mois retenu, borné à ce qui est encore réservable.
  const [anChoisi, moisChoisi] = mois.split('-').map(Number)
  const debutMois = new Date(anChoisi, moisChoisi - 1, 1)
  const moisRetenu = {
    from: debutMois < premier ? premier : debutMois,
    to: new Date(anChoisi, moisChoisi, 0),
  }

  const retenue = auMois ? moisRetenu : choisie
  const survolee = survol && (auMois || survol !== semaine) ? bornes(survol) : null
  const dansLaPlage = (d: Date) => d >= premier && d <= dernier

  const choisirSemaine = (lundi: string) => {
    setSemaine(lundi)
    if (auMois) setMode('semaine')
    setSurvol(null)
  }
  const choisirMois = (cible: string) => {
    // `setMode` se cale sur le mois de la semaine en cours : le mois voulu passe après.
    setMode('mois')
    setMois(cible)
  }

  const moisAffiche = cleMois(affiche)
  const nomMoisAffiche = affiche.toLocaleDateString('fr-FR', { month: 'long' })
  const moisEntierChoisi = auMois && mois === moisAffiche

  return (
    <div>
      <p className="text-sm text-ink-mid" aria-live="polite">
        <span className="font-semibold text-navy">
          {auMois
            ? `Tout ${moisLabel(mois)}`
            : `Semaine ${weekLabel({
                start: dayKey(choisie.from),
                end: dayKey(choisie.to),
              })}`}
        </span>
      </p>

      <div className="mt-3" onMouseLeave={() => setSurvol(null)}>
        <DatePicker
          month={affiche}
          onMonthChange={setAffiche}
          startMonth={premierMois}
          endMonth={dernier}
          disabled={{ before: premier, after: dernier }}
          onDayClick={(jour) => dansLaPlage(jour) && choisirSemaine(lundiDe(jour))}
          onDayMouseEnter={(jour) => setSurvol(dansLaPlage(jour) ? lundiDe(jour) : null)}
          onDayFocus={(jour) => setSurvol(dansLaPlage(jour) ? lundiDe(jour) : null)}
          modifiers={{
            semaine: retenue,
            survol: survolee ?? [],
            bandeDebut: [retenue.from, ...(survolee ? [survolee.from] : [])],
            bandeFin: [retenue.to, ...(survolee ? [survolee.to] : [])],
          }}
          modifiersClassNames={{
            ...DAY_MODIFIERS,
            semaine: 'lf-week',
            survol: 'lf-week-hover',
            bandeDebut: 'lf-week-start',
            bandeFin: 'lf-week-end',
          }}
          className="lf-rdp-week lf-rdp-compact mx-auto"
        />
      </div>

      <p className="mt-2 text-xs leading-relaxed text-ink-soft">
        Cliquez un jour : toute sa semaine est retenue.
      </p>

      {/* Les raccourcis : les deux semaines qu'on demande le plus, et le mois entier. */}
      <div className="mt-3 flex flex-wrap gap-1.5">
        {semaines.slice(0, 2).map((lundi, i) => {
          const on = !auMois && lundi === semaine
          return (
            <button
              key={lundi}
              type="button"
              onClick={() => choisirSemaine(lundi)}
              aria-pressed={on}
              className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber ${
                on ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:text-navy'
              }`}
            >
              {semaineRelative(i)}
            </button>
          )
        })}
        {moisListe.includes(moisAffiche) && (
          <button
            type="button"
            onClick={() => (moisEntierChoisi ? choisirSemaine(semaine) : choisirMois(moisAffiche))}
            aria-pressed={moisEntierChoisi}
            className={`min-h-9 rounded-lg px-3 text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber ${
              moisEntierChoisi ? 'bg-navy text-white' : 'bg-cream-soft text-ink-mid hover:text-navy'
            }`}
          >
            Tout {nomMoisAffiche}
          </button>
        )}
      </div>
    </div>
  )
}
