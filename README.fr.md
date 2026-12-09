# Jellyzzz

La lune barrée indique un minuteur actif. Le menu et les notifications suivent la langue de Jellyfin (anglais, français, allemand, espagnol, italien ou portugais), avec l’anglais par défaut.

Un minuteur de sommeil pour le lecteur vidéo de Jellyfin 12.4. Touchez la lune juste avant le cœur dans la barre du lecteur. Choisissez 15, 30, 45 ou 60 minutes, saisissez une durée de 1 à 1 440 minutes, ou choisissez **Après mon épisode** ou **Après mon film**. La notification de Jellyfin confirme le choix. Rouvrez la lune pour consulter, remplacer ou annuler le minuteur.

Une durée correspond au temps écoulé, pauses comprises. Le mode fin de vidéo suit le média même après un déplacement dans la vidéo. Jellyfin termine la lecture et enregistre la progression. Le choix reste local à la fenêtre du lecteur. Recharger la page le réinitialise. Si le système suspend complètement la WebView, un délai expiré est traité à sa reprise.

## Installation

1. Dans le tableau de bord administrateur, ouvrez **Extensions / Plugins → Dépôts**, ajoutez un dépôt nommé **Jellyzzz** et enregistrez l’URL ci-dessous.
2. Revenez dans **Extensions**. Le filtre de statut affiche **Installé** par défaut. Choisissez **Disponible** dans le premier groupe de filtres et **Tout** dans les catégories. Recherchez **Jellyzzz**, ouvrez sa fiche et installez-le. Redémarrez le serveur puis rechargez le client web ou relancez l’application.
3. Lancez une vidéo et ouvrez ses commandes pour afficher la lune.

```text
https://raw.githubusercontent.com/itsKushh/jellyzzz/main/manifest.json
```

Le serveur télécharge l’archive à l’installation. Pendant la lecture, le navigateur charge le script depuis votre propre serveur Jellyfin. Pour désinstaller, supprimez Jellyzzz dans le tableau de bord, redémarrez le serveur et rechargez le client.

## Plugin actif, lune absente

Dans un navigateur, ouvrez le lecteur depuis la page `web/index.html?jellyzzz=1` de votre serveur, en conservant son préfixe éventuel. Relancez une vidéo et affichez les commandes. Ce lien demande une nouvelle copie de la page qui initialise Jellyfin Web. Le menu apparaît au-dessus de la lune, au début du groupe des actions vidéo.

Si la lune reste absente, vérifiez dans les outils réseau du navigateur que le **document de navigation** contient une balise de script vers `../Jellyzzz/sleep.js`, que ce script est chargé et que `web/config.json` contient `JellyzzzSleep`. Le serveur peut livrer ces ressources correctement tandis qu’un onglet, un client web hébergé séparément ou un cache intermédiaire utilise encore une autre page d’entrée.

## Clients

| Client | Disponibilité du bouton |
| --- | --- |
| Jellyfin Web servi par Jellyfin 12.4 | Vérifié sous Chromium sur ordinateur et en émulation tactile. |
| Jellyfin Desktop | Attendu quand l’interface et les commandes vidéo proviennent du client web de ce serveur. Pas d’essai sur l’application installée. |
| Jellyfin Mobile Android et iOS | Attendu avec la WebView du serveur et les commandes de lecture web. Sur Android, sélectionner **Lecteur web**. Une application externe ou un écran de lecture natif utilise ses propres commandes. Pas d’essai sur appareil physique. |
| Android TV, Roku, Swiftfin | Interface vidéo native. Le bouton nécessite une intégration dans le client concerné. |
| Samsung Tizen | L’application standard embarque sa propre copie de Jellyfin Web, hors de portée du plugin serveur. |
| LG webOS ou navigateur TV | Possible si le téléviseur charge le client web du serveur et dispose d’un moteur compatible. Télécommande et lecture sur téléviseur non validées. |

Le plugin cible la lecture locale. Une interface Jellyfin Web hébergée par un serveur statique distinct doit être intégrée séparément.

## Intégration dans Jellyfin 12.4

Le serveur charge les DLL des extensions, enregistre leurs services puis découvre leurs contrôleurs MVC. Le catalogue associe un GUID et une version d’ABI à une archive ZIP, dont Jellyfin vérifie le MD5. Jellyzzz utilise un filtre de démarrage ASP.NET et un contrôleur qui sert le JavaScript embarqué. Le filtre ajoute le script à la réponse HTML du client et son nom au tableau `plugins` du `config.json` servi sous `/web/`. Les fichiers de Jellyfin peuvent rester en lecture seule. Une configuration web personnalisée doit conserver le tableau des plugins. [Serveur et fichiers statiques](https://github.com/jellyfin/jellyfin/blob/v12.4/Jellyfin.Server/Startup.cs) · [Chargement des plugins](https://github.com/jellyfin/jellyfin/blob/v12.4/Emby.Server.Implementations/Plugins/PluginManager.cs) · [Installation](https://github.com/jellyfin/jellyfin/blob/v12.4/Emby.Server.Implementations/Updates/InstallationManager.cs)

Côté client, Jellyfin Web instancie la fabrique déclarée sur la fenêtre et lui transmet `playbackManager`, `events` et `toast`. Le bouton reprend le contrôle des réglages vidéo et le menu utilise les classes du thème. Pour une durée fixe, Jellyzzz appelle `playbackManager.stop(player)`. Pour une fin de média, il désactive temporairement `_playNextAfterEnded` pour laisser Jellyfin traiter la fin naturelle sans enchaîner la file. Ce champ et les sélecteurs du lecteur sont internes à 12.4 et doivent être revérifiés lors d’une mise à niveau. [Chargeur web](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/components/pluginManager.js) · [Commandes vidéo](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/apps/legacy/controllers/playback/video/index.html) · [Gestionnaire de lecture](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/components/playback/playbackmanager.js)

Jellysleep documente une dépendance à JavaScript Injector. Jellyzzz assure lui-même l’intégration avec le chargeur web et fonctionne sans extension supplémentaire. [Jellysleep](https://github.com/jon4hz/jellyfin-plugin-jellysleep#requirements)

Sources des clients : [Jellyfin Desktop](https://github.com/jellyfin/jellyfin-desktop), [Android](https://github.com/jellyfin/jellyfin-android), [iOS](https://github.com/jellyfin/jellyfin-expo), [Tizen](https://github.com/jellyfin/jellyfin-tizen), [webOS](https://github.com/jellyfin/jellyfin-webos).

## Compilation

Depuis la racine du dépôt avec le SDK .NET 10 :

```sh
dotnet build src/Jellyzzz.csproj -c Release
```

L’archive du catalogue contient uniquement `Jellyzzz.dll` à sa racine. Le script client est une ressource de cette DLL.
