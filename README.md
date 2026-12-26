# Làm Thêm

Dépôt autonome de l’application vietnamienne de mise en relation. Le dossier lamthem contient la version issue du [commit cb0573f de Home-ai](https://github.com/ngpcao-spec/Home-ai/commit/cb0573ffa6d7cc2f95061eaa2bc6943c3f55198e), avec ses écrans utilisateur et son administration.

- [Production actuelle](https://ngpcao-spec.github.io/Home-ai/lamthem/)
- [Préproduction indépendante](https://ngpcao-spec.github.io/lamthem/)

La préproduction propose deux modes. `preview` utilise deux profils fictifs et conserve leurs données dans le navigateur. `staging` utilise de vrais comptes et des données de recette dans un projet Supabase dédié. Le fichier [release.json](https://ngpcao-spec.github.io/lamthem/release.json) indique le mode servi et son SHA.

## Développement

Node.js 24 est utilisé par la publication et par les tests.

~~~sh
npm ci
npm test
npm run build:preview
npm run verify:preview
~~~

Servir dist/lamthem avec un serveur statique local. Le même dossier est publié par le workflow GitHub Actions de ce dépôt. Le build authentifié est disponible via npm run build:auth avec LAMTHEM_SUPABASE_PUBLISHABLE_KEY. Il cible le projet de production actuel et n’est utilisé que sur commande explicite.

## Recette sur iPhone

En mode `staging`, ouvrir la préproduction dans Safari et choisir **Partager → Sur l’écran d’accueil**. Ouvrir **Làm Thêm thử** depuis son icône et se connecter avec un compte de recette. Dans **Cá nhân → Thông báo**, choisir **Bật thông báo**.

Avec le second compte, créer une mission de test et inviter le travailleur. Verrouiller l’iPhone pour vérifier la réception, puis ouvrir l’invitation depuis la notification. Après acceptation, échanger un message et une photo entre les deux comptes. Poursuivre le scénario avec la réalisation, le règlement déclaré et l’évaluation sur la mission fictive. Noter le rôle, le SHA, l’heure et l’état de l’appareil pour chaque résultat.

## Frontières de la séparation

Le workflow de préproduction vérifie et publie uniquement son propre artefact. Le manifeste et les clés de données fictives correspondent à la préproduction. Le domaine GitHub Pages reste partagé. Un domaine distinct apportera une séparation d’origine au navigateur.

Les 30 migrations et les sept fonctions Edge versionnées servent de base au projet de recette. Les deux fonctions audio restent gérées dans le projet actuel. Le mode `staging` exige `PRESERVE_HOME_AI`, un identifiant de projet distinct et une clé publique de test. Le retrait de la variable GitHub `LAMTHEM_STAGING_REF` et une nouvelle exécution du workflow rétablissent le mode `preview`.

La production est publiée depuis Home-ai avec PRESERVE_HOME_AI. Un futur changement d’URL devra prévoir les redirections Google, les origines autorisées par les fonctions et la transition PWA et Web Push. La mise en service d’un projet Supabase dédié demandera une migration ciblée des comptes, données et fichiers.
