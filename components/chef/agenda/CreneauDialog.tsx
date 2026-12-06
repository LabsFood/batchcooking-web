'use client'

import { useState } from 'react'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { TimeRange } from '@/components/shared/TimeField'
import { useToast } from '@/components/shared/Toaster'
import { atTime } from '@/lib/time'
import {
  dayKey,
  minutesOf,
  toMinutes,
  useAddBlock,
  useRemoveBlock,
  useSaveAvailability,
  type Agenda,
} from '@/lib/api/agenda'
import { apiMessage } from '@/lib/api/messages'
import type { GridPick } from '@/components/chef/AgendaTimeGrid'

/* ─────────────────────────────────────────────────────────────────────────────
   Ce qu’un clic sur la grille de l’agenda permet (06/12, N° 18).

   - une case libre de vos horaires : la bloquer (heures et motif privé) ;
   - un créneau bloqué : changer ses heures, ou le débloquer. L’API n’a pas de
     modification : on crée le nouveau créneau, puis on retire l’ancien — sans
     que ça se voie, et sans rien perdre si la création est refusée ;
   - une heure hors horaires : travailler ce jour-là seulement (une ouverture
     exceptionnelle, `extra`). La semaine type ne change pas.
   ───────────────────────────────────────────────────────────────────────────── */

/** « 10:00 », le format des champs d'heure (pas « 10h », qui est pour l'affichage). */
const hhmm = (minute: number) =>
  `${String(Math.floor(minute / 60)).padStart(2, '0')}:${String(minute % 60).padStart(2, '0')}`

const jourLong = (d: Date) =>
  d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })

const plageDe = (pick: GridPick) => {
  if (pick.kind === 'block')
    return {
      from: hhmm(minutesOf(pick.block.startsAt)),
      to: hhmm(minutesOf(pick.block.endsAt)),
    }
  const fin = Math.min(pick.minute + (pick.kind === 'off' ? 180 : 60), 23 * 60)
  return { from: hhmm(pick.minute), to: hhmm(fin) }
}

/** Une fenêtre neuve à chaque clic : ses champs partent de ce qu'on a cliqué. */
const cleDe = (pick: GridPick) =>
  pick.kind === 'block' ? pick.block.id : `${pick.kind}-${dayKey(pick.date)}-${pick.minute}`

export function CreneauDialog({
  pick,
  agenda,
  onClose,
}: {
  pick: GridPick | null
  agenda: Agenda
  onClose: () => void
}) {
  if (!pick) return null
  return <Fenetre key={cleDe(pick)} pick={pick} agenda={agenda} onClose={onClose} />
}

function Fenetre({
  pick,
  agenda,
  onClose,
}: {
  pick: GridPick
  agenda: Agenda
  onClose: () => void
}) {
  const toast = useToast()
  const ajouter = useAddBlock()
  const retirer = useRemoveBlock()
  const save = useSaveAvailability()
  const [plage, setPlage] = useState(() => plageDe(pick))
  const [motif, setMotif] = useState(() =>
    pick.kind === 'block' ? (pick.block.reason ?? '') : '',
  )
  const [erreur, setErreur] = useState<string | null>(null)
  const pending = ajouter.isPending || retirer.isPending || save.isPending
  const valide = toMinutes(plage.to) > toMinutes(plage.from)
  const cle = dayKey(pick.date)
  const echec = (titre: string) => (e: unknown) => {
    setErreur(apiMessage(e))
    toast.error(titre)
  }

  /** L'horaire repart d'un bloc avec le `version` relu, comme partout ailleurs. */
  const changerExceptions = (
    exceptions: Agenda['schedule']['exceptions'],
    succes: string,
  ) =>
    save.mutate(
      { weekly: agenda.schedule.weekly, exceptions, version: agenda.schedule.version },
      {
        onSuccess: () => {
          toast.success(succes)
          onClose()
        },
        onError: echec('L’horaire n’a pas été modifié'),
      },
    )

  const bloquer = () =>
    ajouter.mutate(
      {
        startsAt: atTime(pick.date, plage.from).toISOString(),
        endsAt: atTime(pick.date, plage.to).toISOString(),
        reason: motif.trim() || undefined,
      },
      {
        onSuccess: (nouveau) => {
          if (pick.kind === 'block' && nouveau.id !== pick.block.id) {
            retirer.mutate(pick.block.id, {
              onSuccess: () => {
                toast.success('Créneau modifié')
                onClose()
              },
              onError: echec('L’ancien créneau est resté bloqué'),
            })
            return
          }
          toast.success(pick.kind === 'block' ? 'Créneau modifié' : 'Créneau bloqué')
          onClose()
        },
        onError: echec('Le créneau n’a pas été bloqué'),
      },
    )

  const enregistrerBloc = () => {
    if (pick.kind !== 'block') return
    // Mêmes heures, autre motif : l'API rendrait l'ancien bloc tel quel.
    const memes =
      plage.from === hhmm(minutesOf(pick.block.startsAt)) &&
      plage.to === hhmm(minutesOf(pick.block.endsAt))
    if (!memes) return bloquer()
    retirer.mutate(pick.block.id, { onSuccess: bloquer, onError: echec('Le créneau n’a pas été modifié') })
  }

  const debloquer = () =>
    pick.kind === 'block' &&
    retirer.mutate(pick.block.id, {
      onSuccess: () => {
        toast.success('Créneau débloqué')
        onClose()
      },
      onError: echec('Le créneau n’a pas été débloqué'),
    })

  const ouvrir = () =>
    changerExceptions(
      [
        // Un jour fermé qu'on rouvre perd sa fermeture.
        ...agenda.schedule.exceptions.filter((e) => !(e.date === cle && e.kind === 'closed')),
        {
          date: cle,
          kind: 'extra',
          startMinute: toMinutes(plage.from),
          endMinute: toMinutes(plage.to),
        },
      ],
      'Ce jour est ouvert',
    )

  const retirerOuverture = () =>
    changerExceptions(
      agenda.schedule.exceptions.filter(
        (e) =>
          !(
            e.date === cle &&
            e.kind === 'extra' &&
            pick.kind === 'free' &&
            pick.minute >= (e.startMinute ?? 0) &&
            pick.minute < (e.endMinute ?? 0)
          ),
      ),
      'Ouverture retirée',
    )

  const champs = (
    <>
      <TimeRange
        idPrefix="creneau"
        from={plage.from}
        to={plage.to}
        onChange={setPlage}
        presets={[]}
        className="mt-4"
      />
      {pick.kind !== 'off' && (
        <input
          value={motif}
          onChange={(e) => setMotif(e.target.value)}
          placeholder="Motif (pour vous seul)"
          aria-label="Motif, pour vous seul"
          maxLength={200}
          className="input-base mt-2 py-2"
        />
      )}
    </>
  )

  if (pick.kind === 'off')
    return (
      <ConfirmDialog
        open
        onClose={onClose}
        onConfirm={() => valide && ouvrir()}
        pending={pending}
        error={erreur}
        title={jourLong(pick.date)}
        lead="Hors de vos horaires. Seulement ce jour-là : votre semaine type ne change pas."
        confirmLabel="Travailler ce jour-là"
      >
        {champs}
      </ConfirmDialog>
    )

  if (pick.kind === 'block')
    return (
      <ConfirmDialog
        open
        onClose={onClose}
        onConfirm={() => valide && enregistrerBloc()}
        pending={pending}
        error={erreur}
        title={`Créneau bloqué · ${jourLong(pick.date)}`}
        lead="Changez les heures, ou rendez le créneau réservable."
        confirmLabel="Enregistrer"
        cancelLabel="Fermer"
      >
        {champs}
        <button
          type="button"
          onClick={debloquer}
          disabled={pending}
          className="mt-3 text-[13px] font-semibold text-amber-ink underline underline-offset-2 hover:text-navy disabled:opacity-55"
        >
          Débloquer ce créneau
        </button>
      </ConfirmDialog>
    )

  return (
    <ConfirmDialog
      open
      onClose={onClose}
      onConfirm={() => valide && bloquer()}
      pending={pending}
      error={erreur}
      title={jourLong(pick.date)}
      lead="Personne ne pourra réserver sur ce créneau."
      confirmLabel="Bloquer ce créneau"
    >
      {champs}
      {pick.extra && (
        <button
          type="button"
          onClick={retirerOuverture}
          disabled={pending}
          className="mt-3 text-[13px] font-semibold text-amber-ink underline underline-offset-2 hover:text-navy disabled:opacity-55"
        >
          Ne plus travailler ce créneau exceptionnel
        </button>
      )}
    </ConfirmDialog>
  )
}
