# Panel privado de Tenka

## Alcance actual

- URL: `/admin`, sin enlaces desde la landing y excluida del sitemap.
- Solo consulta: Resumen, Usuarios, Ligas, Uso, Suscripciones, Sistema y Catálogos.
- Los registros y conteos provienen de la base de datos; el corte muestra fecha y hora UTC.
- Usuarios, ligas y suscripciones usan búsqueda, filtros y paginación del servidor (20 registros por página). Las fichas de usuario/liga consultan los valores de la fila seleccionada.
- Los catálogos incluyen categorías, modalidades, estados y formatos; su búsqueda y paginación son locales sobre el catálogo completo.
- Resumen y gráficas traen 90 días de agregados; el selector muestra los últimos 7, 30 o 90 días, incluyendo el día actual parcial, en UTC.
- El login es real: utiliza Google y la sesión existente de Better Auth en el backend.

### Significado de los datos

- Los totales globales se calculan independientemente de los directorios y sus filtros. Cada carga usa un snapshot `RepeatableRead`; los directorios se consultan por separado. «Actualizar» obtiene un corte nuevo.
- Una liga puede tener divisiones con estados distintos. El filtro de estado se basa en `codigo`, incluye ligas con alguna división en ese estado y muestra las etiquetas actuales de todas sus divisiones.
- Equipos/jugadores de una liga se cuentan por ID único en las inscripciones de sus divisiones. Un partido del cuadro vinculado también a una jornada cuenta una sola vez. Los totales de Resumen son entidades únicas de toda la plataforma, incluyendo las que no están inscritas.
- Las gráficas representan registros **existentes** agrupados por creación; no reconstruyen cuentas ni partidos eliminados. «Partidos creados» no equivale a partidos jugados.
- La ciudad y la última actividad ficticias del usuario se sustituyeron por cantidades reales de ligas y equipos propios.
- Las suscripciones representan cuentas `LIGA`, cobertura canónica `PLAN_1` vigente y sin bloqueo, cuenta no desvinculada, flag de acceso activo y ambiente correcto (`PREVIEW` en local/preview, `PRODUCTION` en producción). La cobertura de liga respeta la selección persistida; sin selección solo se infiere una liga cuando es la única. La fecha es la vigencia verificada, no un cobro garantizado.
- No se estiman ingresos con precios nominales. DAU/WAU/MAU y retención figuran sin medición porque no existe instrumentación de actividad. Las sesiones de autenticación no se usan como sustituto.
- Sistema muestra pendientes/en proceso y fallidos `DEAD` de notificaciones, limpieza de imágenes y sincronización de etiquetas. API/base exitosas solo describen la carga del corte; no se realizan sondeos externos ni se inventan latencias.

### Endpoints de consulta

```text
GET /api/admin/dashboard
GET /api/admin/dashboard/users?page=1&search=&category=Todas
GET /api/admin/dashboard/leagues?page=1&search=&category=Todas
GET /api/admin/dashboard/subscriptions?page=1&search=&category=Todas
```

Los tres directorios devuelven `{ items, total, page, pageSize }` dentro del envelope estándar `data`. Usuarios filtra `LIGA|CAPITAN|ADMINISTRADOR`; ligas `BORRADOR|ABIERTA|EN_CURSO|FINALIZADA|CANCELADA`; suscripciones `Gratis|Plan 1`. Todos aceptan `Todas`, búsqueda de hasta 100 caracteres y página entera de 1 a 100000. Orden: creación descendente e ID ascendente como desempate.

### Distribución Android / iOS

El snapshot incluye `platforms: { androidOnly, iosOnly, both, unknown }`. Son categorías excluyentes de usuarios existentes; suman `totals.users`. Sus porcentajes usan ese total como denominador, incluido «Sin detectar», y muestran 0% si no hay cuentas. La distribución es histórica y no cambia con el selector de días de las gráficas. «iOS» incluye iPhone y iPad.

La app registra la plataforma mediante `PUT /api/users/me/platform` con `{ "platform": "ANDROID" | "IOS" }`, sesión obligatoria y respuesta 204. El endpoint rechaza claves adicionales: el usuario se obtiene únicamente de la sesión y las fechas se generan en PostgreSQL. No se guardan modelos, IDs de dispositivo ni datos de ubicación. Web no envía esta medición.

`PlatformBootstrap` observa sesión y entrada a foreground. Persiste la última confirmación local por usuario/plataforma y limita envíos exitosos a uno por 24 horas. Deduplica llamadas concurrentes, cancela al cambiar de sesión/desmontarse y, ante fallo, reintenta en una apertura/foreground posterior con un mínimo de un minuto entre intentos de esa instancia. No hay temporizador de fondo, bloqueo de navegación ni toast de error. Si el almacenamiento local falla, conserva el límite en memoria.

La tabla `user_platform_observations` tiene clave `(userId, platform)`, `firstSeenAt` y `lastSeenAt`. El upsert atómico preserva la primera detección y solo actualiza la última después de 24 horas según el reloj del servidor. Se elimina por cascade al borrar la cuenta. Reinstalar la app no duplica usuarios; detectar Android e iOS clasifica la cuenta como «Ambas plataformas».

Los usuarios previos aparecen como «Sin detectar» hasta abrir una versión compatible con sesión iniciada. No se infiere la plataforma del proveedor Google/Apple ni de las sesiones. Una landing nueva contra un backend anterior muestra la medición como no disponible en vez de inventar ceros.

#### Publicación de esta medición

1. Aplicar `20261127010000_user_platform_observations` en el ambiente destino mediante los wrappers de `../DATABASE-SAFETY.md`, antes de desplegar el backend nuevo. El snapshot nuevo requiere esta tabla incluso si todavía no hay reportes.
2. Publicar backend y landing.
3. Distribuir la actualización de la app que incluye `PlatformBootstrap`. No añade módulos nativos ni permisos.
4. Abrir con una cuenta en Android, consultar «Solo Android»; abrir con esa misma cuenta en iOS y comprobar «Ambas plataformas». Repetir aperturas no debe incrementar las cuentas.

La migración se verifica automáticamente en `tenka_integration`; eso no la aplica en development runtime, preview ni producción.

## Autorización

`GET /api/admin/dashboard` valida la sesión sin cookie cache, relee la identidad de la base y exige:

1. Correo `ronnhy7@gmail.com` (comparación sin distinguir mayúsculas).
2. `emailVerified=true`.
3. Una cuenta Google vinculada a ese usuario.

Esta autorización es específica del panel y no concede el rol global `ADMINISTRADOR` ni acceso a las herramientas administrativas de billing. No es necesario modificar el rol del usuario ni ejecutar una migración.

Todos los endpoints releen la identidad y aplican la misma autorización antes de consultar los datos de la plataforma. Devuelven proyecciones explícitas, sin tokens, cookies, sesiones, teléfonos, payloads del proveedor ni cuentas OAuth vinculadas. Responden `Cache-Control: private, no-store`, incluso en errores. La interfaz no persiste los resultados en almacenamiento del navegador y vuelve a verificar al regresar a la pestaña.

El HTML estático y el código de la interfaz pueden descargarse públicamente; contienen la pantalla de acceso, pero no los datos del dashboard. La privacidad depende de la autorización del backend, no de ocultar la URL o de `robots.txt`.

## Configuración para producción

Desplegar **backend y landing** con estos cambios.

### Landing (Vercel)

```env
PUBLIC_API_URL=https://api.tenka.studio
```

Es una variable de build de Astro. Reconstruir al cambiarla. No lleva secretos.

### Backend (Railway)

- `BETTER_AUTH_URL` debe ser la URL pública real del backend, por ejemplo `https://api.tenka.studio`.
- Agregar `https://tenka.studio` a `CORS_ALLOWED_ORIGINS`, conservando los demás orígenes existentes. Better Auth toma también su lista de orígenes confiables de esa variable.
- Conservar las credenciales Google existentes `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`.
- Landing y backend deben usar HTTPS y compartir el sitio `tenka.studio`; las cookies actuales son host-only del backend, `HttpOnly`, `SameSite=Lax`. El frontend envía las solicitudes con `credentials: include`.
- Las URLs de preview `*.vercel.app` están en otro sitio: usar dominios de staging bajo el mismo sitio que su API para probar OAuth con esta configuración de cookies.

### Google Cloud

El cliente OAuth usado por `GOOGLE_CLIENT_ID` debe ser de tipo **Web application**, con el secreto correspondiente, y tener este URI autorizado (si el backend usa ese dominio):

```text
https://api.tenka.studio/api/auth/callback/google
```

El callback de Google es el backend, no `/admin`. Después de autenticar, Better Auth regresa al origen de la landing en `/admin`. Si Google mantiene la aplicación en modo de pruebas, incluir la cuenta propietaria en sus usuarios de prueba.

## Desarrollo local

Ejecutar en `landing`:

```text
npm run dev -- --port 4321
```

Abrir `http://localhost:4321/admin`. Ahora también en desarrollo se consulta el backend y se exige sesión. `PUBLIC_API_URL` debe apuntar al backend que se desea consultar. Para probar OAuth, el origen de la landing debe estar autorizado en `CORS_ALLOWED_ORIGINS` y usar una combinación de dominios compatible con las cookies descritas arriba.

Se conserva el diseño anterior únicamente mediante `http://localhost:4321/admin?preview=1` durante `astro dev`. Esta opción carga fixtures locales sin autenticar ni consultar datos reales. No es fallback ante errores del backend. El import de fixtures queda eliminado en producción; `npm run build` y `npm run preview` usan siempre la API protegida, incluso con `?preview=1`.

## Verificación

```text
landing: npm run lint
landing: npm run build
backend: pnpm build
backend: pnpm exec vitest run src/modules/admin-dashboard/routes.test.ts
backend: pnpm exec vitest run src/modules/admin-dashboard/repository.test.ts
backend: pnpm exec vitest run src/modules/user/platform.test.ts
backend: pnpm test:integration src/modules/admin-dashboard/repository.integration.test.ts
frontend: npm test -- src/infrastructure/platform/platformReporter.test.ts
frontend: npm run typecheck
frontend: npm run lint
```

Las pruebas verifican la autorización del resumen y directorios, validación de búsqueda/filtros/páginas, ausencia de mutaciones y fallos sin fallback a ejemplos. Las pruebas de cobertura verifican expiración, bloqueos, rol, ambiente, flag y desvinculación. Las pruebas PostgreSQL usan exclusivamente el runner aislado `tenka_integration`: comprueban paginación con fechas empatadas, proyecciones sin datos sensibles, conteos únicos entre divisiones y partidos de cuadro/jornada, catálogos renombrados y agregados de 90 días.

La prueba final de OAuth requiere el navegador del propietario: iniciar sesión con Google, comprobar el regreso a `/admin`, recorrer las secciones, buscar/paginar, abrir una ficha, actualizar el corte y cerrar sesión. Con otra cuenta Google, los endpoints deben devolver 403 y la interfaz debe ofrecer cambiar de cuenta.
