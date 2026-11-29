# Retours de recette du 29/11 : allergènes, courses, tarifs, prestations

Décisions de Duval le 29/11, sur quatre choix proposés. Trois dépôts : site, API, console.

## Ce qui n'allait pas, et pourquoi

| Retour | Cause trouvée |
|---|---|
| Le client ne reçoit jamais sa liste de courses | Depuis LF-BackEnd#129 le client ne lit que la version **envoyée**, et l'envoi est refusé quand il fait les courses. Vérifié sur DEV, LF-2026-0018 : 8 lignes calculées, 0 envoi. |
| « Courses faites par le client » alors que le batch cooker a cliqué sur les courses | L'étape « Je commence les courses » s'offrait aussi quand le client les fait. |
| 18 € par personne qui n'apparaissent nulle part | Règle globale de la console (2 personnes, puis 18 €), invisible du batch cooker. L'écran démarrait à 3 personnes : le supplément s'ajoutait tout seul. |
| 20 portions au prix de 2 | Seules les personnes étaient facturées. |
| « 3 plats », « 3 plats sur 3 » | Le récapitulatif redisait les plats et les courses sur la ligne de la formule. |
| Réservation bloquée par un allergène | Règle du lot 1 (LF-0208), choisie alors par prudence. |

## Décisions

1. **Allergènes : prévenir, la décision revient au client.**
   - Un plat qui contient un allergène déclaré, ou dont les allergènes ne sont pas vérifiés, se réserve si le client coche « J'ai compris, je réserve quand même ».
   - L'API l'exige plat par plat (`acknowledgedMealIds`), garde la date (`booking_meals.allergy_ack_at`) et la journalise sans allergène.
   - L'accord ne vaut ni pour une allergie déclarée depuis, ni pour un allergène que le plat ne contenait pas.
   - Un batch cooker ou un admin ne peut pas accepter à la place du client.
   - Répondre une fois à « vos allergies » reste obligatoire (« Aucune » suffit).
   - Cela change LF-0208 et LF-0229.
2. **Portions : réglées par le batch cooker, offre par offre.**
   - Personnes comprises, prix d'une personne en plus, portions comprises par plat, prix d'une portion en plus.
   - Une personne payée en plus apporte ses portions : la part de chaque personne comprise, arrondie au-dessus. On ne paie jamais la même portion deux fois.
   - Sans réglage : la règle de la console pour les personnes, des portions libres. Les offres existantes ne changent donc pas.
   - Aucun prix ne se calcule dans le site : `GET /service-offers/{id}/price`.
3. **Liste de courses du client : automatique.** Visible dès la confirmation, à jour des corrections. Ce que le batch cooker apporte est à part. Une notification (`shopping_list.ready`) part dans l'heure.
4. **Prestations : pastilles de statut cliquables**, plus la recherche et les vues Cartes / Liste. « Livrée » devient « Réalisée » partout.

## Décidé en chemin

- Une offre sans courses les laisse toujours au client, quoi qu'envoie l'appelant.
- La réservation démarre aux personnes et portions comprises, plus à 3.
- Toutes les prestations se chargent, page après page. L'API les rend de la plus ancienne à la plus récente : 50 cachaient les prochaines.

## Hors de ce lot

Monaco, et les courses en option du batch cooker.
