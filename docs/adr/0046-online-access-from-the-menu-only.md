# ADR 0046 · Espace en ligne ouvert par le menu seul

Statut : acceptée · 20 décembre 2026 · Exigences : CPT-07, CPT-08, CPT-10, CHG-47, CHG-107, CHG-108 · Amende l'ADR 0044 (bouton de l'espace en ligne et emplacement vide), l'ADR 0045 (place du bouton, masquage sous 640 px, emplacement du skeleton), CPT-10 du cahier des charges, CHG-107, CHG-108 et le registre des décisions de la charte graphique

## Contexte

Le bouton d'icône `globe` de l'ADR 0044, placé juste avant le menu d'actions par l'ADR 0045, laisse sur chaque compte sans adresse un emplacement vide de sa taille (32 px, 44 px sous 1024 px) pour garder les menus alignés. Dans une liste qui mêle comptes avec et sans adresse, cet emplacement se lit comme un trou entre le solde et le menu. L'entrée « Ouvrir l'espace en ligne » du menu d'actions donne déjà accès à l'adresse sur toutes les largeurs, et seule elle sous 640 px. Les décisions ci-dessous sont celles du porteur du projet, prises après usage.

## Décision

- Le bouton de l'espace en ligne est retiré de la ligne d'un compte avec son emplacement vide, sur toutes les largeurs, pour les comptes actifs et archivés (CPT-07, CPT-08). Le composant `AccountOnlineAccessButton`, le type `AccountOnlineAccessButtonProps` et la clé i18n `accounts.openOnlineAccessOf` sont supprimés.
- L'entrée « Ouvrir l'espace en ligne » du menu d'actions est le seul accès (CPT-10). Elle reste telle que l'ADR 0044 la définit : icône `globe`, juste après « Voir les opérations », absente sans adresse, ouverture dans un nouvel onglet, désactivée hors ligne.
- La ligne d'un compte, actif ou archivé, se termine par le solde puis le menu d'actions, sur toutes les largeurs (CHG-108).
- Skeleton de la vue Comptes (CHG-47) : l'emplacement de bouton tactile de l'espace en ligne est retiré, seul reste celui du menu.

## Écarté

- Bouton `globe` juste avant le menu, avec un emplacement vide pour un compte sans adresse et masqué sous 640 px (ADR 0044, ADR 0045).
- Entrée de menu gardée sans icône : seule entrée du menu sans icône.
- Entrée de menu retirée aussi : l'adresse ne serait plus lisible que dans le formulaire de compte, sans moyen de l'ouvrir depuis la liste.

## Conséquences

- Ouvrir l'espace en ligne d'un compte demande deux gestes sur toutes les largeurs, comme ouvrir ses opérations (ADR 0045).
- Les menus d'actions restent alignés en colonne sans emplacement réservé ; à partir de 640 px, le nom et les détails d'un compte gagnent la largeur du bouton.
- Rien dans la ligne ne signale qu'un compte a un espace en ligne : il faut ouvrir son menu.
- L'icône `globe` reste dans la table CHG-44 et dans les icônes embarquées, pour l'entrée de menu.
- Tests : tests unitaires de la vue Comptes (aucun bouton ni emplacement, comptes actifs et archivés, avec ou sans adresse ; menu juste après le résumé du compte ; entrée de menu et son état hors ligne) ; test de bout en bout (aucun bouton ni emplacement).
