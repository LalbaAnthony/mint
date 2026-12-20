# ADR 0048 · Les enveloppes deviennent des budgets

Statut : acceptée · 20 décembre 2026 · Exigences : BUD-01 à BUD-08, PRV-04, AUTH-08, RCH-02, RCH-04, RCH-06, RAC-03, CHG-44, CHG-53, CHG-55, CHG-64 · Amende les sections 1.4, 3.12 et 5.5 du cahier des charges, CHG-44, CHG-64 et le registre des décisions de la charte graphique, et les termes de tous les ADR antérieurs

## Contexte

Le plafond mensuel posé sur des catégories de dépenses s'appelait « enveloppe » (`envelope`) dans l'interface, le code, l'API, la base et la documentation. Une fonctionnalité à venir utilisera ce mot dans un autre sens : deux notions sous un même nom rendraient le code et les écrans ambigus. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- L'objet s'appelle « budget » (`budget`) partout : libellés français et anglais, fichiers, composants, types, clés i18n, routes, schémas, tables et documentation. Les ADR antérieurs sont réécrits avec le nouveau terme.
- L'ancien terme n'est admis que dans le présent ADR et dans `api/migrations/` : les migrations 0014, 0025 et 0026, déjà appliquées, gardent leur nom et leur contenu, et la migration 0032 fait le renommage.
- Migration 0032 : tables `budgets`, `budget_categories` et `budget_month_overrides`, colonnes `budget_id`, contraintes et index. Les données sont conservées, dans les deux sens.
- Le montant du mois s'appelle « Montant » (colonne, totaux) et `amountCents` dans l'API et le code. Il s'appelait « Budget » et `budgetCents`, nom désormais pris par l'objet.
- Les exigences ENV-01 à ENV-08 deviennent BUD-01 à BUD-08, sans changement de numéro ni de contenu.
- L'icône des budgets est `chart-pie`, à la place de `mail` (CHG-44).
- Contrat de l'API : `/budgets` et `/budgets/:id/months/:month`, champs `budgetId`, `budgets` et `budgetShares`, code d'erreur `category_in_budget`. Export (AUTH-08) : `budgets.csv` dans les deux langues, clés `budgets` et `budgetMonthOverrides` de `mint-export.json`.

## Écarté

- Réécrire les migrations déjà appliquées : Umzug les rejouerait en production sous leur nouveau nom.
- Vues de compatibilité sous les anciens noms de tables : elles occuperaient ces noms en base jusqu'à une migration de suppression.
- Redirection des anciennes adresses : elle garderait l'ancien terme dans le code et occuperait une adresse utile à la fonctionnalité à venir.
- Colonne « Budget » ou « Alloué » : le premier nom désigne déjà l'objet, le second introduit un terme de plus.
- Garder le préfixe ENV : il dérive de l'ancien terme.
- Icônes `coins`, `gauge` et `mail`.

## Conséquences

- Une version antérieure à la migration 0032 ne fonctionne pas sur le schéma renommé : un retour arrière au-delà demande d'annuler d'abord cette migration (`docs/deployment.md`, section 7). Pendant le déploiement, l'ancienne version échoue sur les vues qui lisent les budgets entre la migration et la bascule des conteneurs.
- Les favoris vers l'ancienne adresse de la vue mènent à une erreur 404. Une application restée ouverte sur l'ancienne version échoue sur ces vues jusqu'à son rechargement (NF-PWA-04), et la copie hors ligne de la vue n'existe sous sa nouvelle adresse qu'après un premier passage en ligne (ADR 0023).
- Les exports déjà téléchargés gardent les anciens noms de fichier et de clés.
- Les messages de commit antérieurs citent l'ancien terme et les exigences ENV-01 à ENV-08.
