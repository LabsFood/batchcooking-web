/* ─────────────────────────────────────────────────────────────────────────────
   Ce que dit l'écran quand l'API refuse (module Recettes, lots 0 à 5).

   L'API répond `{ code, message, ...détails }`. Le texte affiché se choisit
   d'après `code`, jamais d'après `message`, qui reste en anglais pour les
   développeurs. Textes repris du catalogue des popovers, à relire par le
   produit.
   ───────────────────────────────────────────────────────────────────────────── */

export const REASON_TEXT = {
  ALLERGIES_NOT_DECLARED:
    'Indiquez vos allergies, ou « aucune », pour valider un menu. Sans cette réponse, nous ne pouvons pas vérifier la sécurité du menu.',
  ALLERGEN_CONFLICT:
    'Un plat contient un allergène déclaré.',
  ALLERGEN_ACKNOWLEDGED:
    'Le client a été prévenu de l’allergène d’un plat et l’a réservé en connaissance de cause.',
  ALLERGENS_UNVERIFIED:
    'Les allergènes d’un plat ne sont pas encore vérifiés par le batch cooker.',
  HEALTH_CONSENT_REQUIRED:
    'Pour enregistrer vos allergies, acceptez le texte de consentement tel qu’il est affiché.',
  CUSTOM_ALLERGIES:
    'Une allergie écrite en toutes lettres ne se vérifie pas automatiquement : le batch cooker la lit et en tient compte lui-même.',
  RECIPE_NOT_READY: 'La fiche n’est pas prête : les éléments manquants sont listés un par un.',
  INGREDIENT_TO_VERIFY:
    'Cet ingrédient est encore à vérifier : relisez-le, puis indiquez qu’il est vérifié.',
  STEP_TYPE_MISSING:
    'Chaque étape a un type : préparation, cuisson, refroidissement ou mise en boîte.',
  ALLERGENS_REQUIRED:
    'Déclarez les allergènes du plat, ou la mention « aucun des 14 allergènes ».',
  // BLK-32, décision du 13/11 : la photo bloque la publication.
  PHOTO_MISSING: 'Une vraie photo du plat est nécessaire pour publier, pas une image générée.',
  MENU_FROZEN: 'Le menu est figé : les plats ne changent plus avant la prestation.',
  // Recettes lot 3.
  EAT_BEFORE_CLOSED:
    'Les dates « à manger avant » se modifient jusqu’à 24 h après la fin de la prestation.',
  CONSERVATION_NOT_READY: 'La fiche de conservation est disponible une fois la session réalisée.',
  // Recettes lot 4.
  GROCERIES_NOT_OPEN:
    'Les courses se valident sur une prestation confirmée, en courses ou en cuisine.',
  SHOPPING_LIST_NOT_SENT: 'Le batch cooker n’a pas encore envoyé la liste de courses.',
  SHOPPING_LIST_FROZEN: 'La date limite est passée : la liste ne peut plus être modifiée.',
  SHOPPING_LIST_UPDATED:
    'Le batch cooker vient de mettre la liste à jour : vérifiez-la, puis renvoyez-la.',
  SHOPPING_BY_CLIENT:
    'Le client fait les courses lui-même pour cette prestation : il n’y a ni envoi ni étape courses.',
  PORTION_PRICE_WITHOUT_PORTIONS:
    'Le prix d’une portion en plus demande d’abord un nombre de portions comprises.',
  // Mon frigo, les notes et « Ce qu'Artemis retient » (22/12).
  FRIDGE_DISH_NOT_FOUND: 'Ce plat n’est plus dans votre frigo.',
  MEMO_NOT_FOUND: 'Cette note est déjà supprimée.',
  TOO_MANY_MEMOS: 'Vous avez déjà 20 notes en attente : cochez-en ou supprimez-en une.',
  TASTE_NOTE_NOT_FOUND: 'Artemis l’a déjà oublié.',
  CONSENT_REQUIRED: 'Le texte de l’accord a changé : rechargez la page pour le relire.',
  // Protection contre les robots (28/12).
  ACCOUNT_BLOCKED: 'Votre compte est bloqué. Écrivez-nous si vous pensez que c’est une erreur.',
  AI_DAILY_LIMIT: 'Artemis ne peut plus répondre aujourd’hui. Revenez demain, ou continuez sans son aide.',
  AI_PAUSED: 'Artemis est en pause pour le moment. Continuez sans son aide, ou réessayez plus tard.',
  // Codes promo, parrainage et cartes cadeaux (23/12). Un code inconnu, arrêté, terminé
  // ou déjà utilisé reçoit la même phrase : on n'aide pas à deviner.
  CODE_FORMAT: 'Ce code n’est pas complet. Vérifiez-le, puis réessayez.',
  CODE_NOT_VALID: 'Ce code n’est pas valable. Vérifiez-le ou essayez-en un autre.',
  CODE_IS_YOURS: 'C’est votre code : partagez-le, il ne peut pas servir à vos sessions.',
  CODE_MIN_ORDER: 'Le total de votre session est trop petit pour ce code.',
  CODE_NEW_CLIENTS_ONLY: 'Ce code est réservé à une première session.',
  CODE_NOT_HERE: 'Ce code ne s’applique pas à ce batch cooker ou à cette ville.',
  CODE_OWN_CLIENT: 'Ce code ne s’applique pas aux sessions avec ce batch cooker.',
  CODE_ATTEMPTS_BLOCKED:
    'Trop d’essais. Réessayez dans 15 minutes, ou écrivez-nous depuis la messagerie.',
  GIFT_CARD_NOT_FOUND: 'Cette carte cadeau est introuvable. Rechargez la page.',
  GIFT_CARDS_NOT_SOLD: 'Les cartes cadeaux ne sont pas en vente pour le moment.',
  GIFT_CARDS_UNAVAILABLE:
    'Les cartes cadeaux ne sont pas disponibles pour le moment. Réessayez un peu plus tard.',
  LIMIT_REACHED: 'Limite atteinte.',
  AI_FORMAT_INVALID:
    'La recette proposée ne respecte pas le format standard, même après plusieurs essais. Essayez une autre demande.',
  DUPLICATE_INGREDIENT_LINE:
    'Un même ingrédient figure sur plusieurs lignes : fusionnez-les en une seule.',
  RECIPE_CONFLICT:
    'Cette recette a été modifiée ailleurs (un autre onglet, ou Lab’s Food a mis à jour un ingrédient). Rechargez pour voir la dernière version.',
  INGREDIENT_NOT_LINKED:
    'Des ingrédients ne sont pas reliés à la liste commune : reliez-les avant de confirmer les allergènes.',
  INGREDIENT_ALREADY_LISTED: 'Cet ingrédient figure déjà dans la liste : reliez-le plutôt que de le recréer.',
  INGREDIENT_CAP_REACHED:
    'Vous avez créé beaucoup d’ingrédients ces dernières 24 heures : réessayez plus tard.',
  INGREDIENT_NOT_PENDING:
    'Cet ingrédient a été validé ou remplacé entre-temps : rechargez la page.',
  TIER_CANNOT_PUBLISH: 'Votre palier ne permet pas encore de publier.',
  ADDRESS_CITY_MISMATCH:
    'Cette ville ne correspond pas au code postal. Choisissez la commune dans la liste.',
  CONTRACT_CONSENT_REQUIRED:
    'Cochez les cases demandées pour commander : elles valent acceptation du contrat.',
  WITHDRAWAL_NOT_CONCLUDED:
    'Cette prestation n’est pas encore payée : vous pouvez l’annuler sans frais.',
  WITHDRAWAL_ALREADY_SENT: 'Votre rétractation a déjà été envoyée.',
  BOOKING_CANCELLED: 'Cette prestation est annulée.',
  WITHDRAWAL_PERIOD_OVER: 'Le délai de rétractation de 14 jours est passé.',
  WITHDRAWAL_EXECUTED:
    'La prestation a été entièrement réalisée à votre demande : le droit de rétractation ne s’applique plus.',
  CHANGED_MEANWHILE: 'La prestation vient de changer : rechargez la page et réessayez.',
  DOCUMENT_NOT_FOUND: 'Ce document n’est pas disponible pour cette prestation.',
  MEAL_COUNT_MISMATCH:
    'Cette formule comprend un nombre fixe de plats : choisissez-en exactement autant sur la carte.',
  EXTRA_MEALS_NOT_OFFERED:
    'Cette formule a un nombre de plats fixe : elle ne prend pas de plat en plus.',
  GEO_UNAVAILABLE:
    'La vérification de l’adresse est momentanément indisponible. Réessayez dans quelques minutes.',
  // Réservation (POST /me/bookings) : l'API répond en anglais, l'écran dit pourquoi.
  SLOT_UNAVAILABLE:
    'Le batch cooker n’est pas disponible sur ce créneau. Choisissez un autre horaire ou une autre date.',
  CHEF_CLOSED_ON_DATE: 'Le batch cooker ne travaille pas ce jour-là. Choisissez une autre date.',
  OFFER_NOT_FOUND:
    'Cette prestation n’est plus proposée. Rechargez la page pour voir celles qui le sont.',
  // Sessions régulières (27/12).
  SERIES_DISABLED:
    'Les sessions régulières ne sont pas ouvertes pour le moment. Choisissez « Une seule fois » pour réserver.',
  SERIES_NEEDS_PAYMENT_METHOD: 'Choisissez un moyen de paiement pour réserver régulièrement.',
  SERIES_NOT_FOUND: 'Ces sessions régulières sont introuvables. Rechargez la page.',
  SERIES_ENDED: 'Ces sessions régulières sont déjà arrêtées. Rechargez la page.',
  SERIES_DATE_NOT_FOUND: 'Cette date est introuvable. Rechargez la page.',
  SERIES_DATE_CLOSED:
    'Cette date est déjà confirmée, ou son créneau a été libéré. Rechargez la page pour voir où vous en êtes.',
  SERIES_DATE_TOO_SOON:
    'Cette date est trop proche pour être confirmée à temps. Choisissez un jour plus tard.',
  SERIES_DATE_TOO_FAR: 'Choisissez un jour à moins d’un mois de la date prévue.',
  SERIES_DATE_UNKNOWN: 'Les dates ont changé. Rechargez la page, puis choisissez à nouveau.',
  SERIES_PAUSE_INVALID: 'Choisissez un jour de reprise après aujourd’hui.',
  SERIES_UNPAID:
    'Une session précédente reste à payer. Réglez-la, puis revenez confirmer celle-ci.',
  FORMULE_UNAVAILABLE: 'Cette formule n’est plus proposée.',
  MEAL_UNAVAILABLE:
    'Un des plats choisis n’est plus proposé. Retirez-le de votre sélection, puis réessayez.',
  SAME_PERSON: 'Vous ne pouvez pas réserver vos propres prestations.',
  // Le menu de la semaine (/me/meal-plan).
  MEAL_PLAN_NOT_FOUND: 'Ce menu n’existe plus : il a été réservé ou recommencé. Rechargez la page.',
  MEAL_PLAN_ITEM_NOT_FOUND: 'Ce plat a changé entre-temps. Rechargez la page pour voir le menu à jour.',
  MEAL_PLAN_FULL:
    'Votre formule n’a pas de plat en plus. Remplacez un plat, ou changez de formule.',
  NO_COMPATIBLE_DISH:
    'Ce batch cooker n’a pas d’autre plat qui convienne à votre foyer.',
  CARD_ONLY_OUTSIDE_FRANCE:
    'À Monaco, la prestation se règle par carte bancaire, sauf si vous êtes fiscalement rattaché à la France (à indiquer dans votre compte).',
  URSSAF_NOT_ACCEPTED:
    'Ce batch cooker ne propose pas l’avance immédiate. Choisissez un autre moyen de paiement.',
  // Les autres refus qu'un client ou un batch cooker peut rencontrer (08/12) :
  // l'API les écrit en anglais pour les développeurs. Chaque texte dit ce qui se
  // passe, puis ce qu'il faut faire.
  ADDRESS_OUTSIDE_FRANCE:
    'L’avance immédiate ne concerne qu’un logement en France. À Monaco, choisissez la carte bancaire.',
  ALREADY_PAID: 'Cette prestation est déjà réglée : vous n’avez rien à payer.',
  ATTACHMENT_NOT_FOUND: 'Cette pièce jointe n’est plus disponible. Rechargez la conversation.',
  BOOKING_DISPUTED:
    'Cette prestation fait l’objet d’un litige : Lab’s Food vous dira ce qui reste à payer. Vous n’avez rien à faire pour l’instant.',
  BOOKING_LOCKED:
    'Cette réservation ne peut plus être modifiée. Annulez-la, ou écrivez-nous depuis la messagerie.',
  BOOKING_NOT_FOUND:
    'Cette réservation est introuvable. Rechargez la page, ou retrouvez-la dans vos commandes.',
  BOOKING_NOT_RESCHEDULABLE:
    'Une prestation confirmée se déplace jusqu’à 48 h avant son début, vers un créneau à plus de 48 h. Choisissez un autre créneau, ou écrivez à votre interlocuteur dans la messagerie.',
  BOOKING_PAID:
    'Un paiement a déjà été fait pour cette réservation : seule Lab’s Food peut l’annuler. Écrivez-nous depuis la messagerie.',
  BOOKING_STARTED:
    'La prestation a commencé : seule Lab’s Food peut l’annuler. Écrivez-nous depuis la messagerie.',
  CARD_NOT_SAVED:
    'Votre carte n’est pas encore enregistrée. Terminez l’étape sur la page de la carte, puis réessayez.',
  CARD_SETUP_MISMATCH:
    'La carte enregistrée ne correspond pas à cette commande. Recommencez l’enregistrement de la carte.',
  CESU_NOT_ACCEPTED:
    'Le CESU préfinancé n’est pas disponible pour cette prestation. Choisissez un autre moyen de paiement.',
  CHEF_ACCOUNT_NOT_READY:
    'Votre batch cooker ne peut pas encore être payé par carte. Choisissez un autre moyen de paiement, ou réessayez plus tard.',
  CONVERSATION_NOT_FOUND: 'Cette conversation est introuvable. Rechargez la messagerie.',
  DOCUMENT_STORAGE_UNAVAILABLE:
    'Ce document n’est pas disponible pour le moment. Réessayez dans quelques minutes.',
  GROCERIES_BOOKING_CLOSED:
    'Cette prestation est terminée ou annulée : la carte des courses ne peut plus être enregistrée.',
  GROCERIES_METHOD_NOT_ALLOWED: 'Les courses se règlent uniquement par carte bancaire.',
  GROCERIES_NOT_APPLICABLE:
    'Pour cette prestation, le batch cooker ne fait pas les courses : il n’y a rien à payer à part.',
  GROCERY_CANCEL_CLOSED:
    'L’heure limite est passée : les courses ne peuvent plus être annulées. Écrivez à votre batch cooker si besoin.',
  GROCERY_CARD_LOCKED:
    'La carte des courses ne peut plus être changée : le Budget Courses est déjà réservé dessus.',
  GROCERY_CARD_MISSING: 'Enregistrez d’abord la carte qui paiera les courses.',
  GROCERY_CARD_NOT_SAVED:
    'Votre carte n’est pas encore enregistrée. Terminez l’étape sur la page de la carte, puis réessayez.',
  GROCERY_SETUP_MISMATCH:
    'La carte enregistrée ne correspond pas à ces courses. Recommencez l’enregistrement de la carte.',
  GROCERY_CONTEST_AMOUNT_INVALID:
    'Le montant contesté doit être compris entre 1 centime et le montant de la ligne. Corrigez-le, puis réessayez.',
  GROCERY_CONTEST_CLOSED: 'Le délai de 48 h pour contester une ligne des tickets est passé.',
  GROCERY_LINE_CONTESTED: 'Cette ligne est déjà contestée : Lab’s Food l’examine.',
  GROCERY_LINE_NOT_FOUND: 'Cette ligne n’existe plus sur les tickets. Rechargez la page.',
  GROCERY_NOTHING_TO_CONFIRM: 'Il n’y a pas de courses à confirmer pour le moment.',
  INVOICE_NOT_FOUND: 'Cette facture est introuvable. Rechargez la page.',
  ISSUE_ALREADY_OPEN:
    'Vous avez déjà signalé un problème sur cette prestation : Lab’s Food l’examine et vous répond.',
  ISSUE_NOT_FOUND: 'Ce signalement est introuvable. Rechargez la page.',
  ISSUE_RESOLVED: 'Ce signalement est déjà traité.',
  KYC_STORAGE_UNAVAILABLE:
    'Votre dossier URSSAF ne peut pas être enregistré pour le moment. Réessayez dans quelques minutes.',
  NOT_A_REQUEST:
    'Cette réservation n’attend plus de réponse. Rechargez la page pour voir où elle en est.',
  NOT_YET_AVAILABLE: 'La fiche recette est disponible une fois la prestation réalisée.',
  NOT_YOUR_BOOKING: 'Seul le client de cette prestation peut la noter.',
  NOTIFICATION_NOT_FOUND: 'Cette notification n’existe plus.',
  NO_PROOF: 'Le justificatif n’a pas été envoyé. Ajoutez le fichier, puis déclarez à nouveau.',
  PROOF_MISSING: 'Le justificatif n’a pas été envoyé. Ajoutez le fichier, puis déclarez à nouveau.',
  PROOF_LOCKED: 'Le batch cooker a déjà répondu : ce justificatif ne peut plus être changé.',
  QUOTE_NOT_FOUND: 'Cette demande est introuvable. Rechargez la page.',
  REQUEST_EXPIRED: 'Le délai de 48 h pour répondre à cette demande est passé : elle est annulée.',
  RESCHEDULE_EXPIRED:
    'Le nouvel horaire n’a pas été confirmé à temps : la prestation garde son horaire d’origine.',
  RESCHEDULE_NOT_FOUND: 'Aucun nouvel horaire n’attend de réponse. Rechargez la page.',
  RESCHEDULE_PENDING:
    'Un nouvel horaire attend déjà une réponse. Attendez-la avant d’en proposer un autre.',
  REVIEW_NOT_FOUND: 'Cet avis est introuvable. Rechargez la page.',
  TOO_MANY_MESSAGES: 'Vous avez envoyé beaucoup de messages en une heure. Réessayez un peu plus tard.',
  URSSAF_DOSSIER_INVALID:
    'Certaines réponses de votre dossier URSSAF ne sont pas acceptées. Vérifiez les champs signalés, puis réessayez.',
  URSSAF_DOSSIER_MISSING:
    'L’avance immédiate demande d’abord votre dossier URSSAF : remplissez-le dans Mon compte.',
  URSSAF_UNAVAILABLE:
    'L’URSSAF ne répond pas pour le moment. Réessayez plus tard, ou choisissez un autre moyen de paiement.',
  // Côté batch cooker.
  ALLERGENS_CONFLICT:
    'Un ingrédient ne peut pas à la fois avoir des allergènes et n’en déclarer aucun. Gardez l’un des deux.',
  BANK_ACCOUNT_INVALID:
    'Ce RIB ne permet pas de virement tel quel. Vérifiez l’IBAN, le BIC et le nom du titulaire.',
  BANK_ACCOUNT_UNAVAILABLE:
    'Votre RIB ne peut pas être enregistré pour le moment. Réessayez dans quelques minutes.',
  BLOCK_NOT_FOUND: 'Ce créneau bloqué n’existe plus. Rechargez votre agenda.',
  BLOCK_OVERLAPS_BOOKING:
    'Une prestation occupe déjà ce créneau. Déplacez-la ou annulez-la d’abord.',
  TOO_MANY_BLOCKS:
    'Vous avez atteint le nombre maximal de créneaux bloqués à venir. Supprimez-en quelques-uns, puis réessayez.',
  CHEF_NOT_FOUND: 'Ce compte n’a pas d’espace batch cooker.',
  NOT_A_CHEF: 'Ce compte n’a pas d’espace batch cooker.',
  CLIENT_CHOOSES_DISH:
    'C’est le client qui choisit le plat de remplacement : proposez-lui en un dans la messagerie.',
  COMMISSION_UNPAID:
    'Une commission n’a pas pu être prélevée : vous ne pouvez pas prendre de nouvelle prestation tant qu’elle n’est pas réglée. Vérifiez votre mandat SEPA dans Rémunération, ou écrivez-nous.',
  // « Mon palier » (22/12).
  CHEF_PAUSED: 'Votre activité est en pause : reprenez-la d’abord, dans Mode de rémunération.',
  CHEF_NOT_PAUSED: 'Votre activité n’est pas en pause. Rechargez la page.',
  TIER_GRID_OFF: 'Les paliers ne sont pas ouverts au choix pour le moment.',
  TIER_NOT_SELF_SERVE: 'Votre palier est fixé avec l’équipe Lab’s Food : écrivez-nous pour en changer.',
  SUBSCRIPTION_UNCHANGED: 'C’est déjà votre abonnement.',
  COMMITMENT_RUNNING:
    'Votre engagement est en cours : ce palier se prend avec engagement. Sans engagement, il sera possible à la fin de vos 12 mois.',
  SUBSCRIPTION_UNPAID:
    'Un mois d’abonnement reste à régler : réglez-le dans Mode de rémunération, puis changez de palier.',
  SUBSCRIPTION_JUST_PAID: 'Votre paiement vient d’arriver. Rechargez la page.',
  PAYMENT_IN_PROGRESS:
    'Un paiement est déjà en cours. Patientez un instant, puis rechargez la page.',
  NOTHING_TO_PAY: 'Il ne reste aucun mois à régler. Rechargez la page.',
  CONTENT_NOT_OWNED: 'Ce contenu ne vous appartient pas : vous ne pouvez pas le modifier.',
  DISH_SUSPENDED:
    'Ce plat est suspendu par Lab’s Food. Corrigez-le d’après le motif indiqué, puis publiez-le à nouveau.',
  EXPRESS_ALREADY_DECIDED: 'Vous avez déjà choisi de garder ou de retirer ce plat express.',
  EXPRESS_DECISION_TOO_SOON:
    'Ce plat express sert encore à une offre ou à une prestation à venir. Vous pourrez le garder ou le retirer ensuite.',
  EXPRESS_DISH_NOT_FOUND: 'Ce plat express est introuvable. Rechargez la page.',
  FEED_NOT_FOUND: 'Ce lien d’agenda n’existe plus. Créez-en un nouveau depuis votre agenda.',
  GROCERIES_ABOVE_MANDATE:
    'Le total des tickets dépasse le Budget Courses. Vérifiez les montants saisis.',
  GROCERY_ALREADY_CHARGED: 'Les courses sont déjà prélevées : cette ligne ne peut plus être ajoutée.',
  GROCERY_BUDGET_ABOVE_MAX:
    'Le Budget Courses dépasse le plafond autorisé. Indiquez un montant plus bas.',
  GROCERY_DEADLINE_INVALID:
    'Le client n’a pas encore confirmé les courses : attendez sa réponse avant de les faire.',
  GROCERY_NOT_CONFIRMED:
    'Le client n’a pas encore confirmé les courses : attendez sa réponse avant de les faire.',
  GROCERY_DEADLINE_TOO_SOON:
    'L’heure limite laisse trop peu de temps au client. Choisissez une heure plus tardive.',
  GROCERY_HOLD_MISSING:
    'Le Budget Courses n’est pas encore réservé sur la carte du client : attendez avant de faire les courses.',
  GROCERY_NOTICE_SENT: 'Le message avant les courses est déjà envoyé.',
  GROCERY_RECEIPTS_LATE:
    'Les tickets se déposent dans les 24 h qui suivent l’achat, et ce délai est passé. Écrivez-nous depuis la messagerie.',
  GROCERY_RECEIPTS_REQUIRED: 'Ces courses sont payées à part : déposez d’abord les tickets.',
  GROCERY_RECEIPTS_SENT: 'Les tickets de ces courses sont déjà déposés.',
  GROCERY_RECEIPT_MISSING:
    'Une photo de ticket n’a pas été envoyée. Ajoutez-la, puis déposez à nouveau.',
  GROCERY_RUN_TOO_EARLY: 'Les courses s’ouvrent 48 h avant la prestation. Revenez à ce moment-là.',
  MANDATE_INCOMPLETE: 'Le mandat SEPA n’a pas été signé jusqu’au bout. Recommencez la signature.',
  MANDATE_NOT_SIGNED: 'Le mandat SEPA n’a pas été signé sur la page Stripe. Recommencez la signature.',
  MANDATE_SESSION_NOT_FOUND: 'Cette signature de mandat est introuvable. Recommencez la signature.',
  MENU_NOT_PUBLISHABLE:
    'Ce menu ne peut pas être publié en l’état. Vérifiez que tous ses plats sont publiés, puis réessayez.',
  NOT_STARTED: 'Les photos s’ajoutent une fois la prestation commencée.',
  PHOTO_NOT_FOUND: 'Cette photo n’existe plus. Rechargez la page.',
  TOO_MANY_PHOTOS:
    'Le nombre maximal de photos pour cette prestation est atteint. Supprimez-en une pour en ajouter une autre.',
  PRESTATION_STARTED: 'La prestation a commencé : ses recettes restent celles du départ.',
  QUOTE_HAS_NO_DATE:
    'Cette demande n’a pas de date : elle ne peut pas devenir une prestation. Convenez d’une date avec le client dans la messagerie.',
  SCHEDULE_CHANGED:
    'Vos horaires ont été modifiés ailleurs entre-temps. Rechargez la page, puis enregistrez à nouveau.',
  SHOPPING_LIST_FINAL: 'La version finale de la liste de courses est envoyée : elle ne change plus.',
  STRIPE_ONBOARDING_INCOMPLETE:
    'Terminez d’abord l’ouverture de votre compte de paiement Stripe, dans Rémunération.',
  TOO_EARLY: 'L’arrivée s’enregistre à partir de 2 h avant le début de la prestation.',
  // Propositions d'un batch cooker (15/12).
  PROPOSAL_TOO_LATE:
    'Une proposition s’envoie au moins 24 heures avant le début : choisissez un créneau plus lointain.',
  PROPOSAL_EXPIRED: 'Le délai pour répondre à cette proposition est passé : elle est annulée.',
  NOT_A_PROPOSAL: 'Cette session n’attend plus de réponse. Rechargez la page.',
  // Codes que certains écrans traduisent déjà eux-mêmes : le texte ici sert partout ailleurs.
  AMOUNT_MISMATCH: 'Le montant a changé entre-temps. Rechargez la page, puis réessayez.',
  BOOKING_NOT_DUE: 'Cette prestation se règle une fois réalisée. Revenez après la session.',
  CARD_PAYMENT_UNDER_WAY:
    'Un paiement par carte est déjà en cours pour cette prestation. Patientez quelques minutes, puis rechargez la page.',
  CESU_PENDING:
    'Vos titres CESU attendent la confirmation du batch cooker : le solde se règle ensuite.',
  CHEF_NOT_AVAILABLE:
    'Ce batch cooker n’est pas disponible pour le moment. Choisissez-en un autre dans la liste.',
  CHEF_NOT_VERIFIED:
    'Votre candidature n’est pas encore approuvée : cette action s’ouvre une fois votre dossier validé par Lab’s Food.',
  CHEF_OUT_OF_AREA:
    'Ce batch cooker ne se déplace pas dans cette commune. Choisissez-en un dans la liste.',
  CONVERSATION_READ_ONLY:
    'Cette conversation est fermée : aucune prestation n’est en cours ou récente. Écrivez à l’équipe Lab’s Food depuis la messagerie.',
  DATE_TOO_FAR: 'Cette date est trop lointaine. Choisissez une date plus proche.',
  DATE_TOO_SOON: 'La date doit être demain au plus tôt. Choisissez une autre date.',
  DUPLICATE_REQUEST: 'Cette demande vient déjà d’être envoyée : inutile de la renvoyer.',
  EMPTY_MESSAGE: 'Écrivez un message ou ajoutez un fichier avant d’envoyer.',
  OFFER_ALREADY_ACTIVE:
    'Une offre attend déjà la réponse du client. Retirez-la avant d’en envoyer une autre.',
  OFFER_EXPIRED: 'Cette offre a expiré. Le batch cooker peut vous en proposer une nouvelle.',
  OFFER_NOT_ACTIVE: 'Cette offre n’est plus en attente. Rechargez la page.',
  OFFER_IN_USE:
    'Cette formule a déjà des réservations : désactivez-la plutôt que de la supprimer.',
  OFFER_PENDING:
    'Ce contenu est proposé à un batch cooker : retirez la proposition avant de le publier.',
  PAYMENT_MIX_NOT_ALLOWED:
    'L’avance immédiate ne se combine pas avec un autre moyen de paiement. Choisissez l’un ou l’autre.',
  PRESTATION_NOT_STARTED: 'Les notes sur un plat s’écrivent une fois la prestation commencée.',
  QUOTE_ALREADY_ACCEPTED: 'Cette demande est déjà confirmée.',
  QUOTE_CLOSED: 'Cette demande est close : elle ne peut plus être modifiée.',
  RATE_LIMITED: 'Vous envoyez beaucoup de messages d’affilée. Patientez une minute, puis réessayez.',
  SESSION_DATE_PASSED:
    'La date de cette prestation est passée. Signalez ce qui s’est passé à Lab’s Food depuis la messagerie.',
  TOO_MANY_OPEN_REQUESTS:
    'Vous avez déjà le nombre maximal de demandes en cours. Attendez une réponse, ou annulez-en une.',
  UPLOAD_NOT_CONFIRMED:
    'Un fichier joint n’a pas été envoyé jusqu’au bout. Ajoutez-le à nouveau, puis envoyez.',
  URSSAF_REQUEST_PENDING:
    'Cette prestation est déjà transmise à l’URSSAF : attendez sa réponse, vous n’avez rien d’autre à faire.',
  USER_HAS_OPEN_BOOKINGS:
    'Des prestations sont encore en cours sur ce compte. Annulez-les ou attendez qu’elles soient terminées avant de supprimer le compte.',
  INGREDIENT_NOT_FOUND: 'Cet ingrédient n’est plus dans la liste commune. Rechargez la page.',
  CHEF_INGREDIENTS_LIMIT:
    'Vous avez atteint le nombre maximal d’ingrédients personnels. Supprimez-en un pour en créer un autre.',
  ATTACHMENTS_UNAVAILABLE:
    'L’envoi de fichiers est momentanément indisponible. Envoyez votre message sans fichier, ou réessayez plus tard.',
  METHOD_NOT_OFFERED:
    'Ce batch cooker n’accepte pas ce moyen de paiement. Choisissez-en un autre.',
  CARD_NOT_AVAILABLE:
    'Ce batch cooker ne peut pas encore recevoir de paiement : la réservation n’est pas possible pour le moment. Choisissez un autre batch cooker, ou réessayez plus tard.',
  URSSAF_LINK_REFUSED:
    'L’URSSAF a refusé le rattachement à ce batch cooker. Choisissez la carte bancaire ou le CESU.',
  URSSAF_LINK_NONE:
    'L’avance immédiate demande un rattachement à ce batch cooker, à faire une fois avant de réserver. Relancez la réservation pour le demander.',
  // Un service extérieur ou technique qui ne répond pas.
  PAYMENTS_UNAVAILABLE:
    'Le paiement en ligne est momentanément indisponible. Réessayez dans quelques minutes ; si cela dure, écrivez-nous.',
  STRIPE_UNAVAILABLE:
    'Stripe, notre prestataire de paiement, ne répond pas pour le moment. Réessayez dans quelques minutes.',
  STRIPE_ACCOUNTS_V2_ERROR:
    'Stripe, notre prestataire de paiement, ne répond pas pour le moment. Réessayez dans quelques minutes.',
  PHOTOS_UNAVAILABLE:
    'L’envoi de photos est momentanément indisponible. Réessayez plus tard ; si cela dure, écrivez-nous.',
  RECIPE_IMPORT_STORAGE_UNAVAILABLE:
    'L’envoi de fichiers est momentanément indisponible. Réessayez plus tard ; si cela dure, écrivez-nous.',
  INTERNAL:
    'Un problème technique nous empêche de terminer. Réessayez dans quelques minutes ; si cela continue, écrivez-nous.',
  UNEXPECTED: 'Cette action n’a pas abouti. Réessayez dans un instant.',
  // Avis clients (FLOW-06).
  ALREADY_REVIEWED: 'Vous avez déjà donné votre avis sur cette prestation.',
  REVIEW_WINDOW_CLOSED: 'Le délai de 30 jours pour noter cette prestation est passé.',
  BOOKING_NOT_COMPLETED: 'Une prestation se note une fois réalisée.',
  ALREADY_REPLIED: 'Vous avez déjà répondu à cet avis.',
  ALREADY_REPORTED: 'Vous avez déjà signalé cet avis : l’équipe l’examine.',
  // Avance immédiate par l'API de l'URSSAF (bac à sable, production).
  URSSAF_REGISTRATION_REFUSED:
    'L’URSSAF a refusé votre inscription à l’avance immédiate. Vérifiez votre dossier URSSAF dans Mon compte, ou réglez par un autre moyen.',
  URSSAF_PAYMENT_REQUEST_REFUSED:
    'L’URSSAF a refusé la demande de paiement. Réglez la prestation par un autre moyen ; notre équipe est prévenue.',
  URSSAF_PAYMENT_REQUEST_INVALID:
    'La demande ne peut pas partir à l’URSSAF telle quelle : notre équipe la corrige. Réessayez plus tard, ou réglez par un autre moyen.',
} as const

/** Les allergènes d'un ingrédient sont exigés (ou « aucun ») : la phrase du dialogue, de la page et de leurs refus. */
export const INGREDIENT_ALLERGENS_REQUIRED_TEXT =
  'Cochez ses allergènes, ou indiquez qu’il n’en contient aucun.'

export type ReasonCode = keyof typeof REASON_TEXT

/**
 * Le texte d'un refus de l'API, d'après son `code` (le corps d'une `ApiError`).
 * `null` pour un code que l'écran ne connaît pas : il garde alors son message.
 */
export function reasonText(body: unknown): string | null {
  const b = body as { code?: unknown; max?: unknown; minOrderCents?: unknown } | null
  if (typeof b?.code !== 'string' || !(b.code in REASON_TEXT)) return null
  const texte = REASON_TEXT[b.code as ReasonCode]
  if (b.code === 'CODE_MIN_ORDER' && typeof b.minOrderCents === 'number') {
    const seuil = (b.minOrderCents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' })
    return `Ce code s’applique à partir de ${seuil} TTC.`
  }
  return b.code === 'LIMIT_REACHED' && typeof b.max === 'number'
    ? `${texte} ${b.max} maximum.`
    : texte
}

/* ─────────────────────────────────────────────────────────────────────────────
   Ce qu'on dit quand le code n'est pas dans la liste (MajorD, 08/12).

   Jamais le message anglais de l'API, jamais le mot « API » : une phrase
   simple qui dit ce qui se passe et quoi faire. Le message de l'API n'est
   repris que lorsqu'il est déjà écrit pour la personne (en français, sans
   variable ni nom technique), comme ceux d'Artemis ou des moyens de paiement.
   ───────────────────────────────────────────────────────────────────────────── */

const ecritPourLaPersonne = (m: unknown): m is string =>
  typeof m === 'string' &&
  (/[éèêàâçùûôîœ]/i.test(m) ||
    (m.match(/\b(le|la|les|de|des|du|un|une|ce|cette|votre|vos|vous|pas|est)\b/gi)?.length ?? 0) >= 2) &&
  !/\b(the|is|are|not|this|cannot|must|only|no|your|of)\b/i.test(m) &&
  !/\bAPI\b|HTTP|[A-Z]{2,}_[A-Z]|`/.test(m)

/** Ce qu'un refus veut dire d'après son seul statut HTTP. */
export function texteStatut(status: number): string {
  if (status === 0) {
    return 'Connexion impossible pour le moment. Vérifiez votre connexion internet, puis réessayez.'
  }
  if (status === 400 || status === 422) {
    return 'Une information n’a pas été acceptée. Vérifiez ce que vous avez saisi, puis réessayez.'
  }
  if (status === 401) return 'Votre session a expiré. Reconnectez-vous, puis réessayez.'
  if (status === 403) {
    return 'Cette action ne vous est pas ouverte pour le moment. Si cela vous semble anormal, écrivez-nous.'
  }
  if (status === 404) return 'Cet élément n’existe plus. Rechargez la page pour voir la version à jour.'
  if (status === 409) return 'La situation a changé entre-temps. Rechargez la page, puis réessayez.'
  if (status === 413) return 'Le fichier est trop lourd. Choisissez-en un plus léger, puis réessayez.'
  if (status === 429) return 'Trop d’essais en peu de temps. Patientez une minute, puis réessayez.'
  if (status >= 500) {
    return 'Un problème technique nous empêche de terminer. Réessayez dans quelques minutes ; si cela continue, écrivez-nous.'
  }
  return 'L’action n’a pas abouti. Réessayez dans un instant ; si cela continue, écrivez-nous.'
}

/** Le texte d'un refus : d'après son code, sinon le message s'il est écrit pour la personne, sinon son statut. */
export function texteRefus(status: number, body: unknown): string {
  const raison = reasonText(body)
  if (raison) return raison
  const message = (body as { message?: unknown } | null)?.message
  return ecritPourLaPersonne(message) ? message : texteStatut(status)
}
