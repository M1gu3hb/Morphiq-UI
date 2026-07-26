# Reporte 0067 — Auditoría conductual de Text e interacciones

- **Autor:** Codex
- **Fecha:** 2026-07-26
- **Rama:** `fix/text-interaction-behavior-audit` · **Commits de implementación:** `77abcc2`, `c9764b4`
- **Tipo:** fix
- **Prompt recibido:** demostrar el comportamiento observable de los 22 componentes Text, corregir sus rutas de interacción y extender un contrato ejecutable a los 108 previews clasificados como `interaction`.

## Objetivo

Cerrar la brecha entre “la preview carga” y “el comportamiento realmente ocurre”. La auditoría debía observar cambios reales, ofrecer instrucciones exactas, conservar las recetas visuales existentes y verificar mouse, teclado, touch, Replay, viewport, reduced motion y cleanup según el tipo de efecto.

## Auditoría individual de Text

| Slug | Comportamiento y trigger | Evidencia observable | Mouse / teclado / touch | Reduced motion y Replay | Resultado |
| --- | --- | --- | --- | --- | --- |
| `animated-underline` | Interaction: hover, foco o toque dibuja el subrayado; `entrance` es once/replay | `scale` pasa de 0 a escala completa | Sí / foco real / estado `active` | Sin transición en reduce; Replay reaparece en `entrance` | Corregido y verde |
| `aurora-text` | Loop visible de relleno aurora | `background-position` y `animation.currentTime` avanzan | Automático visible; no exige input | Estático en reduce; Replay reinicia la fase | Verde |
| `blur-in-text` | Entrada única desde blur al entrar en viewport | `filter` y `opacity` llegan al estado final | Automático visible | Final legible en reduce; Replay vuelve al estado inicial y ejecuta otra vez | Verde |
| `bounce-text` | Letras entran con rebote escalonado | transformaciones/animaciones por glifo | Automático visible | Final inmediato en reduce; Replay reinicia el stagger | Verde |
| `circular-text` | Loop de rotación circular | `transform`/tiempo de animación cambia | Automático visible | Rotación congelada en reduce; Replay vuelve al origen | Verde |
| `count-up` | Conteo único hasta el valor final | texto numérico visible cambia y termina en el objetivo | Automático visible | Valor final directo en reduce; Replay reinicia el conteo | Verde |
| `glitch-text` | Loop de cortes RGB decorativos | `clip-path`, `transform` y tiempo de animación cambian con texto base intacto | Automático visible | Texto estable en reduce; Replay reinicia la señal | Verde |
| `gradient-text` | Gradiente recortado fluye sobre el texto | `background-position` cambia | Automático visible | Gradiente estático en reduce; Replay reinicia la posición | Verde |
| `letter-swap` | Hover, foco o toque desplaza los glifos duplicados | `translate` cambia realmente | Sí / foco real / estado `active` | Sin transición en reduce; no autoplay | Corregido y verde |
| `morph-weight-text` | Hover, foco o toque incrementa el eje de peso | cambia `font-variation-settings`; Manrope Variable está cargada | Sí / foco real / estado `active` | Estado estable en reduce; no autoplay | Corregido y verde |
| `neon-text` | Loop contenido de parpadeo de glow | animación/text-shadow cambia sin ocultar el texto | Automático visible | Glow estable en reduce; Replay reinicia fase | Verde |
| `rolling-text` | Hover, foco o toque hace rodar los glifos | `transform` 3D cambia y vuelve al reposo | Sí / foco real / estado `active` | Sin transición en reduce; no autoplay | Corregido y verde |
| `shiny-text` | Barrido de brillo en loop | `background-position`/tiempo de animación avanza | Automático visible | Brillo congelado en reduce; Replay reinicia barrido | Verde |
| `sparkles-text` | Destellos decorativos pulsan alrededor del texto | animaciones de opacidad/escala de las chispas | Automático visible | Chispas estabilizadas en reduce; Replay reinicia ciclo | Verde |
| `split-reveal-text` | Caracteres recortados suben una vez | transform/opacity de los fragmentos llega al final | Automático visible | Texto final inmediato en reduce; Replay reinicia reveal | Verde |
| `text-3d` | Hover, foco o toque desplaza la perspectiva 3D | `transform` cambia | Sí / `focusable` opcional y usado por preview / estado `active` | Sin perspectiva animada en reduce; no autoplay | Corregido y verde |
| `text-highlight` | Marcador barre detrás de las frases una vez | escala/clip del marcador cambia | Automático visible | Marcador final en reduce; Replay lo redibuja | Verde |
| `text-reveal` | Palabras/letras aparecen, se enfocan y suben | `opacity`, `filter` y geometría/transform cambian | Automático visible | Contenido final visible en reduce; Replay reinicia | Verde |
| `text-scramble` | Glifos cifrados resuelven al texto final | contenido visible cambia hasta coincidir con la frase accesible | Automático visible | Frase final directa en reduce; Replay decodifica otra vez | Verde |
| `typewriter-text` | Escribe, pausa y borra frases en loop | contenido visible cambia carácter a carácter | Automático visible | Frase estable en reduce; Replay empieza desde el primer carácter | Verde; cleanup cubierto |
| `wave-text` | Onda escalonada recorre las letras | transformaciones y tiempos por letra avanzan | Automático visible | Letras estables en reduce; Replay reinicia la cresta | Verde |
| `word-rotate` | Alterna la palabra final de una lista | texto visible y transformaciones cambian | Automático visible | Primera palabra estable en reduce; Replay vuelve al inicio | Verde; cleanup añadido |

Los 10 loops también se verifican entrando en viewport, saliendo hasta desmontar `PreviewHost`, regresando y observando una nueva ejecución. Los siete once/replay se comprueban mediante la señal visual propia, no solo por el cambio de `data-preview-key`.

## Qué se hizo

- Se creó `src/registry/preview-contracts.ts` como metadata interna de documentación y automatización:
  - guía bilingüe exacta para cada Text;
  - contratos detallados para los cinco Text interactivos;
  - contrato declarativo para cada uno de los 108 slugs `interaction`;
  - acción por mouse/teclado/touch o excepción explícita y justificada;
  - selector real y señal observable.
- `component-catalog.tsx` y `component-detail.tsx` muestran una pista discreta dependiente del comportamiento. Se retiró la instrucción genérica incorrecta.
- `preview-policy.ts` admite resolución por variante: `animated-underline/entrance` se comporta como `once-replay`, mientras su variante base sigue siendo `interaction`.
- Los previews interactivos de Text exponen foco real sin depender del estado artificial de la ficha.
- Los UI exportables añadieron la ruta táctil `active`; `text-3d` añadió `focusable?: boolean` para no convertir texto decorativo en tab stop por defecto.
- `tests/text-behavior-audit.spec.ts` cubre individualmente los 22 Text.
- `tests/interaction-contracts.spec.ts` valida estructuralmente y ejecuta en navegador los 108 contratos en lotes acotados.
- `tests/preview-resource-cleanup.spec.ts` añadió cobertura del intervalo de `word-rotate`.

## Cómo se hizo

Las pruebas observan Web Animations API, computed styles, transformaciones, variaciones tipográficas, texto, atributos, valores y geometría. Usan `expect.poll` sobre señales reales, sin sleeps largos ni atributos de prueba que simulen movimiento. La suite se ejecuta con un solo worker y desmonta cada host antes de pasar al siguiente contrato.

Para componentes naturalmente presentacionales se registraron excepciones honestas:

- `steps` expresa estado externo mediante `aria-current`; no inventa una activación.
- `logo-wall` en su preview enmarcada no tiene enlace ni hover obligatorio.
- decoraciones estrictamente dependientes del puntero documentan la ausencia de una acción equivalente cuando el efecto no transmite funcionalidad.

## Resultado esperado vs. real

Se esperaba encontrar ambigüedad conductual y rutas alternativas incompletas. La arquitectura de lifecycle existente era válida y no se reconstruyó. Los loops y once/replay de Text sí producían movimiento real; los defectos se concentraban en comunicación, foco/touch de los cinco interactivos y política dependiente de variante.

La auditoría contractual detectó además varios selectores asumidos incorrectamente en la metadata inicial (`bottom-navigation`, `gooey-nav`, `pill-nav`, `tubelight-navbar`, `profile-card`, `flip-card`, `swipe-cards`, `logo-wall`). Se corrigieron para accionar los controles reales del DOM, sin modificar esos componentes.

## Bugs / obstáculos y cómo se resolvieron

1. **Pista genérica incorrecta** → describía hover/press incluso para drag, input, loops o contenido estático → guía específica bilingüe por comportamiento/slug.
2. **Cuatro previews Text solo recibían tabulación bajo un estado artificial** → no había ruta de teclado en uso normal → `tabIndex=0` cuando la preview está habilitada.
3. **Text 3D era hover-only** → el `span` no podía recibir foco ni mostrar respuesta táctil → API `focusable` opcional, foco visible y estado `active`, activado en la preview.
4. **Touch no demostraba los cinco efectos interactivos** → solo existía hover/focus → estados `group-active`/`:active` sobre las mismas propiedades visuales.
5. **`animated-underline` variante `entrance` heredaba política interaction** → no exponía Replay → resolución variant-aware en `getPreviewBehavior`.
6. **Cleanup dinámico no cubría `word-rotate`** → riesgo no observado de intervalo vivo → test de desmontaje que vigila el intervalo.
7. **Selector de `swipe-cards` tratado como slider** → el componente accesible usa botones de decisión y flechas, no `role=slider` → contrato activa el botón real y observa el cambio del mazo.
8. **Opción vacía de un `<select>` confundida con opción inexistente en el runner** → aserción basada en truthiness → comparación explícita con `undefined`.
9. **CI podía muestrear `glitch-text` únicamente durante su tramo de reposo** → los keyframes `steps(1,end)` concentran el glitch visible en el 14–18% final del ciclo y el polling visual podía aliñarse con el 82–86% estable → contrato específico que verifica deltas reales en los keyframes y avance de `animation.currentTime`, una señal permitida y no dependiente del reloj de muestreo.

No se encontró ningún Text que fuera un no-op total. Varios efectos eran legítimamente sutiles (`neon-text`, `glitch-text`, `sparkles-text`), pero su animación y contenido legible se comprobaron de forma independiente.

## Archivos modificados

- Runtime/documentación: `src/registry/preview-contracts.ts`, `src/registry/preview-policy.ts`, `src/components/component-catalog.tsx`, `src/components/registry/component-detail.tsx`.
- Text previews: `animated-underline`, `letter-swap`, `morph-weight-text`, `rolling-text`, `text-3d`.
- Text UI: `animated-underline`, `letter-swap`, `morph-weight-text`, `rolling-text`, `text-3d`.
- Metadata: `src/registry/entries/text-3d.ts`.
- Pruebas: `tests/text-behavior-audit.spec.ts`, `tests/interaction-contracts.spec.ts`, `tests/preview-resource-cleanup.spec.ts`.
- Reporte: este archivo.

## Verificación (gate)

Instalación limpia y matriz local completa, ejecutada secuencialmente:

- `npm ci`: verde.
- `npm run lint`: verde.
- `npm run typecheck`: verde; generación de tipos correcta.
- `npm run test:studio`: `{"templates":5,"nodeKinds":20,"paintTypes":8,"effectTypes":8,"totalNodes":46,"totalTracks":3,"midpoint":50,"variableMidpoint":50,"status":"ok"}`.
- `npm run test:registry`: `{"components":225,"selfContained":true,"guards":"ok","status":"ok"}`.
- `npm run test:preview-policy`: 225 componentes; `interaction:108`, `once-replay:27`, `passive-loop:51`, `static:39`; `status:"ok"`.
- `npm run build`: verde; 232/232 páginas estáticas generadas.
- `npm run check`: verde.
- `tests/text-behavior-audit.spec.ts`: 26/26 verdes, un worker.
- `tests/interaction-contracts.spec.ts`: 10/10 verdes; 108 slugs ejecutados, un worker.
- `npm run test:e2e`: 84/84 verdes en 11.3 minutos, un worker.

Cero `console.error`, `pageerror`, errores de hidratación, `test.skip`, `test.only`, `@ts-ignore`, desactivaciones globales o `catch` vacíos.

## Integración y producción

- **PR de implementación:** [#68](https://github.com/M1gu3hb/Morphiq-UI/pull/68).
- **Checks `validate` / `e2e`:** verdes en el workflow `Quality` `30221484827` (`validate` 1m18s; `e2e` 10m11s).
- **Merge commit:** `a97422af1518b00be1fa94bf760436ea36a1706b`.
- **Deployment production:** `dpl_57QAZGC3mtS1ehDzmiyiMEhbKszN`, estado `READY`, build del SHA `a97422af1518b00be1fa94bf760436ea36a1706b`.
- **URL inmutable:** `https://morphiq-iowj4g5a1-mh-astral-systems.vercel.app`.
- **Dominio público:** `https://morphiq-ui.vercel.app`.
- **Smoke público completo:** 84/84 pruebas verdes en 12.9 minutos, un worker.
- **Suite Text pública:** 26/26 pruebas verdes en 1.3 minutos, un worker.

## Riesgos, deuda y pendientes

No se alteraron paletas, recetas Clay/Glass/Skeuo/Adaptive, slugs ni rutas. La metadata declarativa debe mantenerse al agregar nuevos componentes `interaction`; el test estructural falla si un slug carece de contrato o modalidad justificada.

GitHub Actions emitió una advertencia no bloqueante: `actions/checkout@v4` y `actions/setup-node@v4` declaran Node 20 y GitHub los fuerza a Node 24. No afecta el producto ni este gate; puede atenderse como mantenimiento del workflow.

**Pendientes críticos: cero.**

## Estado final

**Completo:** implementación fusionada, CI verde, producción READY y pruebas públicas verdes.
