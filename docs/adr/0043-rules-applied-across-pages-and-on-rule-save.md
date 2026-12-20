# ADR 0043 · Règles appliquées sur toutes les pages des opérations et à l'enregistrement d'une règle

Statut : acceptée · 20 décembre 2026 · Exigences : REG-02, REG-03, REG-05, OPE-05, NF-SEC-05, CHG-12 · Amende l'ADR 0027 (sélection, plafond de 50) et le cahier des charges (REG-05)

## Contexte

L'ADR 0027 limitait la sélection de « Réappliquer les règles » aux opérations affichées, 50 au plus par passage (la taille de page) ; changer de page, de filtre ou de tri réduisait la sélection à celles qui restaient visibles. Constat du porteur du projet : réappliquer les règles ne doit pas se limiter à la page affichée, et une règle nouvellement créée doit s'appliquer à toutes les opérations, toutes pages confondues. Restaient ouverts le déclencheur (sélection étendue, enregistrement d'une règle, bouton global), les règles évaluées après un enregistrement, le sort des opérations déjà catégorisées, la forme de l'aperçu pour des milliers de lignes, le comportement de la sélection entre pages et filtres, le contrat de l'API (50 identifiants, corps de requête limité à 16 Ko), les événements qui ouvrent l'aperçu d'une règle, le plafond, le cas sans changement, les opérations qu'une règle prioritaire garde, une sélection au-delà du plafond et les libellés. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

Plafond :

- 5 000 opérations par passage (`maxReappliedOperations`), au lieu de 50, pour la sélection, l'aperçu et l'application.

Vue Opérations (REG-05, OPE-05) :

- Les cases cochées restent mémorisées d'une page, d'un tri et d'un filtre à l'autre, y compris pour les opérations qui ne sont plus affichées. Décocher une case ne retire que cette opération ; « Désélectionner » vide toute la sélection.
- La case « Sélectionner les opérations de la page » reflète les seules opérations affichées (cochée, partielle, vide) et ajoute ou retire celles-ci.
- Page entièrement cochée et filtre de plus d'une page : bouton lien `primary` souligné (CHG-12) « Sélectionner les {n} opérations », qui coche toutes les opérations du filtre. Il disparaît une fois ce filtre entièrement sélectionné, et revient quand une case est décochée ou le filtre changé.
- Filtre de plus de 5 000 opérations : à la place du lien, « Plus de 5 000 opérations : affinez les filtres pour toutes les sélectionner. »
- Sélection de plus de 5 000 opérations : « Réappliquer les règles » désactivé, message « 5 000 opérations au plus par passage. »
- La barre de sélection reste affichée tant que la sélection n'est pas vide, même quand le filtre courant ne montre aucune opération. Hors ligne, cases désactivées et barre masquée, comme avant.
- Les nombres des compteurs, boutons, toasts et décomptes sont formatés selon la langue (`Intl.NumberFormat`).

Vue Règles (REG-02, REG-03, REG-05) :

- Après l'enregistrement du formulaire (création, création rapide depuis une opération, modification) et après « Activer » dans le menu d'une règle, l'aperçu de cette seule règle est calculé sur toutes les opérations existantes. La réorganisation des priorités ne déclenche rien.
- Au moins un changement : la modale « Appliquer la règle aux opérations existantes » s'ouvre, avec la description « Changements que la règle « {pattern} » apporterait aux opérations existantes. Décochez celles à laisser telles quelles. » Aucun changement : pas de modale, seul le toast « Règle « {pattern} » enregistrée. » du formulaire, rien à l'activation.
- Toutes les règles actives sont évaluées par ordre de priorité ; seules les opérations dont cette règle est la première satisfaite changent. Celles qu'elle satisfait derrière une règle prioritaire sont laissées telles quelles, motif `higher_priority_rule` : « {n} soumise à une règle prioritaire », « {n} soumises à une règle prioritaire ». Les opérations qu'elle ne satisfait pas n'apparaissent pas.
- Opérations déjà catégorisées : comme la réapplication (ADR 0027, ADR 0037), la catégorie de la règle remplace la leur, les tags s'ajoutent.
- Au-delà de 5 000 changements, l'aperçu propose les 5 000 plus récents (date, puis date de création) et annonce les autres : « Seules les 5 000 opérations les plus récentes sont proposées ; {n} plus anciennes sont aussi concernées. »
- Un aperçu recalculé après un 409 `preview_outdated` qui ne contient plus aucun changement affiche « Aucune opération existante ne change. »

Aperçu, sélection comme règle :

- Liste complète, une case par changement cochée par défaut (ADR 0027), précédée d'une case « Tous les changements » à trois états.
- Les lignes sont rendues par tranches de 100, la suivante quand la fin de la précédente approche de l'écran ; la case globale et le bouton « Appliquer à {n} opérations » portent sur tous les changements.

API :

- `GET /operations/ids` : mêmes filtres et même tri que `GET /operations`, sans pagination ; renvoie `ids`, 5 000 au plus dans l'ordre de la liste, et `total`. Le front ne coche rien quand `total` dépasse 5 000.
- `POST /rules/reapply/preview` reçoit `operationIds` (1 à 5 000, sans doublon) ou `ruleId`, exactement l'un des deux, 400 sinon ; une règle inconnue ou d'un autre utilisateur répond 404, une règle inactive donne un aperçu vide. La réponse ajoute `omitted`, nombre de changements laissés hors de l'aperçu, toujours 0 pour une sélection.
- `POST /rules/reapply` reçoit 1 à 5 000 changements ; tout ou rien et 409 `preview_outdated` inchangés.
- Corps de requête limité à 256 Ko pour l'aperçu et à 6 Mo pour l'application, au lieu de 16 Ko.

## Écarté

- Déclencheur : sélection étendue seule ; aperçu à l'enregistrement d'une règle seul ; bouton « tout réappliquer » sans sélection, sur les filtres en cours.
- Règles évaluées après un enregistrement : toutes les règles, comme « Réappliquer les règles », qui mêle à l'aperçu des changements étrangers à la règle enregistrée.
- Opérations déjà catégorisées : seules les opérations « à catégoriser » reclassées, les autres ne recevant que les tags ; aperçu séparant les catégorisées, décochées par défaut.
- Forme de l'aperçu : résumé par règle et par catégorie avec liste dépliable, confirmation globale ; résumé seul, sans exclusion possible.
- Sélection entre pages : mode « toutes les opérations du filtre » quitté au premier changement de filtre ou à la première case décochée ; cases mémorisées mais vidées au changement de filtre.
- Contrat de l'API : filtre, exclusions et ajouts envoyés à l'aperçu, avec un compteur approximatif ; identifiants réunis par le front page par page, une requête par tranche de 100 ; lots de 50 enchaînés par le front, sans atomicité et sans garantie qu'une opération opposée ne soit proposée qu'à une seule conversion.
- Plafond : aucun ; 1 000. Pour une règle, les 5 000 opérations les plus récentes parcourues plutôt que les 5 000 changements les plus récents, qui ignorerait des changements anciens derrière des opérations déjà conformes.
- Aucun changement : toast indiquant qu'aucune opération existante n'est concernée ; modale vide avec les décomptes.
- Opérations gardées par une règle prioritaire : passées sous silence.
- Sélection de plus de 5 000 opérations : aperçu des 5 000 plus récentes avec le reste annoncé.
- Activation : aperçu au seul enregistrement du formulaire.
- Barre de sélection masquée quand le filtre courant ne montre aucune opération ; compteurs non formatés ; texte « Aucune opération sélectionnée ne change. » repris dans l'aperçu d'une règle.
- Liste virtualisée (`@tanstack/vue-virtual`, dépendance de Nuxt UI) : dépendance directe de plus, lignes de hauteur variable, et aucune ligne rendue dans l'environnement de test sans mise en page.
- Comportement précédent (ADR 0027) : sélection limitée à la page affichée, 50 opérations au plus.

## Conséquences

- Une règle large peut reclasser des centaines d'opérations classées à la main : toutes sont cochées par défaut dans l'aperçu, et la confirmation reste la seule barrière.
- L'aperçu d'une règle charge toutes les opérations de l'utilisateur et planifie toutes celles qu'elle gouverne avant de garder les 5 000 changements les plus récents ; une règle de transfert cherche une contrepartie par opération, une requête chacune. Mesure en test : 5 001 opérations gouvernées par une règle de catégorie, aperçu puis application de 5 000 changements en moins de 5 s.
- Les changements au-delà des 5 000 plus récents ne sont proposés qu'après application et nouvel enregistrement ou activation de la règle, ou depuis la vue Opérations filtrée sur une période plus ancienne.
- Les identifiants d'une sélection étendue sont figés au clic : une opération créée ensuite dans le filtre n'en fait pas partie, une opération supprimée entre-temps fait répondre l'aperçu en 404.
- Les opérations sélectionnées hors de la page affichée ne sont visibles que par le compteur.
- Rendues par tranches, les lignes non encore affichées échappent à la recherche du navigateur et aux lecteurs d'écran jusqu'à ce que le défilement les atteigne.
- Un aperçu de 5 000 changements pèse quelques Mo, chaque changement portant l'opération complète.
- Motif ajouté `higher_priority_rule`, champ ajouté `omitted`, route ajoutée `GET /operations/ids` ; spécification OpenAPI régénérée.
- Tests : identifiants dans l'ordre de la liste, aperçu d'une règle avec motif prioritaire, règle inactive, plafonds des identifiants, de la sélection et des changements, accès croisé des deux routes (NF-SEC-05) ; côté front, sélection conservée et étendue, plafonds, case globale, tranches de 100, aperçu après enregistrement, sans changement et à l'activation.
