# Scripts

Se ejecutan desde la raíz del repo.

| Script | Qué hace | Uso |
|---|---|---|
| `check-user-profile.ts` | Muestra un perfil de la base de datos | `npx tsx scripts/check-user-profile.ts <email o username>` |
| `check-images.js` | Lista las imágenes de `public/images` y su peso | `npm run check:images` |
| `optimize-images.js` | Genera versiones WebP en `public/images/optimized/` | `npm run optimize:images` |
| `generate-icons.mjs` | Genera los íconos de la PWA desde el SVG base | `node scripts/generate-icons.mjs` |
| `check-vercel-fresh.mjs` | Revisa si Vercel ya sirve la última versión del footer | `node scripts/check-vercel-fresh.mjs` |

`sql/` guarda los cambios de esquema, con fecha en el nombre. Se aplican a mano en Supabase: ver
[Migraciones de schema](../docs/architecture.md#modelo-de-datos).

## Heredados

Quedaron de una versión anterior del proyecto (NextAuth, Docker, chat) y no sirven con la arquitectura actual:
`check-db.sh`, `check-env.sh`, `db-local-start.sh` y `verify-chat-module.js`.
