'use client'

import { useEffect, useRef, useState } from 'react'
import Link from 'next/link'
import { ChevronLeft } from 'lucide-react'
import { useToast } from '@/components/shared/Toaster'
import { useStartPlan, useSwapDishes, type LastSession, type MealPlan } from '@/lib/api/meal-plan'
import {
  MAX_PHOTO_BASE64,
  reponse,
  useAskAssistant,
  useConfirmAllergy,
  useCookFridge,
  useFil,
  useReadFridgePhoto,
  type AllergyCard,
  type AssistantAnswer,
  type AssistantReply,
  type Bulle,
  type FridgeItem,
} from '@/lib/api/menu-assistant'
import { useMeProfile } from '@/lib/api/me-profile'
import { apiMessage } from '@/lib/api/messages'
import { optimizePhoto } from '@/lib/api/optimize-photo'
import type { ClientProfile } from '@/lib/api/types'
import { de, enumere, prenomDe } from '@/lib/client/menu-semaine'
import { displayQuantity } from '@/lib/recipe-fields'
import {
  BulleArtemis,
  BulleClient,
  CarteAllergie,
  EnTrainDeLire,
  MenuPropose,
  Paragraphes,
  PlatsChanges,
} from './Bulles'
import { FrigoLu } from './FrigoLu'
import { MenuPrepare, menuPrepare } from './MenuPrepare'
import { Saisie } from './Saisie'

const DEBUT_FRIGO = 'Dans mon frigo :\n'

/** En base64, sous la limite de l'API : on réduit encore si la photo pèse trop. */
async function lirePhoto(fichier: File): Promise<{ mimeType: string; base64: string } | null> {
  for (const cote of [1280, 1024, 768]) {
    const leger = await optimizePhoto(fichier, cote)
    if (!/^image\/(jpeg|png|webp)$/.test(leger.type)) return null
    const octets = new Uint8Array(await leger.arrayBuffer())
    if (octets.length * 1.34 > MAX_PHOTO_BASE64) continue
    let texte = ''
    for (let i = 0; i < octets.length; i += 0x8000) {
      texte += String.fromCharCode(...octets.subarray(i, i + 0x8000))
    }
    return { mimeType: leger.type, base64: btoa(texte) }
  }
  return null
}

export function AssistantMenu({
  plan,
  derniere,
}: {
  plan: MealPlan
  derniere: LastSession | null
}) {
  const [prepare] = useState(() => menuPrepare(plan))
  const { fil, changer } = useFil()
  const [saisie, setSaisie] = useState('')
  const [lecture, setLecture] = useState(false)
  const toast = useToast()
  const demander = useAskAssistant()
  const photo = useReadFridgePhoto()
  const cuisiner = useCookFridge()
  const confirmer = useConfirmAllergy()
  const echanger = useSwapDishes()
  const commencer = useStartPlan()
  const profil = useMeProfile()
  const fiche =
    profil.data?.profileType === 'client' ? (profil.data.profile as ClientProfile | null) : null

  const prenom = prenomDe(plan.chef.displayName)
  const enLecture =
    lecture || demander.isPending || photo.isPending || cuisiner.isPending || confirmer.isPending
  const occupe = enLecture || echanger.isPending || commencer.isPending

  // La dernière bulle reste sous les yeux, au-dessus de la zone de saisie.
  const fin = useRef<HTMLDivElement>(null)
  const nombre = fil.length
  useEffect(() => {
    if (nombre) fin.current?.scrollIntoView({ block: 'end' })
  }, [nombre, enLecture])

  const ajouter = (...bulles: Bulle[]) => changer((avant) => [...avant, ...bulles])
  const duClient = (texte: string): Bulle => ({ id: crypto.randomUUID(), de: 'client', texte })
  const dArtemis = (reply: AssistantReply, origine = '', liens = false): Bulle => ({
    id: crypto.randomUUID(),
    de: 'artemis',
    reply,
    origine,
    liens,
  })
  /** On y a répondu : ses boutons s'effacent. */
  const clore = (id: string) =>
    changer((avant) => avant.map((b) => (b.id === id && b.de === 'artemis' ? { ...b, close: true } : b)))

  const suite = (origine: string) => ({
    onSuccess: ({ reply }: AssistantAnswer) => ajouter(dArtemis(reply, origine, reply.planChanged && !reply.menu)),
    onError: (e: unknown) =>
      ajouter(dArtemis(reponse(apiMessage(e, 'Je n’ai pas pu répondre. Réessayez dans un instant.')), origine)),
  })

  function envoyer(message: string) {
    const texte = message.trim()
    if (!texte || occupe) return
    setSaisie('')
    ajouter(duClient(texte))
    demander.mutate(texte, suite(texte))
  }

  async function envoyerPhoto(fichier: File) {
    if (occupe) return
    setLecture(true)
    const image = await lirePhoto(fichier).catch(() => null)
    setLecture(false)
    if (!image) {
      toast.error('Cette photo ne se lit pas', 'Essayez une photo prise avec l’appareil du téléphone.')
      return
    }
    ajouter(duClient('Photo de mon frigo'))
    photo.mutate(image, suite(''))
  }

  function cuisinerFrigo(id: string, items: FridgeItem[]) {
    clore(id)
    const lignes = items.map((item) =>
      item.qty === null
        ? item.name
        : `${displayQuantity(item.qty, item.unit === 'piece' ? null : item.unit)} ${item.name}`.trim(),
    )
    const texte = `${DEBUT_FRIGO}${lignes.join('\n')}`
    ajouter(duClient(texte))
    cuisiner.mutate(items, suite(texte))
  }

  function confirmerAllergie(id: string, card: AllergyCard, origine: string) {
    confirmer.mutate(card, {
      onSuccess: ({ reply }) => {
        clore(id)
        ajouter(duClient('Confirmer l’allergie'), dArtemis(reply, '', reply.planChanged))
        // Le message disait autre chose aussi : on y répond maintenant que c'est sûr.
        if (card.more) demander.mutate(origine, suite(origine))
      },
      onError: (e) =>
        toast.error('L’allergie n’est pas enregistrée', apiMessage(e, 'Réessayez dans un instant.')),
    })
  }

  function annulerAllergie(id: string, card: AllergyCard) {
    clore(id)
    ajouter(
      duClient('Annuler'),
      dArtemis(
        reponse(
          `D’accord, je n’ajoute rien à vos allergies. **Aucun plat n’est vérifié pour : ${enumere(card.labels)}.**`,
          'Si c’est un goût et non une allergie, écrivez par exemple « je n’aime pas » suivi du produit.',
        ),
      ),
    )
  }

  function prendreMenu(id: string, mealIds: string[]) {
    commencer.mutate(
      { serviceOfferId: plan.offer.id, mealIds },
      {
        onSuccess: () => {
          clore(id)
          ajouter(duClient('Mettre ce menu'), dArtemis(reponse('C’est fait : votre menu est prêt.'), '', true))
        },
        onError: (e) =>
          toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
      },
    )
  }

  const jour = plan.items[1]?.day ?? plan.items[0]?.day ?? 'mercredi'
  const puces = [
    `${jour.charAt(0).toUpperCase()}${jour.slice(1)} végétarien`,
    'Sans arachide',
    'Plus rapide',
  ]

  return (
    <div className="mx-auto flex min-h-[calc(100dvh-10rem)] max-w-3xl flex-col lg:min-h-[calc(100dvh-9rem)]">
      <Link href="/espace-client/ma-semaine" className="btn btn-outline mb-4 self-start">
        <ChevronLeft className="h-4 w-4" aria-hidden />
        Menu
      </Link>

      <div role="log" aria-label="Conversation avec l’assistant" className="flex-1 space-y-3 pb-6">
        {prepare && (
          <MenuPrepare plan={plan} prepare={prepare} derniere={derniere} occupe={occupe} />
        )}

        <BulleArtemis>
          <Paragraphes
            textes={[
              `Dites-moi ce que vous voulez changer, collez une liste d’envies, ou écrivez ce qu’il y a dans votre frigo : je compose le menu avec les plats ${de(prenom)}.`,
            ]}
          />
          <p className="text-[13px] leading-relaxed text-ink-soft">
            Je suis Artemis, l’assistant automatique de Lab’s Food. Vos messages ne sont pas
            conservés.
          </p>
        </BulleArtemis>

        {fil.map((bulle) => {
          if (bulle.de === 'client') return <BulleClient key={bulle.id} texte={bulle.texte} />
          const { reply, close, origine } = bulle
          const { allergy, proposal, menu, fridge, maybeAllergy } = reply
          if (allergy) {
            return (
              <CarteAllergie
                key={bulle.id}
                card={allergy}
                paragraphs={reply.paragraphs}
                consenti={fiche?.healthConsentVersion === allergy.consent.version}
                close={close}
                occupe={occupe}
                onConfirmer={() => confirmerAllergie(bulle.id, allergy, origine)}
                onAnnuler={() => annulerAllergie(bulle.id, allergy)}
              />
            )
          }
          // Le menu proposé se lit entre l'annonce et les précisions, comme une liste.
          const avant = menu || fridge ? reply.paragraphs.slice(0, 1) : reply.paragraphs
          const apres = reply.paragraphs.slice(avant.length)
          return (
            <BulleArtemis key={bulle.id} large={!!(menu || fridge || reply.changes.length)}>
              <Paragraphes textes={avant} />
              {reply.changes.length > 0 && <PlatsChanges changes={reply.changes} />}
              {menu && (
                <MenuPropose
                  menu={menu}
                  close={close}
                  occupe={occupe}
                  onPrendre={(ids) => prendreMenu(bulle.id, ids)}
                  onModifier={() => {
                    clore(bulle.id)
                    setSaisie(origine)
                  }}
                >
                  <Paragraphes textes={apres} />
                </MenuPropose>
              )}
              {fridge && !close && (
                <FrigoLu
                  items={fridge}
                  occupe={occupe}
                  onValider={(items) => cuisinerFrigo(bulle.id, items)}
                />
              )}
              {!menu && <Paragraphes textes={apres} />}
              {proposal && !close && (
                <div className="flex flex-wrap gap-2 pt-0.5">
                  <button
                    type="button"
                    className="btn btn-amber"
                    disabled={occupe}
                    onClick={() =>
                      echanger.mutate(proposal.swaps, {
                        onSuccess: () => {
                          clore(bulle.id)
                          ajouter(
                            duClient(proposal.accept),
                            dArtemis(reponse('C’est fait, votre menu est à jour.'), '', true),
                          )
                        },
                        onError: (e) =>
                          toast.error('Le menu n’a pas changé', apiMessage(e, 'Réessayez dans un instant.')),
                      })
                    }
                  >
                    {proposal.accept}
                  </button>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={occupe}
                    onClick={() => {
                      clore(bulle.id)
                      ajouter(duClient(proposal.decline), dArtemis(reponse(...proposal.declined)))
                    }}
                  >
                    {proposal.decline}
                  </button>
                </div>
              )}
              {maybeAllergy && !close && (
                <p className="text-[13px] leading-relaxed text-ink-mid">
                  Je l’ai compris comme un goût.{' '}
                  <button
                    type="button"
                    disabled={occupe}
                    onClick={() => {
                      clore(bulle.id)
                      envoyer(`Allergie : ${maybeAllergy.labels.join(', ')}`)
                    }}
                    className="font-semibold text-red-700 underline underline-offset-2"
                  >
                    C’est une allergie
                  </button>
                </p>
              )}
              {menu?.kind === 'fridge' && (
                <p className="text-[13px] leading-relaxed text-ink-soft">
                  Les allergies de votre profil restent appliquées.
                </p>
              )}
              {bulle.liens && (
                <p className="flex gap-4 text-sm font-semibold text-amber-ink">
                  <Link href="/espace-client/ma-semaine" className="underline underline-offset-2">
                    Voir le menu
                  </Link>
                  <Link href="/espace-client/ma-semaine/courses" className="underline underline-offset-2">
                    Voir les courses
                  </Link>
                </p>
              )}
            </BulleArtemis>
          )
        })}
        {enLecture && <EnTrainDeLire />}
        {/* La marge garde la dernière bulle au-dessus de la saisie et de la navigation. */}
        <div ref={fin} className="scroll-mb-64" />
      </div>

      <Saisie
        valeur={saisie}
        onChange={setSaisie}
        onEnvoyer={() => envoyer(saisie)}
        onPhoto={(fichier) => void envoyerPhoto(fichier)}
        occupe={occupe}
        placeholder="Écrivez ou dictez"
        puces={
          <>
            {puces.map((texte) => (
              <button
                key={texte}
                type="button"
                className="btn btn-outline !rounded-full !px-3.5 text-[13px]"
                disabled={occupe}
                onClick={() => envoyer(texte)}
              >
                {texte}
              </button>
            ))}
            <button
              type="button"
              className="btn btn-outline !rounded-full !px-3.5 text-[13px]"
              disabled={occupe}
              onClick={() => setSaisie(DEBUT_FRIGO)}
            >
              Cuisiner mon frigo
            </button>
          </>
        }
      />
    </div>
  )
}
