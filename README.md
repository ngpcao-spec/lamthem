# Làm Thêm

Dépôt autonome de l’application vietnamienne de mise en relation. Le dossier lamthem contient la version issue du [commit cb0573f de Home-ai](https://github.com/ngpcao-spec/Home-ai/commit/cb0573ffa6d7cc2f95061eaa2bc6943c3f55198e), avec ses écrans utilisateur et son administration.

- [Production actuelle](https://ngpcao-spec.github.io/Home-ai/lamthem/)
- [Préproduction indépendante](https://ngpcao-spec.github.io/lamthem/)

La préproduction utilise deux profils fictifs, travailleur et demandeur. Les photos ajoutées pendant cette recette sont conservées dans le navigateur. Le matching et la messagerie utilisent des données d’essai. L’administration, l’authentification réelle, les appels et les notifications Web Push se recettent séparément.

## Développement

Node.js 24 est utilisé par la publication et par les tests.

~~~sh
npm ci
npm test
npm run build:preview
npm run verify:preview
~~~

Servir dist/lamthem avec un serveur statique local. Le même dossier est publié par le workflow GitHub Actions de ce dépôt. Le build authentifié est disponible via npm run build:auth avec LAMTHEM_SUPABASE_PUBLISHABLE_KEY. Il cible le projet de production actuel et n’est utilisé que sur commande explicite.

## Frontières de la séparation

Le workflow de préproduction vérifie et publie uniquement son propre artefact. Le manifeste et les clés de données fictives correspondent à la préproduction. Le domaine GitHub Pages reste partagé. Un domaine distinct apportera une séparation d’origine au navigateur.

Les 30 migrations et les sept fonctions Edge versionnées servent de référence pour la future séparation du backend. Les deux fonctions audio déjà hébergées, lamthem-voice et lamthem-voice-events, restent gérées dans le projet actuel. Le workflow de préproduction utilise exclusivement le simulateur.

La production est publiée depuis Home-ai avec PRESERVE_HOME_AI. Un futur changement d’URL devra prévoir les redirections Google, les origines autorisées par les fonctions et la transition PWA et Web Push. La mise en service d’un projet Supabase dédié demandera une migration ciblée des comptes, données et fichiers.
