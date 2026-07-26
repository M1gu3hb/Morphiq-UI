# Reporte 0066 — Auditoría integral de previews, catálogo y producción

- **Autor:** Codex
- **Fecha:** 2026-07-25
- **Rama auditada:** `fix/preview-orchestration-catalog`
- **Base inicial:** `cf3fada5774e01b93e02cdd87560f95ebd6bcf54`
- **Alcance:** 225 entries, 225 fichas públicas y 540 combinaciones visuales

## Estado recuperado y diferencia contra main

La rama local apuntaba al mismo commit que `origin/main` y todo el trabajo de
orquestación estaba sin commit. GitHub no tenía rama ni PR. Se recuperaron los
archivos existentes sin descartar ni sobrescribir cambios y se mantuvieron fuera
del staging todos los prompts, mapas, ZIP y directorios de referencia ajenos.
El primer commit auditado y recuperado es
`70dc78bd47b0c90d9d4a9a06a26ddeac7d365e8e`.
La suite sistemática y el verificador quedaron en
`d64925f24b055bc6dc2317bc3f3f8511583321ec`.

La diferencia funcional introduce `PreviewHost`, política de ejecución,
catálogo familia → material con estado en URL, Replay en fichas, fallback sin
`IntersectionObserver`, verificadores y auditoría E2E. No toca ningún archivo
`src/registry/ui/*.tsx`, entry ni preview distribuible.

## Método sistemático

1. `verify-preview-policies.mjs` carga los 225 entries y fuente real de sus
   `ui`/`preview`.
2. Valida slug/archivo, categoría, materiales, política, overrides desconocidos,
   loops incondicionales, excepciones condicionales y cleanup estático.
3. Playwright divide las 225 fichas en 23 lotes de diez o menos.
4. Por slug comprueba HTTP 200, heading, código real, host/instancia, política,
   `playing`, Replay, materiales declarados, assets de imagen/media, tamaño,
   overflow, reduced motion, reentrada y ausencia de `console.error`/`pageerror`.
5. Para los 78 previews autónomos comprueba además: `playing=true` visible,
   `playing=false` y desmontaje fuera del viewport, ciclo mayor al reentrar y key
   nueva al usar Replay.
6. La matriz del catálogo recorre 11 familias × 4 materiales y compara slugs y
   enlaces exactos contra las 225 entries, incluidos estados vacíos.
7. Una prueba móvil cubre tabs y una ficha representativa de cada categoría.
8. Una instrumentación dinámica prueba cleanup de interval, timeout,
   `IntersectionObserver`, `ResizeObserver` y listeners.

## Resultado individual por slug y política

Cada slug de las listas siguientes pasó el mismo contrato de página, preview,
materiales, reduced motion, tamaño, overflow y errores de navegador.

### interaction — 108

accordion, action-search-bar, animated-underline, audio-player, avatar-circles,
avatar, back-to-top, blob-cursor, bottom-navigation, breadcrumb, button-group,
button, card, carousel, checkbox, click-spark, command-menu, confetti,
confirm-dialog, context-menu, copy-button, coupon-card, cursor-follower, dock,
drawer-nav, dropdown-menu, event-card, expandable-card, fab, file-card,
file-upload, flip-card, floating-label-input, floating-nav, glare-hover,
glow-effect, gooey-nav, hamburger-menu-overlay, hero-video-dialog, icon-button,
image-card, image-comparison, image-trail, image-zoom, input-otp, input,
interactive-grid, layered-stack, letter-swap, lightbox-gallery, like-button,
loading-button, logo-wall, magic-card, magnet-lines, magnetic-button, mega-menu,
menubar, morph-weight-text, multi-select, navbar, notification-card,
number-stepper, pagination, parallax-image, parallax-scroll, password-strength,
pill-nav, pixel-reveal, post-card, pricing-card, product-card, profile-card,
radio, rating, reaction-picker, ripple-effect, rolling-text, scratch-to-reveal,
scroll-stack, scrollspy-nav, segmented-nav, select, share-button,
sidebar-nav-tree, sidebar, slider, speed-dial, split-button, spotlight-card,
spotlight, staggered-menu, steps, subscribe-button, swipe-cards, tabs,
tags-input, text-3d, textarea, theme-toggle, thumbnail-carousel, tilt-card,
toggle-button, toggle, tooltip, tubelight-navbar, video-player y vote-buttons.

Todos permanecen con `data-preview-playing=false`; no se añadió autoplay
artificial. El flujo de `ripple-effect` confirma respuesta observable a click y
el catálogo conserva handlers solo mientras la preview está montada.

### once-replay — 27

alert, animated-list, badge, blog-card, blur-in-text, bounce-text, box-reveal,
count-up, empty-state, feature-card, inline-feedback, progress-card,
progress-steps, result-state, scroll-reveal, segmented-progress, signal-bars,
split-reveal-text, stat, stats-section, status-summary, testimonial-card,
text-highlight, text-reveal, text-scramble, toast y trend-indicator.

Los 27 comienzan únicamente al entrar, muestran Replay, se desmontan al salir,
incrementan ciclo al volver y remueven su key al repetir. Reduced motion mantiene
su contenido visible y detiene el estado autónomo.

### passive-loop — 51

animated-beam, animated-gradient, aurora-background, aurora-text,
blob-background, border-beam, circular-text, countdown-timer, diagonal-stripes,
fireworks, flickering-grid, floating-bubbles, glitch-text, gradient-button,
gradient-mesh, gradient-text, grid-beams, infinite-slider, light-rays,
loading-bar, loading-dots, loading-overlay, marquee, meteors,
neon-gradient-card, neon-text, orbiting-circles, particles, plus-pattern,
progress, pulse-ring, rainbow-button, retro-grid, ripple-background,
save-indicator, shimmer-button, shine-border, shiny-text, skeleton,
sparkles-text, spinner, starfield, status-dot, story-progress, topography,
typewriter-text, warp-grid, wave-text, wavy-background, weather-card y
word-rotate.

Los 51 quedan desmontados y con `playing=false` fuera del viewport, pasan a
`playing=true` al entrar, reinician ciclo al reentrar, ofrecen Replay y quedan
estáticos bajo reduced motion. `wave-text` además se instrumentó con
`getAnimations()` para confirmar un loop CSS infinito real solo en viewport.

### static — 39

announcement-banner, area-chart, bar-chart, bento-grid, blog-grid, calendar,
comparison-table, contact-section, cta-section, data-table, donut-chart,
dot-pattern, faq-section, feature-grid, feature-tabs, footer-section,
funnel-chart, gallery-grid, gauge, grid-pattern, heatmap, hero-section,
hexagon-pattern, how-it-works, kanban-board, line-chart, masonry-gallery,
newsletter-signup, noise-overlay, pricing-table, progress-bar, radial-progress,
sparkline, split-feature, stat-card, team-section, testimonial-section,
timeline y tree-view.

Los 39 renderizan con `playing=false`, no reciben Replay ni animación artificial
y conservan sus controles normales.

## Auditoría de recursos y cleanup

El barrido encontró **47 archivos** con recursos de ciclo de vida:

- 14 con `requestAnimationFrame`;
- 5 con `setInterval`;
- 9 con `setTimeout`;
- 20 con `addEventListener`;
- 8 con `ResizeObserver`;
- 4 con `IntersectionObserver`;
- 7 con `MutationObserver`.

Cada creación exige su contraparte estática. Cuatro rAF son one-shot y no loops:
`back-to-top-preview.tsx`, `hero-video-dialog.tsx`,
`lightbox-gallery.tsx` y `tabs.tsx`. Sus callbacks solo enfocan o calculan
geometría y no actualizan estado repetidamente.

Instrumentación dinámica al salir del viewport:

| Caso | Recurso observado | Resultado |
| --- | --- | --- |
| countdown-timer | `setInterval` / `clearInterval` | contador activo disminuye |
| scroll-reveal | `IntersectionObserver.disconnect()` | cleanup invocado |
| animated-beam | `ResizeObserver.disconnect()` | contador activo disminuye |
| parallax-scroll | listeners `scroll` y `resize` | ambos disminuyen |
| typewriter-text | `setTimeout` / `clearTimeout` | contador activo disminuye |

No existe Canvas, WebGL ni pointer lock en el registry. SVG, portales, audio,
video y medios remotos se revisaron en sus páginas reales; las imágenes
auditadas terminaron con `naturalWidth > 0` y los elementos de media sin error.

## Catálogo, accesibilidad y navegación

- Las 11 categorías aparecen en el orden editorial requerido.
- Los cuatro materiales aparecen como segundo eje.
- Las 44 combinaciones coinciden exactamente con el registry.
- La unión de resultados es exactamente 225; no hay slugs perdidos ni duplicados.
- Cada tarjeta contiene un único enlace al detalle correcto.
- Los tabs tienen roving `tabIndex`, flechas, Home/End, roles y ARIA.
- Cambiar familia repara un material incompatible; elegir una combinación vacía
  conserva el estado vacío.
- URL, atrás/adelante y cambios rápidos mantienen selección coherente.
- A 390 × 844 no aparece overflow horizontal del documento.
- Una ficha de cada categoría permanece visible y acotada en móvil.

## Revisión visual

Playwright generó **540 capturas temporales**, organizadas como
`output/playwright/audit/<category>/<material>/<slug>.png`:

- 225 Adaptive;
- 105 Clay;
- 105 Glass;
- 105 Skeuo.

Se generaron once láminas de contacto por categoría y se inspeccionaron. No se
encontraron previews en blanco, recortes graves, texto oculto por reduced motion,
overflow documental, modales fuera del stage, fondos incompatibles, portales
huérfanos ni assets rotos. La evidencia está ignorada por Git y no forma parte
del PR.

## Bugs encontrados y corregidos

1. Semántica incorrecta de `playing` para interaction/static.
2. Pantalla vacía cuando `IntersectionObserver` no está disponible.
3. Filtros sin URL ni historial.
4. Material inválido al cambiar de familia.
5. Estado vacío inaccesible por reparación excesiva del material seleccionado.
6. Falta de hooks estables para auditoría de tabs/materiales.
7. Clasificación incompleta: 38 políticas adicionales se corrigieron tras leer
   implementación, animaciones y recursos reales.
8. La prueba visual inicialmente confundía un `<article>` interno de una preview
   con una tarjeta del catálogo; el selector quedó limitado al hijo directo.
9. Al cambiar material, la prueba desplazaba los controles y desmontaba
   correctamente la preview; ahora vuelve a llevar el host al viewport antes de
   validar el nuevo montaje.
10. En Linux CI, `scrollIntoViewIfNeeded()` esperaba estabilidad geométrica de
    una preview animada hasta agotar 180 s. Se sustituyó por
    `Element.scrollIntoView()` determinista: desplaza el host sin exigir que su
    contenido animado se vuelva estático.
11. En el crawl público, una preview alta podía expandirse después del primer
    scroll, salir otra vez del umbral y desmontarse antes de la aserción. El
    helper final vuelve a centrar el host dentro de `expect.poll` hasta observar
    simultáneamente `mounted=true` y una instancia real. `result-state` y los
    lotes 16–23 pasaron después del ajuste.
12. La repetición del crawl demostró que `result-state` no era solo una carrera
    del test: sus cuatro paneles hacen crecer el host hasta que 20 % de su área
    puede superar la altura visible. `PreviewHost` conserva el 20 % para
    previews normales y lo limita a 160 px para previews altas, con thresholds
    0.00–0.20 que detectan también la salida. Una prueba con entries
    deterministas reproduce ratio 0.15 + 300 px visibles: fallaba antes y pasa
    después del fix.
13. Bajo la carga del crawl completo, el test de `text-reveal` podía hacer un
    único `scrollIntoView` antes de que el observer estabilizara el montaje. La
    prueba ahora repite la acción dentro de `expect.poll`, igual que el helper
    del crawl: espera una condición observable, no un tiempo fijo.
14. `gallery-grid` usa imágenes remotas de Picsum y una respuesta tardía podía
    superar el timeout general de 7.5 s aunque el mismo lote pasara de inmediato
    al repetirlo. La auditoría de assets conserva la exigencia
    `complete && naturalWidth > 0`, pero dispone de 20 s únicamente para medios
    remotos; no ignora ni sustituye una imagen rota.
15. En otra corrida completa, el click único de Replay de `loading-overlay`
    quedó sin cambio observable bajo carga, aunque el lote 12 completo pasó al
    repetirlo aislado. El crawl ahora incluye el click dentro de
    `expect.poll`: si el evento o el remount todavía no se ha procesado, vuelve
    a accionar; si Replay está roto, la key nunca cambia y la prueba sigue
    fallando. No se sustituyó la comprobación por una espera temporal.
16. La instrumentación de cleanup de `typewriter-text` tomaba su snapshot
    inmediatamente después del montaje y, bajo carga, podía adelantarse al
    efecto que programa el timeout. Ahora espera primero que el contador
    instrumentado sea mayor que cero y después demuestra que disminuye al
    desmontar; la aserción sigue verificando cleanup real.

## Excepciones justificadas

- `audio-player` conserva política `interaction`: su animación está condicionada
  por `animationPlayState: playing`.
- `glow-effect` conserva `interaction`: el loop solo existe en la variante
  opcional `pulse`; la demo auditada sigue al puntero.
- Los cuatro rAF one-shot enumerados no requieren cancelación porque no
  programan un segundo frame ni mantienen una referencia viva.

## Pruebas y gate

Después de `npm ci`, los comandos obligatorios se ejecutaron explícitamente:

| Comando | Resultado |
| --- | --- |
| `npm ci` | 457 paquetes instalados; lockfile sin cambios |
| `npm run lint` | verde, 0 errores y 0 warnings |
| `npm run typecheck` | verde; route types + `tsc --noEmit` |
| `npm run test:studio` | verde; status ok |
| `npm run test:registry` | 225, selfContained true, guards ok |
| `npm run test:preview-policy` | 225, 47 cleanup files, 106 overrides |
| `npm run build` | 232/232 páginas estáticas |
| `npm run check` | verde con todos los gates anteriores |
| `npm run test:e2e` | **47/47** Chromium, 0 retries y 0 errores |

El verificador de política produjo:

```json
{"cleanupFiles":47,"components":225,"materials":{"clay":105,"glass":105,"skeuo":105,"adaptive":225},"overrides":106,"policies":{"interaction":108,"once-replay":27,"passive-loop":51,"static":39},"selfContained":true,"status":"ok"}
```

`npm audit --omit=dev --audit-level=critical` terminó con código 0: no hay
vulnerabilidades critical. npm reporta tres advisories high heredados de
Next 16.2.10/PostCSS/Sharp; corregirlos requiere elevar Next a 16.2.12 fuera de
la versión exacta declarada y se deja como actualización de dependencias
separada, no como cambio silencioso de esta estabilización.

## Archivos modificados

- `.gitignore`
- `eslint.config.mjs`
- `package.json`
- `playwright.config.ts`
- `scripts/verify-preview-policies.mjs`
- `src/app/components/page.tsx`
- `src/components/component-catalog.tsx`
- `src/components/registry/component-detail.tsx`
- `src/components/registry/preview-host.tsx`
- `src/registry/preview-policy.ts`
- `tests/preview-orchestration.spec.ts`
- `tests/preview-resource-cleanup.spec.ts`
- `tests/registry-audit.spec.ts`
- `docs/reports/0065-preview-orchestration-catalog.md`
- `docs/reports/0066-preview-orchestration-audit.md`

## Evidencia de integración y producción

- **PR de implementación:** [#64](https://github.com/M1gu3hb/Morphiq-UI/pull/64)
- **Checks remotos finales del PR #64:** `validate` verde en 1m38s y `e2e`
  verde en 12m25s.
- **Merge commit de aplicación:** `565406eac9cb6770b0d54b885a94fdf884cf7b63`.
- **Deployment de aplicación:** `dpl_3vET1jXG1coLRkQgBpidPTMWhu14`.
- **Target / estado:** `production` / `READY`.
- **URL del deployment:** `https://morphiq-48yad2ztl-mh-astral-systems.vercel.app`.
- **Alias validado:** `https://morphiq-ui.vercel.app`.
- **Procedencia:** clon limpio de `origin/main`, verificado antes de desplegar
  con SHA exacto `565406eac9cb6770b0d54b885a94fdf884cf7b63`; Vercel descargó 807 archivos
  versionados y generó 232/232 páginas.
- **Crawl público:** los lotes 1–15 pasaron en la primera ejecución; el lote 16
  reprodujo la carrera de scroll del test, pasó 10/10 tras el fix, y los lotes
  17–23 pasaron 65/65. La unión auditada es **225/225 fichas**, sin
  `console.error`, `pageerror`, error de media, hidratación ni rutas rotas.
- **Smoke público:** home, catálogo, library, studio, detalle Button/Card/Toggle,
  matriz 11×4, navegación móvil/teclado, viewport, Replay, reduced motion y los
  cinco cleanups dinámicos pasaron contra el alias público.

### Cierre posterior al bug de previews altas

La primera repetición pública completa reveló que `result-state` podía oscilar
entre montaje y desmontaje por medir únicamente el ratio del host expandido. El
arreglo y su evidencia final se integraron aparte para no reescribir el PR
original:

- **PR del fix de producción:** [#66](https://github.com/M1gu3hb/Morphiq-UI/pull/66).
- **Commit auditado del fix:**
  `fffcc8efc92d067063babdd8468a369bf4fd6b34`.
- **Checks de GitHub:** `validate` y `e2e` completados con `SUCCESS`; mergeability
  `CLEAN`.
- **Merge final de aplicación en `main`:**
  `0868b11b52d0df8710a72b0063f378b7cde21834`.
- **Deployment final de aplicación:**
  `dpl_GKqzDtghgThdKhe261xidFYnEKW1`.
- **URL versionada:**
  `https://morphiq-ltfqlqpql-mh-astral-systems.vercel.app`.
- **Target / estado:** `production` / `READY`; alias
  `https://morphiq-ui.vercel.app`.
- **Procedencia final:** clon temporal limpio de `origin/main`, verificado en
  `0868b11b52d0df8710a72b0063f378b7cde21834` antes de subir 807 archivos;
  Vercel generó 232/232 páginas.
- **Validación pública final:** `PLAYWRIGHT_BASE_URL=https://morphiq-ui.vercel.app
  npm run test:e2e` pasó **47/47** en 10.9 min. Los 23 lotes cubrieron
  **225/225** fichas sin `console.error`, `pageerror`, error de hidratación,
  error boundary, asset roto ni fallo de media; `result-state` pasó dentro del
  lote 16.
- **HTTP final:** `/` respondió 200 y una ruta inexistente respondió 404.
