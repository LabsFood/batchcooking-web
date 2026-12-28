'use client'

import { useState } from 'react'
import { Loader2, Lock, Send } from 'lucide-react'
import { Card, Empty } from '@/components/chef/ChefPage'
import { Skeleton, SkeletonGroup } from '@/components/shared/Skeleton'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import { aisleLabel, displayQuantity } from '@/lib/recipe-fields'
import { useAisles } from '@/lib/api/referentials'
import {
  hour,
  longDate,
  useMissionShoppingList,
  useReplyShoppingComments,
  useSendMissionShoppingList,
  useFinalizeMissionShoppingList,
  type MissionLine,
  type MissionShoppingList,
  type ShoppingListStatus,
} from '@/lib/api/bookings'
import { apiMessage } from '@/lib/api/messages'
import { reasonText } from '@/lib/reason-codes'
import { ApiError } from '@/lib/api/client'
import { InfoPopover } from '@/components/shared/InfoPopover'
import GroceriesDone from '@/components/chef/prestation/GroceriesDone'
import GroceriesChef from '@/components/chef/prestation/GroceriesChef'
import { useGroceries } from '@/lib/api/groceries'

// ── Liste de courses ────────────────────────────────────────────────────────

/** Où en est l'échange avec le client (Recettes §10.7), vu du batch cooker. */
const ETAT_LISTE: Record<ShoppingListStatus, string> = {
  preparing: 'Pas encore envoyée au client',
  sent: 'Envoyée, en attente de la réponse du client',
  update_sent: 'Mise à jour envoyée, en attente de la réponse du client',
  final_received: 'Le client a renvoyé ses coches',
  final_sent: 'Version finale envoyée : achetez ce qu’elle contient',
  frozen: 'Figée : achetez ce qu’elle contient',
}

export function ShoppingCard({
  missionId,
  groceriesOpen,
  onOpenFull,
}: {
  missionId: string
  /** Recettes lot 4 : « Courses faites » se valide tant que la prestation est à venir ou en cours. */
  groceriesOpen: boolean
  onOpenFull: () => void
}) {
  const toast = useToast()
  const query = useMissionShoppingList(missionId)
  const envoyer = useSendMissionShoppingList()
  const finaliser = useFinalizeMissionShoppingList()
  const [aFinaliser, setAFinaliser] = useState(false)
  const groceries = useGroceries(missionId, 'chef')
  // Payées à part (carte enregistrée, mandat) : les tickets remplacent le montant libre.
  const groceriesPaidApart =
    !!groceries.data?.applies && !!groceries.data.status && groceries.data.status !== 'cancelled'
  // Les rayons en vigueur (l'API), à défaut la liste fixe.
  const aisles = useAisles()
  const groupes = query.data?.groups ?? []
  const lignes = groupes.reduce((n, g) => n + g.lines.length, 0)
  const corrigees = groupes.reduce((n, g) => n + g.lines.filter((l) => l.edited).length, 0)
  const liste = query.data
  const status = liste?.status ?? 'preparing'
  // L'API ne rend la réponse du client que si elle porte sur la dernière liste envoyée.
  const toutes = groupes.flatMap((g) => g.lines)
  const dejaLa = toutes.filter((l) => l.alreadyHave)
  const commentees = toutes.filter((l) => l.comment)
  const partielles = toutes.filter((l) => !l.alreadyHave && l.haveQty)

  const fige = status === 'frozen' || status === 'final_sent'
  // MajorD, 01/12 : la version finale, une fois les deux côtés cochés (ou sans réponse).
  const peutFinaliser =
    !fige && (liste?.shoppingByClient ? lignes > 0 : (liste?.version ?? 0) > 0)
  const finale = () =>
    finaliser.mutate(missionId, {
      onSuccess: () => {
        setAFinaliser(false)
        toast.success('Version finale envoyée', 'La liste est figée pour vous et pour le client.')
      },
      onError: (e) =>
        toast.error(
          'La version finale n’a pas été envoyée',
          reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
        ),
    })

  const envoi = () =>
    envoyer.mutate(missionId, {
      onSuccess: () =>
        toast.success('Liste envoyée', 'Le client est prévenu dans l’application.'),
      onError: (e) =>
        toast.error(
          'La liste n’a pas été envoyée',
          reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
        ),
    })

  return (
    <Card
      title="Liste de courses"
      action={
        <button onClick={onOpenFull} className="btn btn-outline px-3 py-1.5 text-xs">
          {fige ? 'Ouvrir et exporter' : 'Ouvrir et corriger'}
        </button>
      }
    >
      {query.isPending ? (
        <SkeletonGroup className="space-y-2">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-8 rounded-xl" />
          ))}
        </SkeletonGroup>
      ) : query.isLoadingError ? (
        <p className="text-[13px] leading-relaxed text-ink-mid">
          La liste n’a pas pu être lue. Elle se calcule depuis les recettes de la
          prestation : si aucun de ses plats n’a de recette, il n’y a rien à
          calculer.
        </p>
      ) : lignes === 0 ? (
        <Empty text="Aucune ligne : les plats de cette prestation n’ont pas de recette renseignée." />
      ) : (
        <>
          <p className="mb-3 text-[13px] text-ink-mid">
            {lignes} ligne{lignes > 1 ? 's' : ''} sur {groupes.length} rayon
            {groupes.length > 1 ? 's' : ''}
            {corrigees > 0 && ` · ${corrigees} corrigée${corrigees > 1 ? 's' : ''} par vous`}
          </p>

          {liste?.shoppingByClient ? (
            <div className="mb-3 rounded-xl bg-cream-soft px-3 py-2.5">
              <p className="text-[12px] leading-relaxed text-ink-soft">
                {status === 'final_sent'
                  ? 'Version finale envoyée : le client fait les courses avec cette liste, figée.'
                  : 'Le client fait les courses : il lit cette liste dans son espace, vos corrections comprises. Envoyez la version finale quand elle est prête.'}
              </p>
              {peutFinaliser && (
                <button
                  type="button"
                  onClick={() => setAFinaliser(true)}
                  className="btn btn-primary mt-2.5 px-3 py-1.5 text-xs"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Envoyer la version finale de la liste de courses
                </button>
              )}
            </div>
          ) : (
            <div className="mb-3 rounded-xl bg-cream-soft px-3 py-2.5">
              <p className="flex flex-wrap items-center gap-1 text-[13px] font-semibold text-navy">
                {ETAT_LISTE[status]}
                <InfoPopover label="Comment marche l’envoi de la liste ?">
                  Le client coche ce qu’il a déjà, commente une ligne et vous renvoie sa
                  liste finale, autant de fois qu’il veut jusqu’à midi la veille. Ensuite
                  elle est figée : achetez ce qu’elle contient. S’il n’a rien renvoyé,
                  achetez toute la liste. Vos corrections n’arrivent chez lui qu’avec
                  « Envoyer la mise à jour ».
                </InfoPopover>
              </p>
              {liste?.deadline && (
                <p className="mt-0.5 text-[12px] text-ink-soft">
                  {new Date(liste.deadline) <= new Date()
                    ? liste.sentAt
                      ? `Figée depuis le ${longDate(liste.deadline)} à ${hour(liste.deadline)} : achetez la liste finale.`
                      : // Acceptée après midi la veille : rien n'a pu être envoyé, le client lit cette liste telle quelle.
                        'Figée : la prestation a été acceptée après la date limite. Le client voit cette liste telle quelle ; achetez-la.'
                    : `Date limite : ${longDate(liste.deadline)} à ${hour(liste.deadline)}`}
                </p>
              )}
              {liste?.pendingChanges && (
                <p className="mt-1.5 flex flex-wrap items-center gap-1 text-[12px] font-semibold text-amber-ink">
                  <span className="rounded-full bg-amber-soft px-2 py-0.5">
                    Modifications non envoyées
                  </span>
                  <InfoPopover label="Que veulent dire les modifications non envoyées ?">
                    Vos corrections sont enregistrées, mais le client voit encore la
                    dernière version envoyée. Il ne les verra qu’avec « Envoyer la mise à
                    jour » ; ses lignes dont la quantité change seront alors décochées.
                  </InfoPopover>
                </p>
              )}
              {liste?.pendingChanges && liste.changesSinceSent && (
                <ChangesSinceSent diff={liste.changesSinceSent} />
              )}
              {status === 'final_sent' && liste?.finalSentAt && (
                <p className="mt-0.5 text-[12px] text-ink-soft">
                  Envoyée le {longDate(liste.finalSentAt)} à {hour(liste.finalSentAt)}. Plus
                  rien ne change, ni chez vous ni chez le client.
                </p>
              )}
              {peutFinaliser && (
                <button
                  type="button"
                  onClick={() => setAFinaliser(true)}
                  className="btn btn-primary mt-2.5 mr-2 px-3 py-1.5 text-xs"
                >
                  <Lock className="h-3.5 w-3.5" aria-hidden />
                  Envoyer la version finale de la liste de courses
                </button>
              )}
              {!fige && (
                <button
                  type="button"
                  onClick={envoi}
                  disabled={envoyer.isPending}
                  className={`btn mt-2.5 px-3 py-1.5 text-xs disabled:opacity-50 ${peutFinaliser ? 'btn-outline' : 'btn-primary'}`}
                >
                  {envoyer.isPending ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
                  ) : (
                    <Send className="h-3.5 w-3.5" aria-hidden />
                  )}
                  {(liste?.version ?? 0) > 0 ? 'Envoyer la mise à jour' : 'Envoyer la liste au client'}
                </button>
              )}
            </div>
          )}

          {/* Lot 6 : les courses payées à part, sous mandat ; sinon « Courses faites » (lot 4). */}
          {!liste?.shoppingByClient && <GroceriesChef missionId={missionId} />}
          {!liste?.shoppingByClient && !groceriesPaidApart && (
            <GroceriesDone
              key={`${liste?.groceries?.validatedAt ?? ''}|${liste?.groceries?.amountCents ?? ''}`}
              missionId={missionId}
              groceries={liste?.groceries}
              open={groceriesOpen}
            />
          )}

          {!liste?.shoppingByClient && (liste?.version ?? 0) > 0 && !liste?.marksUpdatedAt && (
            <p className="mb-3 flex flex-wrap items-center gap-1 text-[12px] leading-relaxed text-ink-soft">
              Le client n’a pas encore répondu à cette version de la liste.
              <InfoPopover label="Pourquoi je ne vois pas ses coches ?">
                Ses coches ne s’affichent que lorsqu’elles portent sur la dernière
                liste envoyée. Après un renvoi, il doit la vérifier à nouveau.
              </InfoPopover>
            </p>
          )}
          {(dejaLa.length > 0 || partielles.length > 0 || commentees.length > 0) && (
            <div className="mb-3 space-y-2 text-[12px] leading-relaxed">
              {dejaLa.length > 0 && (
                <p className="text-ink-mid">
                  <span className="font-semibold text-navy">Déjà chez le client, à ne pas acheter :</span>{' '}
                  {dejaLa.map((l) => l.name).join(', ')}
                </p>
              )}
              {partielles.length > 0 && (
                <div className="text-ink-mid">
                  <p className="font-semibold text-navy">À acheter en moins :</p>
                  <ul className="space-y-0.5">
                    {partielles.map((l) => (
                      <li key={`${l.name}|${l.unit}`}>
                        {l.name} : il en a {displayQuantity(l.haveQty ?? 0, l.unit)}, achetez{' '}
                        <strong className="text-navy">
                          {displayQuantity(l.toBuyQty ?? l.qty, l.unit)}
                        </strong>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {commentees.length > 0 && (
                <ul className="space-y-2">
                  {commentees.map((l) => (
                    <li key={`${l.name}|${l.unit}`} className="text-ink-mid">
                      <span className="font-semibold text-navy">{l.name}</span> : « {l.comment} »
                      {!liste?.shoppingByClient && !fige && (liste?.version ?? 0) > 0 && (
                        <ReplyField
                          key={l.chefReply?.repliedAt ?? 'none'}
                          missionId={missionId}
                          line={l}
                        />
                      )}
                      {(liste?.shoppingByClient || fige) && l.chefReply && (
                        <span className="block text-ink-soft">Votre réponse : {l.chefReply.reply}</span>
                      )}
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
          <ul className="flex flex-wrap gap-1.5">
            {groupes.map((g) => (
              <li
                key={g.aisle}
                className="rounded-full bg-cream-soft px-2.5 py-1 text-xs text-navy"
              >
                {aisleLabel(g.aisle, aisles)}
                <span className="ml-1.5 tabular-nums text-ink-soft">{g.lines.length}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      <ConfirmDialog
        open={aFinaliser}
        onClose={() => setAFinaliser(false)}
        onConfirm={finale}
        pending={finaliser.isPending}
        title="Envoyer la version finale ?"
        lead="La liste telle qu’elle est maintenant part chez le client et devient la liste de référence des courses."
        detail={
          liste?.shoppingByClient || liste?.marksUpdatedAt
            ? 'Ensuite, plus rien ne change : ni vos corrections, ni les coches du client.'
            : 'Le client n’a pas encore renvoyé ses coches. Ensuite, plus rien ne change : ni vos corrections, ni ses coches.'
        }
        confirmLabel="Envoyer la version finale"
      />
    </Card>
  )
}

/** Ce qui change entre la liste envoyée et la liste en cours. */
function ChangesSinceSent({
  diff,
}: {
  diff: NonNullable<MissionShoppingList['changesSinceSent']>
}) {
  const q = (l: MissionLine) => `${l.name} (${displayQuantity(l.qty, l.unit)})`
  return (
    <ul className="mt-1 space-y-0.5 text-[12px] text-ink-mid">
      {diff.added.map((l) => (
        <li key={`a|${l.name}|${l.unit}`}>+ Ajoutée : {q(l)}</li>
      ))}
      {diff.removed.map((l) => (
        <li key={`r|${l.name}|${l.unit}`}>− Retirée : {q(l)}</li>
      ))}
      {diff.changed.map(({ before, after }) => (
        <li key={`c|${after.name}|${after.unit}`}>
          ± {after.name} : {displayQuantity(before.qty, before.unit)} →{' '}
          {displayQuantity(after.qty, after.unit)}
        </li>
      ))}
    </ul>
  )
}

/** Réponse du batch cooker au commentaire d'une ligne (280 caractères ; vide efface). */
function ReplyField({ missionId, line }: { missionId: string; line: MissionLine }) {
  const toast = useToast()
  const reply = useReplyShoppingComments()
  const [texte, setTexte] = useState(line.chefReply?.reply ?? '')
  const envoie = () =>
    reply.mutate(
      {
        id: missionId,
        replies: [{ name: line.name, unit: line.unit, reply: texte.trim() || null }],
      },
      {
        onSuccess: () => toast.success('Réponse envoyée', 'Le client est prévenu.'),
        onError: (e) =>
          toast.error(
            'La réponse n’a pas été envoyée',
            reasonText(e instanceof ApiError ? e.body : null) ?? apiMessage(e),
          ),
      },
    )
  return (
    <span className="mt-1 flex items-center gap-1.5">
      <input
        value={texte}
        onChange={(e) => setTexte(e.target.value)}
        maxLength={280}
        placeholder="Répondre au client…"
        aria-label={`Réponse à propos de ${line.name}`}
        className="input-base min-w-0 flex-1 py-1 text-[12px]"
      />
      <button
        type="button"
        onClick={envoie}
        disabled={reply.isPending || texte.trim() === (line.chefReply?.reply ?? '')}
        className="btn btn-outline px-2.5 py-1 text-xs disabled:opacity-50"
      >
        {reply.isPending ? <Loader2 className="h-3 w-3 animate-spin" aria-hidden /> : 'Répondre'}
      </button>
    </span>
  )
}
