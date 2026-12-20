# ADR 0040 · Opérations d'un compte depuis la vue Comptes

Statut : acceptée, amendée par ADR 0045 (bouton retiré de la ligne, entrée de menu seule) · 5 décembre 2026 · Exigences : CPT-07, CPT-08, OPE-05, NF-PWA-02, CHG-12, CHG-41, CHG-44, CHG-47, CHG-48, CHG-68 · Amende CPT-08 du cahier des charges et le registre des décisions de la charte graphique

## Contexte

La vue « Où est mon argent » (CPT-08) affiche le solde de chaque compte, mais pour consulter les opérations d'un compte il fallait ouvrir la vue Opérations, déplier les filtres et choisir le compte (OPE-05). Le cahier des charges ne prévoit aucun accès direct d'un compte à ses opérations, ni l'emplacement d'un tel accès dans la ligne du compte, ni son libellé, ni l'état des filtres à l'arrivée, ni son comportement hors ligne, alors que la vue Opérations hors ligne n'affiche que la copie des opérations récentes, sans recherche ni filtre (NF-PWA-02). L'historique d'un compte archivé reste consultable (CPT-07). Le tableau de bord ouvre déjà la vue Opérations préfiltrée par un paramètre d'adresse (`/operations?status=to_categorize`, DSH-04), filtres repliés. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- Chaque ligne de compte de la vue Comptes, active ou archivée (CPT-07), offre l'action « Voir les opérations » (« View operations » en anglais), sous deux formes : un bouton d'icône seule et la première entrée de son menu d'actions.
- Bouton : icône `receipt` (Opérations, CHG-44), `ghost` neutre, placé juste avant le bouton du menu d'actions, cible tactile de 44 px sous 1024 px (CHG-41), infobulle « Voir les opérations », nom accessible « Voir les opérations de {compte} ». Composant `AccountOperationsButton`. Il est masqué en mode réorganisation, comme le menu d'actions.
- Menu d'actions : entrée « Voir les opérations », icône `receipt`, en tête du premier groupe, avant « Modifier » pour un compte actif, avant « Restaurer » pour un compte archivé.
- Le bouton et l'entrée mènent à `/operations?account={id}`. La vue Opérations lit ce paramètre à l'ouverture et l'applique au filtre Comptes (OPE-05) ; une valeur qui n'est pas un identifiant est ignorée. Le panneau des filtres reste replié et son bouton affiche « Filtres (1) », comme à l'arrivée depuis le tableau de bord. Le filtre se retire depuis le panneau, comme tout filtre.
- Hors ligne (NF-PWA-02, CHG-68), le bouton et l'entrée sont désactivés, le bouton avec l'infobulle « Indisponible hors ligne ».
- Skeleton de la vue Comptes (CHG-47) : la ligne de compte gagne un second emplacement de bouton tactile, à la place du nouveau bouton.

## Écarté

- Emplacement : entrée du menu d'actions seule (deux gestes, peu visible), bouton sur la ligne seul, nom du compte transformé en lien (aucun repère visuel sans soulignement, CHG-12).
- Libellé : « Opérations du compte », « Opérations ».
- Arrivée : panneau des filtres ouvert sur le compte choisi, qui occupe la hauteur de l'écran sur mobile.
- Hors ligne : filtrage local de la copie hors ligne sur le compte, nouveau comportement de la vue Opérations hors ligne ; navigation sans filtre vers la copie entière, qui ne montre pas ce qui a été demandé.
- Comptes archivés : entrée de menu seule ; aucun accès.

## Conséquences

- La ligne d'un compte compte un bouton de 44 px de plus sous 1024 px : le nom et le solde disposent de moins de largeur et le nom est tronqué plus tôt.
- L'action est présente deux fois sur chaque ligne, bouton et entrée de menu.
- Le paramètre `account` reste dans l'adresse de la vue Opérations : recharger la page réapplique le filtre, même après son retrait dans le panneau.
- Le filtre ne vérifie pas que le compte existe encore : un compte supprimé entre-temps donne une liste vide.
- Tests unitaires : bouton et entrée sur les comptes actifs et archivés, masquage en mode réorganisation, désactivation hors ligne, requête de liste filtrée sur le compte et « Filtres (1) » à l'arrivée, paramètre invalide ignoré.
