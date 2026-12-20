# ADR 0045 · Ligne d'un compte sur téléphone

Statut : acceptée, amendée par ADR 0046 (bouton de l'espace en ligne retiré de la ligne et du skeleton) · 20 décembre 2026 · Exigences : CPT-07, CPT-08, CPT-10, OPE-05, NF-UX-01, NF-PWA-02, CHG-20, CHG-41, CHG-47, CHG-50, CHG-107, CHG-108 · Amende l'ADR 0040 (bouton « Voir les opérations » retiré de la ligne), l'ADR 0044 (place du bouton de l'espace en ligne, seuil de 360 px), CPT-08 et CPT-10 du cahier des charges, CHG-107, le rattachement aux lots et le registre des décisions de la charte graphique, et ajoute CHG-108

## Contexte

Sur un téléphone de 375 px de large, la ligne d'un compte de la vue Comptes est illisible : le bouton déplier (44 px), l'icône (20 px), le solde (70 px pour `1 709,00 €`) et trois boutons de 44 px (« Voir les opérations », ADR 0040 ; espace en ligne, ADR 0044 ; menu d'actions) laissent au nom et à la ligne de détails entre 0 et 14 px. Mesuré à 375 px, barre de défilement comprise, sur le jeu de développement : nom de 0 px sur chaque compte, boutons écrasés à 35 px sous la cible tactile de 44 px (CHG-41). Les intérêts estimés (`Intérêts estimés +16,88 €`, 106 px) et le dépassement de plafond, empilés sous le solde, élargissent encore sa colonne. Les comptes archivés laissent au nom environ 33 px, même sans le bouton « Voir les opérations ». La charte ne fixe aucune disposition propre au téléphone pour cette ligne, hors du masquage du bouton de l'espace en ligne sous 360 px (ADR 0044). Les décisions ci-dessous sont celles du porteur du projet, prises sur des maquettes à 375 px.

## Décision

- Le bouton « Voir les opérations » est retiré de la ligne, sur toutes les largeurs, pour les comptes actifs et archivés. L'entrée « Voir les opérations » du menu d'actions, en tête du premier groupe, reste le seul accès, désactivée hors ligne (NF-PWA-02, ADR 0040). Le composant `AccountOperationsButton` et la clé i18n `accounts.viewOperationsOf` sont supprimés.
- Le bouton de l'espace en ligne se place juste avant le menu d'actions. Sous 640 px (`sm`), il est masqué avec son emplacement vide (`max-sm:hidden`), l'entrée du menu restant le seul accès ; le seuil de 360 px de l'ADR 0044 disparaît.
- À partir de 640 px, la ligne d'un compte actif garde sa disposition : bouton déplier ou poignée, icône, nom et ligne de détails empilés, badge « Écart non résolu », solde avec dessous, alignés à droite, plus-value latente, intérêts estimés et dépassement de plafond, bouton de l'espace en ligne, menu d'actions.
- Sous 640 px, entre l'icône et les boutons, la ligne d'un compte actif se lit sur deux lignes : en haut le nom, tronqué, et le solde aligné à droite (CHG-20) ; en dessous la ligne de détails, tronquée, puis, alignés à droite, le badge « Écart non résolu » et les compléments du solde (plus-value latente, intérêts estimés, dépassement de plafond). Ce qui ne tient pas sur la seconde ligne passe à la ligne suivante, aligné à droite.
- Une seule structure de document sert aux deux dispositions : sous 640 px, les groupes du nom et du solde sont dissous (`display: contents`) et l'ordre visuel est donné par `order`, avec un élément de saut de ligne ; l'ordre du document, lu par les lecteurs d'écran, reste celui de la disposition large.
- Mode réorganisation : même disposition, les flèches de déplacement à la place des boutons.
- Comptes archivés (CPT-07) : même seuil. La ligne garde nom, badge « Archivé » à côté du nom, solde à droite et menu ; sous 640 px, seul le bouton de l'espace en ligne disparaît.
- Skeleton de la vue Comptes (CHG-47) : la ligne reproduit les deux dispositions, avec un emplacement de bouton tactile pour l'espace en ligne, masqué sous 640 px, et un pour le menu.

## Écarté

- Bouton « Voir les opérations » retiré sous 640 px seulement.
- Solde sous le nom, colonne de gauche sur trois lignes (nom, solde et compléments, détails), avec ou sans le bouton de l'espace en ligne : nom plus large (143 à 195 px), mais soldes qui ne sont plus alignés en colonne à droite.
- Une seule ligne avec le bouton de l'espace en ligne dans le menu : les intérêts estimés, sous le solde, ramènent le nom à une quarantaine de pixels.
- Seuil de 1024 px (bascule de CHG-50) : à 768 px, la ligne fait environ 700 px et tient sur une ligne avec ses boutons.
- Badge « Écart non résolu » sous 640 px : icône seule en première ligne, entre le nom et le solde ; ligne dédiée sous les détails.
- Comptes archivés : badge « Archivé » retiré sous 640 px, la carte s'intitulant déjà « Comptes archivés ».

## Conséquences

- Ouvrir les opérations d'un compte demande deux gestes sur toutes les largeurs, ouvrir son espace en ligne deux gestes sous 640 px.
- À 375 px, le nom d'un compte dispose d'environ 117 px avec un solde à quatre chiffres (`Compte courant` tient), moins avec un solde plus long ; la ligne de détails, déjà tronquée, partage sa ligne avec le badge d'écart et les compléments du solde, qui peuvent la réduire à quelques caractères.
- La ligne d'un compte est plus haute sous 640 px quand les compléments du solde ne tiennent pas sur la seconde ligne.
- Le seuil de 640 px du bouton de l'espace en ligne remplace celui de 360 px, propre à ce bouton ; il reste hors des points de rupture de la navigation (CHG-50).
- Le skeleton de la ligne perd un emplacement de bouton tactile.
- Tests : tests unitaires de la vue Comptes (aucun bouton « Voir les opérations », entrée de menu sur les comptes actifs et archivés, hors ligne ; ordre de la disposition sous 640 px ; bouton de l'espace en ligne avant le menu et masqué sous 640 px) ; test de bout en bout à 412 px (nom entier, solde sur la ligne du nom, détails dessous, emplacement de l'espace en ligne masqué).
