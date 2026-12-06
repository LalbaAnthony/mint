# ADR 0042 · Jour du calendrier depuis la courbe du solde prévisionnel

Statut : acceptée · 6 décembre 2026 · Exigences : DSH-01, CAL-01, CAL-04, CHG-12, CHG-41, CHG-72, CHG-73, CHG-77, NF-ACC-01 · Amende DSH-01 et CAL-04 du cahier des charges, CHG-73 et le registre des décisions de la charte graphique

## Contexte

La courbe du solde prévisionnel du tableau de bord (DSH-01) montre un solde par jour, sur le compte choisi dans son sélecteur ou en vue agrégée (ADR 0033), mais rien ne menait de ce jour au calendrier, qui en donne le détail (CAL-02, CAL-03). Le calendrier s'ouvre déjà sur un jour et un compte désignés par l'adresse (`/calendar?account={id}&day={date}`) depuis le bandeau (DSH-04) et les notifications (ADR 0021) ; sans `account`, il gardait le compte qu'il affichait auparavant, cas qu'aucun lien n'utilisait. Restaient ouverts le geste qui ouvre un jour depuis le graphique, ce geste au toucher, où l'infobulle de l'axe (CHG-72) s'affiche au premier appui, la tolérance d'un second appui alors que la courbe compte jusqu'à environ 395 jours sur environ 330 px de large sur un téléphone, et les autres dates de la carte à rendre cliquables. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- Un jour de la courbe ouvre le calendrier sur ce jour, sélectionné (CAL-01), sur le compte de la courbe, ou en vue agrégée quand la courbe montre « Tous les comptes » (DSH-01, CAL-04). Seuls les jours qui ont un solde l'ouvrent : tous ceux de la courbe, les 30 jours réels compris, sauf ceux d'avant le premier jour d'historique.
- Souris : un clic n'importe où dans la zone de tracé ouvre le jour sous le pointeur, celui de l'infobulle de l'axe (CHG-72). Le curseur est `pointer` au-dessus d'un jour qui a un solde, celui par défaut ailleurs. La légende et les marges n'ouvrent rien.
- Toucher : un premier appui affiche l'infobulle du jour touché ; un second appui à 22 px ou moins horizontalement du premier, la moitié de la cible tactile de 44 px (CHG-41), ouvre le jour du premier appui ; plus loin, il affiche l'infobulle de son jour et devient le premier appui. Un appui hors de la zone de tracé ou sur un jour sans solde, et tout changement de la courbe (compte, horizon), annulent le premier appui.
- Un clic ou un appui relâché à plus de 10 px de son point d'appui est un glissement, par exemple un défilement de la page commencé sur le graphique : il n'ouvre rien et ne compte pas comme premier appui.
- Les dates des indicateurs au-dessus de la courbe (« Solde minimal prévu le », « Sous le seuil d'alerte à partir du », « Négatif à partir du ») et la colonne Date du tableau équivalent (CHG-77) sont des liens `text-primary` soulignés (CHG-12) vers le même jour, sur le même compte. Ce sont les accès au clavier (NF-ACC-01).
- Adresse : `/calendar?account={id}&day={date}`, ou `/calendar?day={date}` pour la vue agrégée. Le calendrier applique le périmètre du lien dans tous les cas : sans `account`, il s'ouvre sur la vue agrégée (CAL-04). Un compte inutilisable (supprimé, archivé) se replie sur la vue agrégée, comme avant.

## Écarté

- Geste au toucher : appui unique qui ouvre le jour aussitôt, comme le clic, qui rend l'infobulle illisible sur mobile ; lien « Ouvrir dans le calendrier » dans une infobulle que le pointeur peut atteindre, sur toutes les tailles, qui demande deux gestes partout.
- Second appui : sur exactement le même jour, quasi impossible à moins d'un pixel par jour.
- Autres accès : graphique seul, sans accès au clavier.
- Lien sans compte : périmètre affiché auparavant par le calendrier conservé, comportement précédent, qui ne montre pas celui de la courbe.

## Conséquences

- Rien n'annonce le geste : au toucher, aucun indice ne dit qu'un second appui ouvre le calendrier ; à la souris, seul le curseur au survol signale que le graphique est cliquable.
- À 22 px, le second appui peut tomber sur un autre jour que le premier, jusqu'à environ 26 jours plus loin sur un téléphone à 12 mois d'horizon : c'est le jour du premier appui, celui de l'infobulle lue, qui s'ouvre.
- Le toucher est reconnu à l'événement natif que zrender joint à son clic (`TouchEvent`, ou `PointerEvent` de type `touch`) ; une montée de version d'ECharts qui changerait cet événement est à revérifier.
- Ouvrir un jour depuis la courbe change le périmètre du calendrier jusqu'au changement suivant, comme les liens du bandeau et des notifications.
- Hors ligne (NF-PWA-02), le calendrier n'a de copie que pour le mois en cours et le suivant, sur le périmètre qu'il affichait à la dernière synchronisation ; un autre mois ou un autre périmètre donne l'état d'échec du chargement (CHG-49), comme pour les liens du bandeau.
- Tests unitaires : jour le plus proche sous le pointeur, règle des 22 px, glissement de plus de 10 px, clic à la souris en vue agrégée, deux appuis au toucher sur un compte, curseur, liens des indicateurs et du tableau, lien sans compte ouvert sur la vue agrégée.
