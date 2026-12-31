# Pruebas de perfiles, blog y foro

Las rutas de red social (posts, perfiles, foro) todavía no tienen pruebas de API. Lo que existe hoy:

| Qué cubre | Archivo |
|---|---|
| Página de perfil público | `src/app/(public)/[username]/page.test.tsx` |
| Validación de posts | `src/features/posts/lib/validations.test.ts` |
| Orden del directorio de profesionales | `src/features/profiles/lib/directory.test.ts` |
| Validación del perfil | `src/shared/lib/schemas/profile.test.ts` |
| Callback de inicio de sesión | `src/app/auth/callback/route.test.ts` |
| Cierre de sesión | `__tests__/useSignOut.test.tsx` |

## Ejecutarlas

```bash
npm test                    # todas
npm test -- src/features    # solo una carpeta
```

## Pendiente

- Crear, editar y borrar posts, hilos y comentarios: sin sesión (401), sin permiso (403) y caso correcto.
- `GET` y `PUT` de `/api/users/profile`.

Las pruebas de una ruta van junto a ella, como `route.test.ts`. Ver `.claude/rules/testing.md`.
