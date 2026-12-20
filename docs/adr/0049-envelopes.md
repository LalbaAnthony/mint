# ADR 0049 · Enveloppes

Statut : acceptée · 20 décembre 2026 · Exigences : ENL-01 à ENL-09, US-21, AUTH-08, ADM-06, CPT-07, DSH-05, RCH-02, RCH-04 à RCH-06, RAC-03, NF-PWA-02, NF-QUA-02, CHG-44, CHG-45, CHG-53, CHG-55, CHG-61, CHG-65, CHG-110 · Amende les sections 1.4, 2, 3, 4, 5, 6 et 8 du cahier des charges, les règles de calcul (section 14) et la charte graphique

## Contexte

L'utilisateur veut préparer les projets assez importants pour demander une prévision financière : achat d'une voiture, d'un téléviseur. L'argent mis de côté pour un projet est placé sur un ou plusieurs comptes. L'ADR 0048 a libéré le mot « enveloppe » pour cet objet. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

Modèle :

- Une enveloppe porte un libellé, un objectif (montant positif), une date cible facultative, une note facultative et des parts. Une part est un montant positif réservé sur un compte actif d'usage Épargne de précaution, Épargne ou Investissement, un compte au plus une fois par enveloppe. Le réservé est la somme des parts : il n'existe pas de champ « réservé » global.
- Les parts sont saisies à leur valeur courante, sans historique de versements. Elles sont listées dans l'ordre des comptes de la vue « Où est mon argent » (CPT-08), quel que soit l'ordre de saisie.
- Tables `envelopes` (`label`, `target_cents`, `target_date`, `note`, `archived_at`) et `envelope_parts` (`envelope_id`, `account_id`, `amount_cents`), migration 0033. `user_id` porte les références composées vers `envelopes` et `accounts`, comme pour `budget_categories` (ADR 0013). Une part disparaît avec son enveloppe ou son compte.
- Suivi seul : soldes, prévision, calendrier, alertes, tableau de bord hors de la carte Enveloppes et vue Comptes ignorent les enveloppes.

Contrôle des parts (ENL-03) :

- À chaque création ou modification d'une enveloppe, toutes ses parts sont vérifiées : pour chaque compte, la somme des parts de toutes les enveloppes actives ne dépasse pas le solde actuel (solde calculé du jour, ou solde de référence d'un placement). Au-delà, l'API répond 400 `validation_failed` sur `parts.N.amountCents` avec le message `exceeds_available`, et rien n'est enregistré. Une enveloppe dont un compte a baissé sous ses parts ne s'enregistre donc plus sans réduire la part.
- Les comptes concernés sont verrouillés (`SELECT ... FOR UPDATE`) pendant la transaction, pour que deux enregistrements simultanés ne dépassent pas ensemble le solde.
- Une baisse du solde après l'enregistrement ne déclenche rien.
- Le formulaire affiche le disponible de chaque part (solde actuel moins les parts des autres enveloppes actives), lu dans la réponse de `GET /envelopes`.

Calculs (règles de calcul, section 14) :

- Reste = max(0, objectif − réservé) ; excédent = max(0, réservé − objectif). Un excédent est permis ; à partir de 100 % l'enveloppe est « Objectif atteint ». Le total du reste additionne les restes, sans compensation par les excédents.
- Effort mensuel = reste / nombre de mois, arrondi au centime supérieur. Le mois courant compte si aujourd'hui tombe entre le 1er et le 14, le mois de la date cible compte si elle tombe le 15 ou après, les mois intermédiaires comptent toujours. À 0 mois, l'effort vaut tout le reste. Date cible passée : pas d'effort, badge « Date dépassée ». La règle est affichée sous le champ Date cible et dans une infobulle de l'effort, qui indique aussi son nombre de mois.

Cycle de vie :

- Archiver une enveloppe retire ses parts et garde libellé, objectif, date cible et note ; la confirmation n'apparaît que si elle a des parts. Restaurer la rend active sans part. Une enveloppe archivée reste modifiable, sans parts ; une modification qui lui en donne répond 409 `archived`. Supprimer l'efface avec ses parts.
- Archiver ou supprimer un compte, ou le passer en usage Courant, retire ses parts. Avant l'action, l'interface nomme les enveloppes touchées et le montant retiré : confirmation d'archivage (ajoutée seulement quand le compte porte des parts ; un compte sans part s'archive directement, comme avant), confirmation de suppression, avertissement du formulaire du compte au passage en Courant.

Interface :

- Vue « Enveloppes » (`/envelopes`), icône `target`, après Budgets dans la barre latérale et le tiroir « Plus ». Tableau à partir de 1024 px, lignes en dessous, totaux objectif, réservé, reste et effort mensuel, comme les budgets. Enveloppes actives par date cible croissante, sans date en fin, puis par libellé ; parts sous le libellé (icône, nom, montant) ; badges juste après le libellé ; barre `primary`, `success` à partir de 100 %. Section repliée des archivées, les plus récemment archivées d'abord, avec libellé, objectif, date cible et menu Restaurer, Modifier, Supprimer.
- Carte « Enveloppes » du tableau de bord sous Comptes courants, total réservé sur total des objectifs en en-tête, une ligne par enveloppe active vers la vue ; absente sans enveloppe active.
- Recherche globale : libellé, note et objectif (montant exact) ; section Enveloppes après Budgets ; ligne réservé sur objectif et pourcentage ; archivées en fin de section avec le badge « Archivée » ; ouverture par mise en évidence dans la vue.
- Mode masqué : montants de la vue, de la carte et de la recherche ; formulaire en clair, aide « Disponible » comprise ; pourcentages et barres visibles.
- Hors ligne : `GET /envelopes` rejoint les réponses gardées (NF-PWA-02), écritures désactivées.
- Ctrl+Alt+N crée une enveloppe sur la vue Enveloppes (RAC-03), sans nouvelle touche dans le catalogue de l'ADR 0035.
- Export (AUTH-08) : `enveloppes.csv` (`envelopes.csv` en anglais) et clés `envelopes` et `envelopeParts` de `mint-export.json`.

Contrat de l'API :

- `GET /envelopes` : enveloppes actives avec leur état calculé, archivées, totaux, et comptes éligibles avec leur solde actuel et leurs parts réservées.
- `POST /envelopes`, `PATCH /envelopes/:id` (la liste `parts`, quand elle est fournie, remplace toutes les parts), `POST /envelopes/:id/archive`, `POST /envelopes/:id/restore`, `DELETE /envelopes/:id`.
- Codes : 404 pour une enveloppe ou un compte inconnu ; 400 `validation_failed` avec `exceeds_available` ou `account_not_eligible` sur la part en cause ; 409 `archived` et `not_archived`.

Exigences : identifiant ENL (ENL-01 à ENL-09), lot 5 « Projets » de priorité Could, critère de sortie US-21.

## Écarté

- Objectif seul mesuré par les soldes des comptes, ou somme réservée sans objectif.
- Comptes entiers dédiés à une enveloppe, ou réservé calculé à partir des mouvements rattachés à l'enveloppe.
- Somme réservée globale indépendante des parts.
- Date cible obligatoire, ou absente.
- Disponible affiché dans la vue Comptes ; achat projeté dans la prévision à la date cible.
- Parts sans contrôle, ou avec un simple avertissement ; contrôle limité aux parts ajoutées ou augmentées.
- Comptes courants éligibles.
- Historique daté des versements.
- Archivage ou changement d'usage d'un compte refusé tant qu'il porte des parts ; parts gardées et signalées.
- Suppression seule en fin de projet ; archivage qui gèle les parts.
- Navigation après Comptes ; icônes `mail`, `goal`, `gift`.
- Somme réservée plafonnée à l'objectif.
- Nombre de mois du mois courant au mois cible inclus, ou au mois précédent ; seuil à la moitié réelle du mois, ou entre le 15 et le 16.
- Effort arrondi au centime le plus proche ; reste négatif compensant les totaux ; totaux sans effort.
- Préfixe ENV, qui désignait les budgets dans d'anciens messages de commit, et PRJ ; ajout au lot 4.

## Conséquences

- Le nom `envelope`, réservé aux migrations par l'ADR 0048, désigne désormais ce nouvel objet dans tout le code. Les migrations 0014, 0026 et 0032 gardent l'ancien sens ; la migration 0033 crée de nouvelles tables `envelopes` et `envelope_parts`, après le renommage de 0032.
- Annuler la migration 0032 demande d'annuler d'abord la migration 0033, ce que fait Umzug en remontant l'ordre des migrations.
- Les parts d'un compte peuvent dépasser son solde après une baisse : aucun signal n'apparaît dans la vue, et l'enveloppe se réenregistre seulement après réduction de la part.
- Le formulaire de compte et la vue Comptes lisent `GET /envelopes` pour nommer les parts touchées avant l'archivage, la suppression ou le passage en Courant.
- Les nouvelles routes ont leurs scénarios d'accès croisé (NF-SEC-05).
