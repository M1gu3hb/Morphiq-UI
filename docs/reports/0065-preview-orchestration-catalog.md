# Reporte 0065 — Orquestación de previews y catálogo por familias

- **Autor:** Codex
- **Fecha:** 2026-07-25
- **Rama:** `fix/preview-orchestration-catalog`
- **Base auditada:** `cf3fada5774e01b93e02cdd87560f95ebd6bcf54`
- **Tipo:** fix / refactor

## Objetivo

Evitar que el catálogo monte y ejecute previews autónomos antes de que el usuario
los vea, centralizar el ciclo de vida de las demostraciones y reorganizar
`/components` como familia → material sin modificar los componentes distribuibles.

## Estado local recuperado

La implementación existía únicamente como cambios sin commit en
`fix/preview-orchestration-catalog`; la rama remota, el PR, `PreviewHost`,
`preview-policy.ts` y este reporte no existían en GitHub. Se preservaron todos los
archivos ajenos sin seguimiento y no se ejecutó reset, clean ni checkout
destructivo.

## Inventario

| Categoría | Total | Clay | Glass | Skeuo | Adaptive |
| --- | ---: | ---: | ---: | ---: | ---: |
| actions | 22 | 22 | 22 | 22 | 22 |
| backgrounds | 22 | 0 | 0 | 0 | 22 |
| blocks | 17 | 4 | 4 | 4 | 17 |
| cards | 23 | 23 | 23 | 23 | 23 |
| data | 17 | 2 | 2 | 2 | 17 |
| effects | 24 | 0 | 0 | 0 | 24 |
| feedback | 23 | 11 | 11 | 11 | 23 |
| inputs | 15 | 15 | 15 | 15 | 15 |
| media | 18 | 7 | 7 | 7 | 18 |
| navigation | 22 | 21 | 21 | 21 | 22 |
| text | 22 | 0 | 0 | 0 | 22 |
| **Total** | **225** | **105** | **105** | **105** | **225** |

No cambió ningún slug, entry, preview distribuible, receta material o ruta.

## Contrato de ejecución

`src/components/registry/preview-host.tsx` es la frontera común del catálogo y la
ficha individual:

- `IntersectionObserver` usa thresholds granulares de 0 a 0.2 y
  `rootMargin: "0px"`.
- El subárbol se monta al mostrar el 20 % de una preview normal. En previews muy
  altas el requisito se limita a 160 px visibles para evitar un ciclo
  montar→expandir→desmontar imposible de satisfacer; al salir se desmonta.
- Una caja mínima de 280 px reserva espacio y evita un salto importante.
- `mounted`, `visible` y `active` describen estado real del DOM.
- `playing` solo es `true` para `passive-loop` y `once-replay` visibles, con
  movimiento permitido; nunca simula reproducción en `interaction` o `static`.
- La key incorpora slug, categoría, material, variante, tamaño, estado, ciclo y
  token de Replay. Solo cambia ante un eje real, reentrada o Replay.
- Salir del viewport desmonta listeners, observers, timers y animaciones del
  componente; reentrar incrementa el ciclo y crea un árbol limpio.
- Si `IntersectionObserver` no existe, un microtask cancelable monta el contenido
  para que la ficha no quede vacía.
- `prefers-reduced-motion` mantiene el contenido visible y fuerza `playing=false`.

Los atributos `data-preview-*` reflejan esos estados internos; no alteran el API
del componente copiable.

## Política final corregida

La primera implementación documentaba 68 overrides y conteos
`119 interaction / 10 once-replay / 35 passive-loop / 61 static`. La auditoría del
código real encontró loops y entradas finitas fuera de las tres familias
especiales. Se corrigió la política a:

| Política | Total |
| --- | ---: |
| interaction | 108 |
| once-replay | 27 |
| passive-loop | 51 |
| static | 39 |
| **Total** | **225** |

Existen **106 overrides**. No se dedujeron solo del nombre: el verificador analiza
fuente de `ui` y `preview`, detecta loops incondicionales, exige override explícito
en `text`, `backgrounds` y `effects`, y mantiene dos excepciones condicionales
auditadas: `audio-player` solo anima cuando reproduce y `glow-effect` solo tiene
loop en la variante `pulse`.

## Catálogo

El eje primario sigue este orden editorial: Texto, Fondos, Efectos, Cards,
Acciones, Inputs, Navegación, Feedback, Media, Bloques y Datos. El eje secundario
es Clay, Glass, Skeuo y Adaptive.

- La selección vive en la URL mediante `history.pushState`, compatible con el
  router de Next y con atrás/adelante.
- Al cambiar de familia, un material incompatible se repara a Adaptive.
- Al elegir deliberadamente una combinación vacía, se conserva y muestra el
  estado vacío; no se oculta.
- Los tabs usan roving `tabIndex`, flechas, Home/End, `aria-selected`,
  `aria-controls` y panel asociado.
- `data-tab-value` y `data-detail-material` son selectores estables de auditoría.
- La página está envuelta en `Suspense`, requisito de `useSearchParams` para el
  prerender estático de Next 16.

## ESLint

No se desactivó ninguna regla. `eslint.config.mjs` solo ignora los directorios
generados `playwright-report/**` y `test-results/**`, ambos ya ignorados por Git,
para que ejecutar E2E antes de lint no haga que ESLint inspeccione artefactos HTML.

## Bugs corregidos durante la auditoría

1. `interaction` y `static` exponían `data-preview-playing=true` por estar
   visibles. Ahora solo las políticas autónomas pueden estar reproduciendo.
2. Sin `IntersectionObserver`, la ficha podía permanecer vacía. Se añadió fallback
   cancelable.
3. El catálogo no persistía filtros en URL ni restauraba atrás/adelante.
4. El cambio de familia podía conservar un material inválido.
5. La reparación global de materiales hacía inaccesible el estado vacío al elegir
   un material sin componentes. La reparación quedó limitada al cambio de familia.
6. Faltaban selectores estables para auditar tabs y materiales.
7. La clasificación inicial omitía loops y presentaciones finitas de Actions,
   Cards, Feedback, Media y Blocks.

## Verificación

La auditoría final, pruebas exactas, cleanup, screenshots y resultados por slug se
documentan en
`docs/reports/0066-preview-orchestration-audit.md`.

## Archivos de la implementación

- `src/components/registry/preview-host.tsx`
- `src/registry/preview-policy.ts`
- `src/components/component-catalog.tsx`
- `src/components/registry/component-detail.tsx`
- `src/app/components/page.tsx`
- `scripts/verify-preview-policies.mjs`
- `tests/preview-orchestration.spec.ts`
- `tests/registry-audit.spec.ts`
- `tests/preview-resource-cleanup.spec.ts`
- `playwright.config.ts`
- `package.json`
- `.gitignore`
- `eslint.config.mjs`

