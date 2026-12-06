/**
 * Un aliment « sans gluten » ou « sans lactose » peut avoir croisé l'allergène en
 * cuisine : la fiche le dit, comme l'étiquette d'un produit (§4.8).
 */
export const TRACES_DIETS = new Set(['gluten-free', 'lactose-free'])

export const TRACES_NOTE = 'traces possibles pendant la préparation'

export const TRACES_PHRASE = 'Traces possibles pendant la préparation'

/** Les régimes que calcule la liste commune et ceux que l'on déclare (§4.8). */
export const DIET_LABEL: Record<string, string> = {
  vegetarian: 'Végétarien',
  vegan: 'Végétalien',
  'no-pork': 'Sans porc',
  pescetarian: 'Pescétarien',
  'gluten-free': 'Sans gluten',
  'lactose-free': 'Sans lactose',
  halal: 'Halal',
  kosher: 'Casher',
}

/* ─────────────────────────────────────────────────────────────────────────────
   Choix d'un batch cooker et de sa carte de la semaine.

   Le même parcours sert deux fois : sur la page publique `/menu`, et dans la
   réservation de l'espace client. Il est donc ici, et pas dans l'une des deux
   pages — sinon les deux divergent au premier ajustement, et le client ne
   retrouve pas ce qu'il a vu avant de se connecter.

   Seule l'action finale change : la page publique envoie vers la connexion,
   l'espace client enchaîne sur la suite de la réservation. D'où `renderAction`.

   Les filtres passent par l'API, qui les comprend tous : c'est elle qui sait
   quels batch cookers couvrent une zone et lesquels ont encore de la place.
   Filtrer une page déjà reçue donnerait des résultats faux dès la deuxième.
   ───────────────────────────────────────────────────────────────────────────── */

export const MAX_DISHES = 7
