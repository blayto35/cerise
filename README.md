# Rana

Moteur de recherche d'emploi : réunit les offres de plusieurs sites, avec filtres par ville, contrat et diplôme. Seules les annonces dont le titre correspond au métier demandé sont affichées ; les métiers proches restent derrière un bouton.

- **En ligne** : GitHub Actions lance `node collecte.js` deux fois par jour et publie le dossier `site/` sur GitHub Pages.
- **Sur PC** : double-clic sur `Lancer Rana.bat` (Node.js requis), recherche en direct sur les sites.

Chaque offre renvoie vers l'annonce d'origine.

Sources : `lib/sources.js` (France Travail, Meteojob, Jobijoba…) et `lib/sources-plus.js` (HelloWork, enseignes, intérim, employeurs du 35) et `lib/sources-35.js` (Directemploi, Crit, Temporis, Samsic, ADMR, employeurs bretons). L'Ille-et-Vilaine est parcourue plus finement, commune par commune et métier par métier. HelloWork limite le nombre de pages par minute : la collecte lui réserve 42 minutes, à petit rythme, et retient dans `hellowork.json` les pages déjà lues. Chaque passage lit les pages jamais vues et garde 4 jours les offres trouvées avant.

Onglet « Mon CV » : `public/cv.js` (étapes), `public/cv-donnees.js` (conseils, compétences et missions par diplôme ou métier) et `public/cv-pdf.js` (modèles, aperçu et PDF). Tout se passe dans le navigateur : le CV n'est envoyé nulle part.

Onglet « Lettre de motivation » : `public/lettre.js` (étapes et phrases proposées) et `public/lettre-donnees.js` (conseils et raisons de postuler par famille de métiers). Il reprend les coordonnées, les conseils par métier et les modèles du CV.

Offres d'alternance : `classeDiplome` (`lib/moteur.js`) reconnaît le diplôme, soit parce que l'annonce le nomme (« Diplôme demandé »), soit d'après le métier (« Correspond à »). Les sigles et écritures sont dans `lib/diplomes.js`.

Directemploi refuse certains passages : dans ce cas, ses dernières offres connues (`directemploi.json`) restent en ligne, 4 jours au plus.
