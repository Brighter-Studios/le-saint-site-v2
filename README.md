# Le saint site v2

Le nouveau site de Brighter Builds, sur [brighter-builds.com](https://brighter-builds.com). Le site est une seule page : **Advent 2026**, le calendrier de l'avent aux couleurs de Brighter : 24 cadeaux du 1er au 24 décembre, plus un 25e le jour de Noël, chacun ouvert à minuit heure de Paris.

## Le contenu des cadeaux n'est pas ici

Chaque jour est un module React servi par l'API du calendrier, qui tourne uniquement sur le homelab et refuse tout contenu avant son heure. Ce dépôt contient seulement la page du calendrier et le kit de composants que les jours utilisent. Lire le code du site ne révèle rien.

## Développer

```bash
npm install
npm run dev        # http://localhost:5173
```

Le serveur de dev redirige `/api` vers `127.0.0.1:8092`. Lance l'API en local (`npm run dev` dans son dépôt) pour voir les cadeaux s'ouvrir. Sans elle, le calendrier s'affiche avec tous les cadeaux fermés.

## Le kit des jours

Le site expose `globalThis.__BRIGHTER_KIT__` (version 1) : son instance de React, Motion et les blocs de `src/kit/components.tsx` (`Prose`, `Devlog`, `Video`, `TikTok`, `Image`, `Gallery`, `LinkCard`, `Callout`, `Code`, `GiftReveal`, `Stat`).

Le contrat se trouve dans `src/kit/api.d.ts`. Si tu le modifies, garde la liste des noms identique dans `src/kit-shims.ts` côté API, puis lance `npm run sync-kit` dans l'API.

## Arborescence

- `src/advent2d/` : la page du calendrier 2D (ciel, portes, panneau du jour, étoile du 25), seule page du site
- `src/advent/` : données du calendrier, API, SSE et chargement des jours
- `src/scene/` : utilitaires partagés (étoile, aléatoire déterministe)
- `src/kit/` : les blocs utilisés par les jours
- `src/components/bits/` : composants [React Bits](https://reactbits.dev) (Counter, ClickSpark)

## Mise en ligne

```bash
docker network create brighter-web   # une seule fois, partagé avec l'API
docker compose up -d --build         # sert le site sur 192.168.1.200:8091
```

Le nginx du conteneur route lui-même `/api/advent/` vers le conteneur `brighter-advent-api` par le réseau `brighter-web`, avec le SSE non bufferisé. Si l'API est arrêtée, le site reste en ligne avec tous les cadeaux fermés. Nginx Proxy Manager n'a besoin que d'un hôte `brighter-builds.com` vers `192.168.1.200:8091`.
