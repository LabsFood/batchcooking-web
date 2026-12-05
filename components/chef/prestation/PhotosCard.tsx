'use client'

import { useRef, useState } from 'react'
import { Camera, Loader2, Trash2 } from 'lucide-react'
import { Card } from '@/components/chef/ChefPage'
import ConfirmDialog from '@/components/shared/ConfirmDialog'
import { useToast } from '@/components/shared/Toaster'
import {
  checkPhoto,
  photoMessage,
  useAddBookingPhoto,
  useRemoveBookingPhoto,
  type Booking,
} from '@/lib/api/bookings'

// ── Les photos de la session ────────────────────────────────────────────────

/**
 * Plats dressés, contenants étiquetés, cuisine rendue.
 *
 * Même trio que partout ailleurs, et la même compression avant l'envoi
 * (`optimize-photo.ts`). Elles accompagnent le compte rendu du client.
 */
export function PhotosCard({ booking: m }: { booking: Booking }) {
  const toast = useToast()
  const ajouter = useAddBookingPhoto()
  const retirer = useRemoveBookingPhoto()
  const champ = useRef<HTMLInputElement>(null)
  const [erreur, setErreur] = useState<string | null>(null)
  const [aRetirer, setARetirer] = useState<string | null>(null)

  const photos = m.photos ?? []

  function choisir(files: FileList | null) {
    setErreur(null)
    const file = files?.[0]
    if (!file) return
    const probleme = checkPhoto(file)
    if (probleme) {
      setErreur(probleme)
      return
    }
    ajouter.mutate(
      { id: m.id, file },
      {
        onSuccess: () => {
          if (champ.current) champ.current.value = ''
          toast.success('Photo ajoutée')
        },
        onError: (e) => setErreur(photoMessage(e)),
      },
    )
  }

  return (
    <Card
      title="Photos de la prestation"
      action={
        <button
          onClick={() => champ.current?.click()}
          disabled={ajouter.isPending}
          className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-navy px-3 py-1.5 text-xs font-semibold text-navy hover:bg-navy hover:text-white disabled:opacity-55"
        >
          {ajouter.isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden />
          ) : (
            <Camera className="h-3.5 w-3.5" aria-hidden />
          )}
          Ajouter
        </button>
      }
    >
      <input
        ref={champ}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        onChange={(e) => choisir(e.target.files)}
      />
      <p className="mb-3 text-[13px] leading-relaxed text-ink-mid">
        Plats dressés, contenants étiquetés, cuisine rendue : elles accompagnent
        le compte rendu du client. JPG, PNG ou WebP, 20 Mo au plus.
      </p>

      {erreur && (
        <p role="alert" className="mb-3 text-[13px] text-red-700">
          {erreur}
        </p>
      )}

      {photos.length === 0 ? (
        <button
          onClick={() => champ.current?.click()}
          className="flex w-full flex-col items-center gap-2 rounded-xl border-[1.5px] border-dashed border-[rgba(31,42,55,0.2)] px-4 py-8 text-center transition-colors hover:border-amber hover:bg-amber-soft/20"
        >
          <Camera className="h-5 w-5 text-ink-soft" aria-hidden />
          <span className="text-sm font-semibold text-navy">
            Ajouter vos premières photos
          </span>
        </button>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3">
          {photos.map((p) => (
            <li key={p.id} className="group relative overflow-hidden rounded-xl bg-cream-soft">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={p.url}
                alt={p.caption ?? ''}
                className="aspect-[4/3] w-full object-cover"
              />
              <button
                onClick={() => setARetirer(p.id)}
                aria-label={`Retirer ${p.caption ?? 'la photo'}`}
                className="absolute right-1 top-1 flex h-10 w-10 items-center justify-center rounded-full bg-navy/75 text-white opacity-0 transition-opacity hover:bg-navy focus-visible:opacity-100 group-hover:opacity-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
        </ul>
      )}

      <ConfirmDialog
        open={aRetirer !== null}
        onClose={() => setARetirer(null)}
        onConfirm={() =>
          aRetirer &&
          retirer.mutate(
            { id: m.id, photoId: aRetirer },
            {
              onSuccess: () => {
                setARetirer(null)
                toast.success('Photo retirée')
              },
              onError: () => toast.error('La photo n’a pas été retirée'),
            },
          )
        }
        pending={retirer.isPending}
        tone="danger"
        title="Retirer cette photo ?"
        lead="Elle disparaît du compte rendu que le client consulte."
        detail="C’est définitif : il faudra la renvoyer pour la retrouver."
        confirmLabel="Retirer la photo"
      />
    </Card>
  )
}
