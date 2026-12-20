# ADR 0044 · Espace en ligne des comptes

Statut : acceptée, amendée par ADR 0045 (bouton juste avant le menu, masqué sous 640 px), amendée par ADR 0046 (bouton et emplacement vide retirés, entrée de menu seule) · 20 décembre 2026 · Exigences : CPT-10, CPT-01, CPT-07, CPT-08, AUTH-08, NF-PWA-02, CHG-41, CHG-44, CHG-47, CHG-68, CHG-69, CHG-107 · Ajoute CPT-10 au cahier des charges, CHG-107, une entrée à la table CHG-44 et des entrées du registre des décisions à la charte graphique

## Contexte

Pour consulter un compte à sa source (relevés, virements, documents), il faut ouvrir à part le site de la banque, par exemple l'interface de la Caisse d'Épargne. Mint ne garde aucune adresse de compte : l'établissement est un texte libre propre à chaque compte (CPT-01), sans référentiel. Le cahier des charges ne dit ni à quoi l'adresse se rattache (compte, établissement), ni combien un compte en porte, ni les schémas admis, ni sa longueur, ni où s'ouvre le site, ni le rendu d'un compte sans adresse, ni le comportement hors ligne (NF-PWA-02), ni le sort de l'adresse dans l'export (AUTH-08). La ligne d'un compte de la vue Comptes porte déjà le bouton « Voir les opérations » et le menu d'actions (ADR 0040) ; sur la carte Comptes courants, la ligne entière est un lien vers la vue Comptes (DSH-06), où un bouton ne peut pas s'imbriquer. L'icône `link` désigne déjà « Rapprochée » (CHG-44). Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- Modèle : une adresse optionnelle par compte, colonne `accounts.online_access_url` de type `text`, nullable, migration 0031. Contrainte `CHECK` : `online_access_url IS NULL OR (online_access_url ~* '^https?://' AND length(online_access_url) <= 2048)`. Plusieurs comptes d'un même établissement portent chacun la leur.
- API : champ `onlineAccessUrl` dans `POST /accounts`, `PATCH /accounts/{id}` et toute réponse qui contient un compte. L'adresse est rognée, puis acceptée si elle commence par `http://` ou `https://` (casse indifférente), a un hôte (nom, IPv4 ou IPv6 entre crochets), un port éventuel d'au plus 65535, ni espace ni caractère de contrôle, et au plus 2048 caractères ; sinon 400 `invalid_url` sur le chemin `onlineAccessUrl`. Les identifiants dans l'adresse (`utilisateur:motdepasse@`) sont acceptés. Omise à la création, elle vaut `null` ; `onlineAccessUrl: null` dans `PATCH /accounts/{id}` la retire. Schéma partagé `shared/schemas/account-online-access.ts`.
- Formulaire de compte (CPT-01) : champ « Espace en ligne » (« Online access »), facultatif, juste après « Établissement », clavier d'adresse web (`inputmode="url"`). Une saisie sans schéma (`://`) reçoit `https://` avant l'envoi ; un champ vide envoie `null`. Erreur sous le champ (CHG-69) : « Adresse invalide » (« Invalid address »).
- Vue Comptes, comptes actifs et archivés (CPT-07, CPT-08) : bouton d'icône `globe`, `ghost` neutre, entre « Voir les opérations » et le menu d'actions, cible tactile de 44 px sous 1024 px (CHG-41), infobulle « Ouvrir l'espace en ligne » (« Open online access »), nom accessible « Ouvrir l'espace en ligne de {compte} ». Il ouvre l'adresse dans un nouvel onglet (`target="_blank"`, `rel="noopener noreferrer"`). Composant `AccountOnlineAccessButton`. Masqué en mode réorganisation, comme les autres boutons de la ligne.
- Compte sans adresse : un emplacement vide de la taille du bouton, masqué aux lecteurs d'écran, garde l'alignement des colonnes de la vue.
- Sous 360 px de large, le bouton et l'emplacement vide sont masqués et l'entrée de menu reste le seul accès : à 320 px, la ligne d'un compte ne contient pas quatre boutons sans défilement horizontal (NF-UX-01, test de reflow de bout en bout).
- Menu d'actions : entrée « Ouvrir l'espace en ligne », icône `globe`, juste après « Voir les opérations », même ouverture dans un nouvel onglet ; absente pour un compte sans adresse.
- Hors ligne (NF-PWA-02, CHG-68) : bouton et entrée désactivés, le bouton avec l'infobulle « Indisponible hors ligne », comme « Voir les opérations ».
- Skeleton de la vue Comptes (CHG-47) : la ligne de compte gagne un troisième emplacement de bouton tactile, masqué sous 360 px.
- Carte Comptes courants du tableau de bord (DSH-06), recherche globale (RCH-01) : aucun accès à l'espace en ligne.
- Export (AUTH-08) : `mint-export.json` contient l'adresse de chaque compte ; le CSV des comptes ne la contient pas.
- Jeu de données de développement : adresses fictives en `.example` sur les comptes du Crédit Agricole et sur le compte Revolut archivé, aucune sur le PEA.

## Écarté

- Rattachement : plusieurs liens libellés par compte (table dédiée, formulaire plus lourd) ; une adresse par établissement, qui demandait un référentiel des établissements, la migration du texte libre et un écran de gestion.
- Accès : entrée de menu seule (deux gestes, peu visible) ; établissement de la ligne de détails transformé en lien (texte de 12 px, cible tactile faible).
- Ordre : bouton avant « Voir les opérations ».
- Schémas : `https` seul (refuse un intranet ou un site ancien).
- Contraintes : 500 caractères ; refus des identifiants dans l'adresse.
- Saisie sans schéma : erreur au lieu du préfixe `https://`.
- Compte sans adresse : bouton masqué (lignes désalignées) ; bouton désactivé avec infobulle (contrôle inerte sur chaque ligne).
- Menu sans adresse : entrée désactivée.
- Hors ligne : bouton et entrée actifs.
- Largeur de 320 px : bouton masqué sous 1024 px (bascule CHG-50, un geste de plus sur tout téléphone) ; boutons d'action accolés sans espacement (un solde large déborde encore) ; emplacement vide seul rétractable (un compte avec adresse déborde encore).
- Icône : `external-link`.
- Libellés : « Site web » et « Ouvrir le site » ; « Lien » et « Ouvrir le lien ».
- Message d'erreur : « Adresse invalide. » avec point, contraire aux autres erreurs de champ.
- Emplacements : carte Comptes courants (bouton après le chevron ou avant le solde), recherche globale.
- Export : adresse dans le JSON et le CSV.
- Jeu de données de développement : comptes sans adresse.

## Conséquences

- La ligne d'un compte compte un bouton de 44 px de plus sous 1024 px, même sans adresse : le nom et le solde disposent de moins de largeur et le nom est tronqué plus tôt.
- Le seuil de 360 px est propre à ce bouton, hors des points de rupture de la charte (CHG-50) ; sous ce seuil, ouvrir l'espace en ligne demande deux gestes.
- Les identifiants éventuellement saisis dans l'adresse sont stockés en clair en base, renvoyés par l'API et inclus dans l'export JSON ; Mint ne les signale pas.
- Une adresse saisie pour un établissement est à ressaisir sur chacun de ses comptes.
- La contrainte `CHECK` ne vérifie que le schéma et la longueur : l'API reste seule garante de l'hôte, du port et des caractères.
- Mint ne vérifie pas que le site répond ni qu'il appartient à l'établissement ; `rel="noopener noreferrer"` empêche la page ouverte d'agir sur l'onglet de Mint et de connaître son adresse.
- Le corps d'une création ou d'une modification de compte reste sous la limite de 32 Ko de l'ADR 0041 avec une adresse de 2048 caractères et une icône à sa taille maximale.
- `docs/openapi.json` est régénéré : schéma `OnlineAccessUrl`, champ `onlineAccessUrl` des schémas `Account`, `CreateAccountRequest` et `UpdateAccountRequest`.
- Tests : schéma partagé (schémas, hôte, port, caractères, longueur), routes (stockage, conservation, remplacement, retrait, compte archivé, refus, corps à la limite, contrainte `CHECK`), export JSON et CSV, jeu de données ; bouton (adresse, nouvel onglet, ordre), emplacement vide, entrée de menu présente ou absente, comptes archivés, mode réorganisation, hors ligne, formulaire (préfixe `https://`, `http` conservé, refus, adresse affichée et retirée).
