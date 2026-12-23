# Cerise

Moteur de recherche d'emploi : réunit les offres de plusieurs sites, avec filtres par ville, contrat et diplôme. Seules les annonces dont le titre correspond au métier demandé sont affichées ; les métiers proches restent derrière un bouton.

- **En ligne** : GitHub Actions lance `node collecte.js` deux fois par jour et publie le dossier `site/` sur GitHub Pages.
- **Sur PC** : double-clic sur `Lancer Cerise.bat` (Node.js requis), recherche en direct sur les sites.

Chaque offre renvoie vers l'annonce d'origine.

Sources : `lib/sources.js` (France Travail, Meteojob, Jobijoba…) et `lib/sources-plus.js` (HelloWork, enseignes, intérim, employeurs du 35). L'Ille-et-Vilaine est parcourue plus finement, commune par commune et métier par métier. HelloWork limite le nombre de pages par minute : la collecte lui réserve 28 minutes, à petit rythme.
