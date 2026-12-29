# awesome_smps

Carte électronique interactive en 2,5D (React, TypeScript, SVG) d'une alimentation à découpage flyback auto-oscillante (RCC) à double sortie isolée.

**Ouvrir l'application :** https://redatest.github.io/awesome_smps/

## Lancer l'application

Il faut Node.js 20.19 ou plus récent.

```bash
npm install
npm run dev
```

Pour produire la version à publier, dans le dossier `dist` :

```bash
npm run build
```

## Fonctions

- Vue 2,5D ou vue de dessus, avec zoom et déplacement.
- Sens du courant : cycle complet, T2 conduit, T2 bloqué.
- Sept pannes simulables.
- Fiche de chaque composant et de chaque piste : rôle, tension par broche, contrôle hors tension.
- Parcours guidé de l'énergie en 14 étapes, du secteur à la sortie 5 V ou 12 V puis à la régulation, avec les défaillances de chaque étape et la boucle de courant complète (aller et retour par la masse).

La carte se trouve dans `src/RccFlybackPcb.tsx`, le panneau du parcours dans `src/ParcoursPanel.tsx` et ses textes dans `src/parcours.ts` et `src/boucles.ts`.

## Limites

- Les tensions et les courants sont des estimations, pas une simulation électrique.
- R10 (1,5 Ω) et C8 (10 µF / 50 V) sont des ajouts au cahier des charges, avec des valeurs à valider.
- Le tracé est pédagogique. Les distances d'isolement et les largeurs de piste ne sont pas dimensionnées : ne pas fabriquer cette carte telle quelle.
- Le primaire d'une telle alimentation est relié au secteur. Danger de mort en cas de contact, même après coupure tant que C2 est chargé.
