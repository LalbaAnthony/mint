# ADR 0039 · Compteurs à zéro et absence d'alerte en ton neutre dans le bandeau

Statut : acceptée · 2 décembre 2026 · Exigences : DSH-04, CHG-12, CHG-44, CHG-48, CHG-61, CHG-65 · Amende la charte graphique (CHG-44, CHG-61, CHG-65, liste `clientBundle.icons` de la section 12.3, registre des décisions)

## Contexte

Le bandeau du tableau de bord (DSH-04, CHG-65) affichait ses trois compteurs (paiements manuels à venir, opérations à catégoriser, rapprochements à confirmer) en pastille corail pleine quelle que soit leur valeur, conformément à CHG-61. À 0, ces pastilles attiraient l'œil alors qu'elles n'apportaient aucune information à traiter. La carte des alertes actives gardait de même son icône `triangle-alert` en `text-warning` quand elle affichait « Aucune alerte ». Le reste de l'interface réserve déjà la couleur d'attention aux valeurs non nulles : la cloche masque son compteur à 0 (NOTIF-04), le dépassement d'enveloppe n'apparaît qu'au-delà de 0 (CHG-64), l'écart de rapprochement nul est en `text-muted`. Les décisions ci-dessous sont celles du porteur du projet.

## Décision

- Compteurs du bandeau (CHG-61, CHG-65) : au-dessus de 0, pastille pleine `secondary` inchangée (`bg-accent-fill`, `text-accent-on-fill`) ; à 0, même pastille `rounded-full`, `text-xs` 600, tabulaire, en ton neutre `bg-elevated` et `text-muted`. Le chiffre 0 reste affiché et la place de la pastille ne change pas.
- Carte des alertes actives (CHG-65) : avec au moins une alerte, icône `triangle-alert` en `text-warning` ; sans alerte, icône `circle-check` en `text-success`, à côté du texte « Aucune alerte ». Clé `noAlert` du module d'icônes, entrée « Aucune alerte » de la table CHG-44.
- Skeleton du bandeau (CHG-48) : l'icône de la carte des alertes dépend désormais des données et passe en skeleton (`SkeletonCircle` de 20 px) pendant le chargement.
- Le compteur de la cloche de notifications est inchangé : il reste masqué à 0.

## Écarté

- Pastille corail à 0, rendu antérieur.
- Chiffre seul en `text-muted` sans pastille à 0 : la forme change quand le compteur passe à 1.
- Compteur masqué à 0, comme la cloche : la carte perd son chiffre et l'information « rien à faire » n'est plus explicite.
- Carte des alertes sans alerte : `triangle-alert` en `text-warning` permanent (rendu antérieur), `triangle-alert` en `text-muted`, `circle-check` en `text-muted`, `check` en `text-muted`.

## Conséquences

- Le bandeau n'emploie le corail et le jaune que lorsqu'il y a quelque chose à traiter ; à vide, il se lit d'un coup d'œil comme « rien à faire ».
- La carte des alertes ajoute une teinte `success` au bandeau quand il n'y a aucune alerte ; c'est la seule couleur affichée dans ce cas.
- Deux traitements coexistent pour un compteur à 0 : pastille neutre dans le bandeau, compteur masqué sur la cloche.
- Contrastes de `text-muted` sur `bg-elevated` en clair et en sombre vérifiés en recette par le scénario axe (CA-02, ADR 0029).
- Tests unitaires du bandeau : tons `accent` et `neutral` des compteurs, icône et couleur de la carte des alertes avec et sans alerte.
