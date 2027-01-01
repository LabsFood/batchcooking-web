export type ProfilePrefs = {
  diets: string[]
  allergies: string[]
  dislikes: string[]
  favorites: string[]
  spiceLevel: 1 | 2 | 3 | 4 | 5
  household: { adults: number; kids: number }
  kitchenNotes: string
}

/** Le foyer proposé tant que le client n'a rien enregistré. */
export const FOYER_PAR_DEFAUT: ProfilePrefs['household'] = { adults: 2, kids: 1 }
