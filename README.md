# Jellyzzz

A sleep timer for the Jellyfin Web 12.4 video player. Open the moon icon beside the heart and choose 15, 30, 45 or 60 minutes, enter a custom duration (1–1440 minutes), or stop after the current episode or movie. The crossed-out moon means a timer is active. Open it again to check, replace or cancel the timer.

The menu, notifications and accessible labels follow the Jellyfin client’s display language. English, French, German, Spanish, Italian and Portuguese are included. Other languages use English. The plugin catalog description is in English. [Documentation française](README.fr.md)

## Install

1. Open **Dashboard → Plugins → Manage repositories** and add the repository below.
2. Return to **Plugins**, select **Available**, search for **Jellyzzz** and install it. For an update, open the installed plugin and select the new version.
3. Restart the server and reload the client before starting playback.

```text
https://raw.githubusercontent.com/itsKushh/jellyzzz/main/manifest.json
```

Timers belong to the current player window. A timed stop includes time spent paused. End-of-item mode follows the actual end even after seeking and prevents autoplay from advancing the queue. Reloading clears the timer. A suspended WebView checks for an expired timer when it resumes.

## Client support

Jellyzzz adds controls to Jellyfin Web served by your server. Desktop Chromium and touch emulation have been tested. On Android select **Web player**. Desktop, iOS and webOS depend on the app loading the server’s web interface and using its playback controls. Native players such as ExoPlayer, Swiftfin, Android TV and Roku, and separately bundled web clients such as Tizen, use their own controls.

If the plugin is active but the moon is missing, open your server’s `web/index.html?jellyzzz=3` directly and start a video. In browser network tools, check that the navigation document references `../Jellyzzz/sleep.js`, the script loads, and `web/config.json` includes `JellyzzzSleep`.

## Development

Build from the repository root with the .NET 10 SDK:

```sh
dotnet build src/Jellyzzz.csproj -c Release
```

The catalog ZIP contains the DLL with embedded JavaScript and CSS. An ASP.NET startup filter adds the plugin factory to the served index and registers it in the web configuration. Jellyfin Web supplies the playback manager and native toast. End-of-item mode uses the internal 12.4 autoplay flag, which should be checked when porting to a new client version. [Jellyfin Web plugin loader](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/components/pluginManager.js) · [Playback manager](https://github.com/jellyfin/jellyfin-web/blob/v12.4/src/components/playback/playbackmanager.js)
