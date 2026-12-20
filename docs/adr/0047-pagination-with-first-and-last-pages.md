# ADR 0047 · Pagination avec première et dernière pages et saut direct

Statut : acceptée · 20 décembre 2026 · Exigences : OPE-05, IMP-07, CHG-41, CHG-69, CHG-109 · Amende OPE-05 et IMP-07 du cahier des charges, le rattachement aux lots et le registre des décisions de la charte graphique, et ajoute CHG-109

## Contexte

La liste des opérations (OPE-05) et l'écran de validation d'un import (IMP-07) affichent 50 lignes par page avec `UPagination` dans ses réglages par défaut : cinq numéros autour de la page courante, encadrés des flèches simples et doubles. Sur une longue liste, rien n'indique le nombre de pages, et la première et la dernière ne sont accessibles que par les flèches doubles, sans leur numéro. Les flèches mesurent 32 px sur téléphone, sous la cible tactile de 44 px de CHG-41. La charte ne fixe aucune règle de pagination. Les décisions ci-dessous sont celles du porteur du projet, prises sur des maquettes.

## Décision

Disposition :

- Un composant unique `ListPagination`, autour de `UPagination`, sert aux deux listes. Il n'est affiché qu'au-delà d'une page.
- Ordre : flèche précédente, numéros, flèche suivante. Les numéros de la première et de la dernière page sont toujours affichés et cliquables ; le dernier donne le nombre de pages. Les flèches doubles sont retirées.
- À partir de 640 px (`sm`), la page courante est encadrée d'une page de chaque côté (`1 … 11 [12] 13 … 40`) ; jusqu'à 7 pages, toutes sont affichées. Sous 640 px, les voisines disparaissent (`1 … [12] … 40`) ; jusqu'à 5 pages, toutes sont affichées.
- Les pages omises sont représentées par un bouton `…`, icône `ellipsis`, `outline` neutre comme les autres boutons.

Saut direct :

- Chaque bouton `…`, de nom accessible « Aller à la page » (« Go to page »), ouvre un popover de même nom : champ « Aller à la page », vide et focalisé à l'ouverture, `inputmode="numeric"`, et bouton « OK », plein primaire. Entrée valide aussi. Composant `PageJump`.
- Une page valide s'ouvre et ferme le popover. Une saisie vide, non entière ou hors des pages existantes affiche à la validation, sous le champ, l'erreur « Entre 1 et 40 » (« Between 1 and 40 »), 40 étant la dernière page ; la page courante ne change pas.

Cibles tactiles (CHG-41) :

- Sous 1024 px, les flèches et les boutons `…` mesurent 44 px ; les numéros prennent cette hauteur et gardent leur largeur.

Page disparue :

- Quand la page courante n'existe plus, parce que sa seule opération est supprimée ou que le filtre de la validation d'un import se vide, la liste affiche la dernière page restante.

## Écarté

- Comportement précédent : cinq numéros autour de la page courante et flèches doubles.
- Même pagination sans saut direct.
- Deux voisines de chaque côté et flèches doubles conservées : plus large, les flèches doubles faisant double emploi avec les numéros des extrémités.
- Position et total affichés à côté des numéros (« 551 à 600 sur 1 987 »).
- Page hors limites : ouvrir la page la plus proche, une faute de frappe menant ailleurs que prévu ; bouton « OK » désactivé, sans explication.
- Numéros de 44 px de large : la ligne demande environ 332 px et ne tient ni à 360 px ni à 375 px de large.
- Flèches gardées à 32 px, au prix d'une exception à CHG-41.
- Version courte sous 1024 px, seuil de la navigation (CHG-50).

## Conséquences

- N'importe quelle page s'atteint en un clic depuis son numéro, ou par sa saisie depuis `…`.
- Sous 640 px, les pages voisines ne s'atteignent plus que par les flèches et le saut direct.
- Rien ne signale visuellement que `…` ouvre un champ, hors son apparence de bouton.
- Sous 640 px, la ligne occupe 284 px avec des numéros d'un ou deux chiffres, et tient donc à partir de 348 px de large ; en dessous, ou avec des numéros à trois chiffres sur un petit téléphone, les boutons peuvent passer à la ligne.
- Le nombre de lignes par page reste fixé à 50.
- Tests : tests unitaires de la pagination (numéros affichés selon la page et la largeur, flèches, saut, erreurs, cibles tactiles) et de la page disparue dans les deux listes ; test de bout en bout à 375 et 1280 px (une seule ligne, sans débordement, saut direct).
