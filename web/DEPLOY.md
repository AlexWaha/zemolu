# Deploying zemolu.alexwaha.com

The site is static: `npm run build` in `web/` writes `dist/` (prerendered `/` and `/privacy/`).
Nothing runs on the server; nginx serves the folder.

## How it works

| Piece | Where |
|---|---|
| Build and upload | `.github/workflows/site.yml` in this repo (AlexWaha/zemolu). Runs on push to `main` when `web/**` or the extension manifest changes, or by hand (Actions > Deploy site > Run workflow). Builds `web/`, clears the server folder, uploads `dist/` with scp. Same approach as AlexWaha/course. |
| Web server | AlexWaha/infra: `conf/nginx/sites/prod/zemolu.conf` and the bind-mount `${ZEMOLU_STATIC_PATH}:/var/www/zemolu:ro` of `shared_nginx`. |
| TLS | Cloudflare origin certificate of the infra nginx (`*.alexwaha.com`). Cloudflare SSL mode Full (strict). |
| DNS | Cloudflare, `zemolu` proxied (orange cloud) to the VPS. |
| Version on the page | Read from `app/public/manifest.json` at build time, so a release that bumps the manifest also redeploys the site. |

## One-time setup

1. Server: create the folder and add `ZEMOLU_STATIC_PATH=<folder>` to the infra `.env` on the server.
   This must happen before the infra change is deployed, or `docker compose` fails on the empty mount.
2. Infra: merge the `feature/zemolu-site` branch of AlexWaha/infra (its deploy recreates nginx).
3. GitHub, AlexWaha/zemolu > Settings > Environments: create `PRODUCTION` with the secrets
   `SSH_HOST`, `SSH_USER`, `SSH_PRIVATE_KEY`, `SSH_PORT` (same values as the course repo) and
   `ZEMOLU_PATH` (the same folder as `ZEMOLU_STATIC_PATH`).
4. Run Actions > Deploy site.

## Verify

```
curl -sI https://zemolu.alexwaha.com/ | head -1          # 200
curl -sI https://zemolu.alexwaha.com/privacy/ | head -1  # 200
curl -s https://zemolu.alexwaha.com/robots.txt
curl -s https://zemolu.alexwaha.com/ | grep -c 'application/ld+json'   # 1
```

## Later

- Chrome Web Store listing live: set `links.store` in `src/links.ts`.
- `links.github` points to the profile: change it to https://github.com/AlexWaha/zemolu once the repo is public.
