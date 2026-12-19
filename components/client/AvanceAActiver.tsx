"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { InfoPopover } from "@/components/shared/InfoPopover";
import { useChefPaymentMethods } from "@/lib/api/bookings";
import { useMyUrssafDossier } from "@/lib/api/urssaf-dossier";

/* ─────────────────────────────────────────────────────────────────────────────
   « Avance immédiate à activer sous N jours », sur la carte « Prochaine
   session » de l'accueil (MajorD, 16/12).

   L'URSSAF refuse une demande de paiement pour une séance qui commence avant
   que le client ait confirmé son inscription (ERR_LIEN_PARTICULIER_PRESTATAIRE).
   On l'invite donc à activer l'avance avant la séance, sur une seule ligne :
   l'explication est dans l'info-bulle, jamais en texte permanent.

   Affichée seulement si le batch cooker prend l'avance, si l'API dit où elle
   en est (`advance`, null hors des modes API) et si elle n'est pas active.
   ───────────────────────────────────────────────────────────────────────────── */

const JOUR = 24 * 60 * 60 * 1000;

/** Jours pleins jusqu'au début de la session, 1 au moins ; null si elle a commencé. */
export function joursAvant(
  startsAt: string,
  maintenant: number,
): number | null {
  const reste = new Date(startsAt).getTime() - maintenant;
  if (!Number.isFinite(reste) || reste <= 0) return null;
  return Math.max(1, Math.ceil(reste / JOUR));
}

/** Les jours restants si l'invitation doit s'afficher, sinon null. */
export function useAvanceAActiver(
  chefProfileId: string | undefined,
  startsAt: string | undefined,
  maintenant: number,
): number | null {
  const { data: moyens } = useChefPaymentMethods(chefProfileId);
  const { data: dossier } = useMyUrssafDossier();
  const etat = dossier?.advance?.state;
  if (!startsAt || !moyens?.urssaf || !etat || etat === "active") return null;
  return joursAvant(startsAt, maintenant);
}

export default function AvanceAActiver({ jours }: { jours: number }) {
  return (
    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-white/15 bg-white/5 px-4 py-2.5">
      <p className="flex min-w-0 items-center gap-1 text-sm font-semibold text-white">
        Avance immédiate à activer sous {jours} {jours > 1 ? "jours" : "jour"}
        <InfoPopover
          label="Pourquoi l’activer avant la session ?"
          className="text-white/60 hover:text-white"
        >
          Activée avant le début de cette session, l’avance immédiate la fait
          payer à moitié par l’URSSAF. Sinon, elle se règle par carte ou par
          CESU.
          <br />
          <br />
          Pour l’activer, confirmez votre inscription dans l’e-mail que l’URSSAF
          vous envoie.
        </InfoPopover>
      </p>
      <Link
        href="/espace-client/compte/avance-immediate"
        className="inline-flex shrink-0 items-center gap-1.5 text-sm font-semibold text-amber hover:underline"
      >
        Activer
        <ArrowRight className="h-4 w-4" aria-hidden />
      </Link>
    </div>
  );
}
