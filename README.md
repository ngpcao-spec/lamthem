# Làm Thêm

Dépôt de développement et de publication de Làm Thêm, une application vietnamienne de mise en relation. La séparation part de la [version de production 48ed500](https://github.com/ngpcao-spec/Home-ai/commit/48ed5004c2d00fd7e0e8dab557e259247bc8f83f).

- [Production](https://ngpcao-spec.github.io/lamthem/)
- [Administration](https://ngpcao-spec.github.io/lamthem/admin/)
- [Adresse historique](https://ngpcao-spec.github.io/Home-ai/lamthem/)
- [Démonstration indépendante](https://ngpcao-spec.github.io/lamthem/preview/lamthem/)

Les deux adresses de production utilisent le Supabase dédié à Làm Thêm. L’adresse historique conserve le manifeste, le service worker et les clés de stockage des installations existantes. L’adresse autonome utilise sa propre session de navigateur et sa propre installation PWA. La démonstration fonctionne avec des données fictives locales.

## Développement et publication

Node.js 24 est utilisé par la publication et par les tests.

~~~sh
npm ci
npm test
npm run build:preview
npm run verify:preview
~~~

Servir `dist/lamthem` avec un serveur statique. Le build de production utilise la variable publique `LAMTHEM_PRODUCTION_PUBLISHABLE_KEY` du dépôt et exige `PRESERVE_HOME_AI`. Le workflow publie l’application et la démonstration sur GitHub Pages après les vérifications. [SHA autonome](https://ngpcao-spec.github.io/lamthem/release.json)

Pour aligner l’adresse historique après une publication, lancer `Deploy static site to GitHub Pages` dans `ngpcao-spec/Home-ai` avec `preserve_home_ai` et `publish_lamthem` activés. Le workflow importe la copie de compatibilité et vérifie son SHA-256. Il compare les fichiers HOME AI avec la version déjà servie avant le déploiement. [SHA de la copie historique](https://ngpcao-spec.github.io/Home-ai/lamthem/release.json)

## Recette et retour arrière

`npm run build:staging` reste disponible pour un autre projet Supabase. Fournir les paramètres `LAMTHEM_STAGING_REF` et `LAMTHEM_STAGING_PUBLISHABLE_KEY` et activer `PRESERVE_HOME_AI`. Le build de recette rejette les deux projets de production.

Pour restaurer une version autonome, republier le dernier commit validé par un `git revert` ou relancer son workflow Pages, puis aligner la copie de compatibilité. Le premier changement de workflow sur `Home-ai` peut également être annulé par un `git revert`, ce qui rétablit son précédent build Làm Thêm avec le Supabase dédié. Les deux opérations conservent les données, les sessions et les abonnements.
