# COTONOU RACING — V1.1

Jeu de course 3D local, inspiré de Cotonou et du Bénin. Moteur Three.js + Vite, prêt pour empaquetage Android avec Capacitor.

## Fonctionnalités présentes
- Scène 3D procédurale enrichie : route, marquages, immeubles avec fenêtres, palmiers, lampadaires, petits stands de bord de route, lumière, brouillard et caméra de poursuite.
- Modèles de voitures détaillés en géométrie 3D : carrosserie, toit, vitrages, rétroviseurs, pare-chocs, calandre, feux, échappements et roues avec jantes.
- Silhouettes différenciées pour SUV, rallye et sportive.
- Ambiances côtières activables sur Route des Pêches et Lac Nokoué, avec eau, maisons sur pilotis et pirogues.
- 6 véhicules avec caractéristiques distinctes.
- Garage, achat de voitures, sélection et équipement.
- Améliorations moteur, freinage et maniabilité (5 niveaux).
- 4 circuits avec déblocage par monnaie virtuelle.
- Trois difficultés : débutant, pilote et pro.
- Circulation, collisions, sortie de route et fin de course.
- Récompenses, pièces, records et statistiques sauvegardés localement.
- Menus : accueil, garage, circuits, pause, résultats et paramètres.
- Commandes clavier et tactiles.
- Effets sonores générés localement avec Web Audio.
- Qualité graphique ajustable.
- Pause automatique lorsque l'application passe en arrière-plan.

## Prérequis
Node.js 20.19+ ou 22.12+, npm et Android Studio pour le build Android.

## Installation et test Web
```bash
npm start
```
Pour tester sur un téléphone du même réseau Wi-Fi, Vite affiche une URL réseau grâce à `--host 0.0.0.0`.

## Build Web
```bash
npm run build
npm run preview
```
Le dossier `dist/` contient les fichiers statiques à déployer sur un hébergeur HTTPS.

## Préparer Android
```bash
npm install
npx cap add android
npm run android:sync
npm run android:open
```
Dans Android Studio : attendre la synchronisation Gradle, puis Build > Generate Signed Bundle / APK. Créer et conserver la clé de signature en lieu sûr.

## À finaliser avant publication commerciale
Ce dépôt est une V1.1 jouable hors ligne. Les voitures et décors sont des modèles procéduraux de prototype, pas des assets artistiques finaux sous licence vérifiée. Les circuits sont des environnements inspirés, pas des reproductions cartographiques exactes.

Ne sont PAS activés :
- Multijoueur en ligne et backend de classement.
- Comptes utilisateurs et synchronisation cloud.
- Google AdMob / consentement publicitaire.
- Paiements réels et achats intégrés.
- Analytics et crash reporting.

Ces éléments nécessitent des comptes développeur, des clés et services externes, un backend sécurisé, des tests, ainsi que les politiques de confidentialité et de consentement. Ne pas mettre en production des achats ou classements en faisant confiance aux données envoyées par le client.

## Sécurité
- La sauvegarde actuelle est locale et modifiable par l'utilisateur via les outils du navigateur : monnaie et progression ne sont pas sécurisées contre la triche.
- Avant multijoueur, valider côté serveur les résultats, transactions et récompenses.
- Ne jamais embarquer de secret/API key privé dans le client.
- Activer HTTPS, validation stricte des entrées, rate limiting et journalisation côté backend.
