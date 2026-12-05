# ADR 0041 · Icônes des comptes

Statut : acceptée · 5 décembre 2026 · Exigences : CPT-09, CPT-01, CPT-08, AUTH-08, DSH-06, RCH-01, NF-ACC-01, CHG-30, CHG-41, CHG-44, CHG-47, CHG-69, CHG-106 · Ajoute CPT-09 au cahier des charges, CHG-106 et des entrées du registre des décisions à la charte graphique

## Contexte

Un compte n'est identifié que par son nom, dans les listes comme dans les sélecteurs. Les noms se ressemblent souvent (« Livret A », « Livret A joint »), et un logo de banque se repère plus vite qu'un nom. Le cahier des charges ne prévoit aucune image de compte : ni sa source, ni son stockage, ni son traitement, ni son rendu, ni les emplacements où elle s'affiche, ni ce qui la remplace quand elle manque, ni son sort dans l'export (AUTH-08). Les images sont petites : quelques kilo-octets chacune, pour quelques dizaines de comptes par utilisateur. La CSP n'autorise les images que depuis l'origine et les URL `data:` (CHG-103). Safari ne sait pas encoder en WebP depuis un canvas (WebKit, bug 226950). Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- Source : une image importée par l'utilisateur, pour les comptes seulement ; les moyens de paiement n'ont pas d'icône propre.
- Stockage : colonne `accounts.icon` de type `text`, nullable, contenant l'URL `data:` complète. Contrainte `CHECK` : `icon IS NULL OR (icon ~ '^data:image/(webp|png);base64,' AND length(icon) <= 24000)`.
- Traitement dans le navigateur, avant l'envoi : fichiers PNG, JPEG, WebP et SVG d'au plus 5 Mo ; carré central de l'image (recadrage `cover`), réduit par moitiés successives puis ramené à 64 x 64 px ; SVG rastérisé à 64 px. Encodage WebP (qualité 0,9) quand le navigateur sait le produire (Chrome, Edge, Firefox), PNG sinon (Safari). Le fichier est lu en URL `data:`, compatible avec la CSP, sans URL `blob:`.
- API : `icon` accepte une URL `data:` WebP ou PNG en base64 valide, dont la signature correspond au type annoncé, de 64 x 64 px et d'au plus 16 Kio une fois décodée ; sinon 400 `invalid` sur le chemin `icon`. `icon: null` dans `PATCH /accounts/{id}` retire l'icône. La limite du corps JSON passe de 16 à 32 Ko sur `POST /accounts` et `PATCH /accounts/{id}` seulement.
- Formulaire de compte : à gauche du champ Nom, un bouton carré `outline` neutre de la hauteur du champ (cible tactile de 44 px sous 1024 px, CHG-41) montre l'aperçu de 20 px et ouvre le choix de fichier ; infobulle et nom accessible « Choisir une icône ». Juste après lui, quand une image est définie, un bouton d'icône `x` `ghost` neutre, infobulle et nom accessible « Retirer l'icône », remet l'aperçu sur les initiales et rend le focus au carré. Le changement ou le retrait n'est appliqué qu'à « Enregistrer ». Le focus initial reste sur le champ Nom vide (CHG-69). Erreurs sous la ligne Icône et Nom, en `text-error` avec icône (CHG-69) : « Format non pris en charge : PNG, JPEG, WebP ou SVG. », « Fichier trop lourd : 5 Mo au plus. », « Image illisible. ».
- Rendu (CHG-106) : carré arrondi (`rounded-sm`) de 20 px partout. Sans image, initiales : premier caractère des deux premiers mots du nom, en majuscules (« Livret A » : LA, « N26 » : N, « La Banque Postale » : LB), en 12 px (`text-xs`) 600 resserré, `text-highlighted` sur la teinte de l'usage à 15 % (CHG-21). Image et initiales sont masquées aux lecteurs d'écran : le nom du compte est toujours à côté.
- Emplacements : tous les sélecteurs de compte, dans la liste et dans le déclencheur fermé (comptes d'une opération, d'une échéance et d'une enveloppe, compte d'un moyen de paiement, import, règles, périmètre de prévision, compte par défaut du profil, contrepartie de la conversion en transfert) ; sélecteur de source de paiement, où un moyen de paiement montre l'icône de son compte ; filtre Comptes des opérations, dont le déclencheur montre l'icône et le nom de chaque compte choisi ; vue Comptes, comptes actifs et archivés, entre le bouton déplier (ou la poignée en réorganisation) et le nom ; carte Comptes courants du tableau de bord (DSH-06) ; recherche globale, modale et page de résultats, à la place de l'icône `wallet` (RCH-01).
- Entrées qui ne sont pas des comptes : « Tous les comptes » avec l'icône Lucide `wallet`, « Aucun » (compte par défaut du profil) avec `ban`, en `text-muted` (CHG-44).
- Export (AUTH-08) : `mint-export.json` contient l'icône de chaque compte ; le CSV des comptes ne la contient pas.
- Jeu de données de développement : comptes sans icône.

## Écarté

- Source : image importée ou icône Lucide au choix ; image ou couleur et initiales au choix ; icône propre aux moyens de paiement.
- Stockage : colonne `bytea` et type MIME ; table et route dédiées ; validation par l'API seule, sans contrainte `CHECK`.
- Traitement : carré de 128 px ; recadrage interactif ; image envoyée telle quelle ; PNG partout ; JPEG en repli sous Safari (pas de transparence) ; encodeur WebP en WebAssembly.
- Formats : GIF, AVIF et HEIC. Poids maximal : 2 Mo, 10 Mo.
- Forme : rond (coins des logos carrés coupés) ; image brute sans masque.
- Sans image : rien ; icône Lucide de l'usage ; carré vide neutre ; initiales sur fond neutre ; une seule lettre.
- Initiales : aplat plein de l'usage et texte blanc (environ 3,7:1 sur teal-600, sous le contraste AA de NF-ACC-01) ; aplat plein et initiales décoratives ; 10 px par défaut de `UAvatar` (sous les 12 px de CHG-30).
- Taille : 24 px ou 32 px dans les listes.
- Sélecteurs : icône dans la liste seulement, pas dans le déclencheur ; filtre multiple avec les icônes seules ou les noms seuls ; emplacement vide ou rien pour les entrées qui ne sont pas des comptes ; `circle-off`, `circle-dashed` ou `minus` pour « Aucun ».
- Recherche globale : `wallet` gardé à côté de l'icône ; aucun changement.
- Formulaire : champ « Icône » séparé ; zone de dépôt `UFileUpload` ; aperçu de 32 px ou de 64 px ; retrait par un lien texte ou un menu sur le carré.
- Export : icône dans le JSON et le CSV ; exclue des deux.
- Jeu de données de développement : comptes avec icônes.
- Cahier des charges : amendement de CPT-01 au lieu d'une exigence propre.

## Conséquences

- Le corps d'une création ou d'une modification de compte peut atteindre 32 Ko ; les autres routes gardent la limite de 16 Ko.
- Un utilisateur stocke au plus 16 Kio décodés par compte, soit environ 24 000 caractères en base. La contrainte `CHECK` ne vérifie que le préfixe et la longueur : l'API reste seule garante de la signature et des dimensions.
- Une image très détaillée peut dépasser 16 Kio même en 64 x 64 px, surtout en PNG sous Safari : le formulaire l'annonce comme « Image illisible. ».
- L'icône passe dans chaque réponse qui contient un compte (`GET /accounts/overview`, listes, recherche) : quelques kilo-octets par compte.
- Le premier élément focalisable du champ Nom est désormais le carré d'icône : l'autofocus des formulaires vise le contrôle désigné par le libellé (`for`), puis le premier contrôle focalisable.
- Tests : schéma partagé (dimensions WebP VP8, VP8L, VP8X et PNG, signatures, 16 Kio), routes (stockage, remplacement, retrait, refus, corps à la limite, contrainte `CHECK`), export JSON et CSV ; initiales, contrôle du fichier, étapes de réduction, repli PNG, composants d'icône et de sélection, formulaire (aperçu, envoi, retrait, erreur, focus) ; scénario Playwright Chromium qui importe un SVG et vérifie l'image WebP de 64 px sans violation de CSP.
