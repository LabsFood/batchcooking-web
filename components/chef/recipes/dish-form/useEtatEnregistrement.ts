'use client'

import { useEffect } from 'react'
import { apiMessage } from '@/lib/api/messages'
import { EMPTY_DISH_JSON } from './brouillon'
import { heure } from './controles'
import { isForbidden, isSessionLost, isTransient } from './erreurs-api'
import type { FicheRecette } from './useFicheRecette'

/** Ce que l'en-tête et la barre du téléphone disent de l'enregistrement, et la sortie de la page. */
export function useEtatEnregistrement(f: FicheRecette) {
  const {
    autosaveFailed, conflict, autosaveError, heldJson, payloadJson, lignesIncompletes, blocked,
    dirty, saveable, autosave, autosaved, liveDish, dish, autosaving,
  } = f
  /* L'enregistrement automatique a échoué (hors conflit, qui a son bandeau) : la
     saisie reste sur la page, et le chef doit savoir qu'elle n'est pas enregistrée. */
  const unsaved = autosaveFailed && !conflict
  const authLost = isSessionLost(autosaveError)
  const forbidden = isForbidden(autosaveError)
  /* Un envoi qui a réussi mais que l'API a gardé autrement : rien ne repart seul. */
  const heldNow = heldJson !== null && heldJson === payloadJson
  const unsavedTransient = unsaved && isTransient(autosaveError)
  const unsavedText = !unsaved
    ? null
    : unsavedTransient
      ? 'Le brouillon n’a pas pu s’enregistrer (connexion ou serveur) : vos modifications restent sur cette page, et un nouvel essai part tout seul. Pour les enregistrer tout de suite, appuyez sur « Enregistrer ».'
      : authLost
        ? 'Votre session a expiré : reconnectez-vous, puis cliquez sur « Enregistrer ». Le brouillon n’a pas été enregistré ; vos modifications restent sur cette page.'
        : forbidden
          ? `Le brouillon n’a pas été enregistré : ${apiMessage(autosaveError)} Vos modifications restent sur cette page.`
          : `Le brouillon n’a pas été enregistré : ${apiMessage(autosaveError)} Vos modifications restent sur cette page : corrigez ce qui est signalé, puis appuyez sur « Enregistrer ».`
  const unsavedShort = !unsaved
    ? null
    : unsavedTransient
      ? 'Brouillon non enregistré (connexion) : nouvel essai automatique, ou appuyez sur « Enregistrer ».'
      : authLost
        ? 'Votre session a expiré : reconnectez-vous, puis cliquez sur « Enregistrer ».'
        : forbidden
          ? `Brouillon refusé : ${apiMessage(autosaveError)}`
          : 'Brouillon refusé : corrigez ce qui est signalé, puis appuyez sur « Enregistrer ».'
  /* En pratique, un envoi gardé vient d'une ligne commencée mais pas prête, après le
     retrait de toutes les lignes enregistrées : la recette n'est pas vidée tant
     qu'elle est là (R24). On le dit, plutôt qu'un « vérifiez » sans objet. */
  const blockedText = 'Rien ne s’enregistre : corrigez d’abord les champs signalés en rouge.'
  /* Une fiche Prête ou publiée ne s'enregistre qu'au bouton (R6) : le dire dès la
     première frappe, sans quoi l'en-tête afficherait « Version 4 » sur des
     modifications qu'un départ effacerait. */
  const manualText = 'Modifications non enregistrées : cliquez sur « Enregistrer »'
  const needText = 'Le nom (2 caractères au moins) et le temps de préparation sont nécessaires pour enregistrer.'
  const heldText =
    lignesIncompletes > 0
      ? 'Une ligne d’ingrédient est incomplète : la recette ne s’enregistre pas telle qu’elle est à l’écran. Complétez cette ligne ou retirez-la.'
      : 'Une partie de vos modifications n’a pas été prise en compte : vérifiez puis cliquez sur « Enregistrer ».'

  /* L'état de l'enregistrement, dans l'en-tête : ce qui n'est pas enregistré passe avant tout. */
  const headerWarning =
    unsavedText ??
    (blocked && dirty
      ? blockedText
      : heldNow
        ? heldText
        : dirty && !saveable
          ? needText
          : dirty && !autosave
            ? manualText
            : null)
  const headerAlert = headerWarning !== null
  const headerText =
    headerWarning ??
    (autosaved && !dirty
      ? `Brouillon enregistré à ${heure(autosaved)}`
      : autosave
        ? 'Brouillon : il s’enregistre tout seul pendant que vous écrivez.'
        : `Version ${liveDish?.recipeVersion ?? ''}`)
  /* La barre du téléphone : la même alerte, en court, sinon ce qui manque à « Prête ». */
  const barWarning =
    unsavedShort ??
    (blocked
      ? blockedText
      : heldNow
        ? heldText
        : !saveable
          ? 'Le nom et le temps de préparation sont nécessaires.'
          : dish && dirty && !autosave
            ? manualText
            : null)
  const barAlert = barWarning !== null && (unsavedShort !== null || saveable)

  /* Fermer ou recharger la page perdrait ce qui n'est pas enregistré, ou l'envoi en
     cours : le navigateur demande d'abord. Un plat neuf compte dès la première saisie. */
  const changed = dish ? dirty : payloadJson !== EMPTY_DISH_JSON
  const leaveGuard = changed || autosaving
  useEffect(() => {
    if (!leaveGuard) return
    const onLeave = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      // Safari et les anciens navigateurs attendent encore `returnValue`.
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', onLeave)
    return () => window.removeEventListener('beforeunload', onLeave)
  }, [leaveGuard])
  /* « Annuler » et « Mes plats » quittent sans recharger : le navigateur ne demande
     rien, le formulaire demande. Un envoi automatique en cours, lui, aboutit quand même. */
  const confirmLeave = (e: React.MouseEvent) => {
    if (
      changed &&
      !window.confirm('Vos modifications ne sont pas enregistrées : quitter la page les efface. Quitter quand même ?')
    ) {
      e.preventDefault()
    }
  }

  return { headerAlert, headerText, barWarning, barAlert, confirmLeave }
}
