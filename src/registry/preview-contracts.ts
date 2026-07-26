import type { RegistryEntry } from "@/registry/schema";
import {
  getPreviewBehavior,
  type PreviewBehavior,
} from "@/registry/preview-policy";

export type PreviewModality = "mouse" | "keyboard" | "touch";

export type PreviewAction =
  | { kind: "activate"; selector?: string }
  | { kind: "click" }
  | { kind: "context-menu" }
  | { kind: "drag"; selector?: string }
  | { kind: "fill"; value: string }
  | { kind: "focus" }
  | { kind: "hover" }
  | { kind: "media-control" }
  | { kind: "pointer-move" }
  | { kind: "press"; key: string }
  | { kind: "scroll"; selector?: string }
  | { kind: "select"; value?: string }
  | { kind: "set-files" }
  | { kind: "tap" };

export type PreviewObservable = {
  kind:
    | "attribute"
    | "dom-or-style"
    | "geometry"
    | "text"
    | "value"
    | "visual-style";
  attribute?: string;
  properties: readonly string[];
  selector: string;
};

export type PreviewInteractionContract = {
  actions: Readonly<Partial<Record<PreviewModality, PreviewAction>>>;
  automationExceptions?: Readonly<Partial<Record<PreviewModality, string>>>;
  expectedAction: Readonly<{ en: string; es: string }>;
  hint: Readonly<{ en: string; es: string }>;
  observable: PreviewObservable;
  slug: string;
  triggerSelector: string;
};

export type PreviewGuide = {
  behavior: PreviewBehavior;
  hint: Readonly<{ en: string; es: string }>;
};

const TEXT_HINTS = {
  "animated-underline": {
    en: "Hover, focus, or touch the text to draw its underline.",
    es: "Pasa el cursor, enfoca o toca el texto para dibujar su subrayado.",
  },
  "aurora-text": {
    en: "The aurora fill flows while visible; Replay restarts its color phase.",
    es: "El relleno aurora fluye mientras está visible; Repetir reinicia su fase de color.",
  },
  "blur-in-text": {
    en: "The phrase settles from blur once; use Replay to run that entrance again.",
    es: "La frase pasa del desenfoque a foco una vez; usa Repetir para ejecutar de nuevo la entrada.",
  },
  "bounce-text": {
    en: "The letters bounce into place once; use Replay to restart the stagger.",
    es: "Las letras rebotan hasta su lugar una vez; usa Repetir para reiniciar el escalonado.",
  },
  "circular-text": {
    en: "The circular phrase rotates while visible; Replay restarts it at zero degrees.",
    es: "La frase circular gira mientras está visible; Repetir la reinicia en cero grados.",
  },
  "count-up": {
    en: "The number counts from its start to the final value once; Replay resets the count.",
    es: "El número cuenta desde el inicio hasta el valor final una vez; Repetir reinicia la cuenta.",
  },
  "glitch-text": {
    en: "RGB signal slices glitch in a loop while the base text stays readable; Replay restarts the signal cycle.",
    es: "Cortes RGB fallan en bucle mientras el texto base sigue legible; Repetir reinicia el ciclo de señal.",
  },
  "gradient-text": {
    en: "The clipped gradient flows across the readable text while visible; Replay restarts its position.",
    es: "El degradado recortado fluye sobre el texto legible mientras está visible; Repetir reinicia su posición.",
  },
  "letter-swap": {
    en: "Hover, focus, or touch the word to swap its letters vertically.",
    es: "Pasa el cursor, enfoca o toca la palabra para intercambiar sus letras verticalmente.",
  },
  "morph-weight-text": {
    en: "Hover, focus, or touch the phrase to increase its variable-font weight.",
    es: "Pasa el cursor, enfoca o toca la frase para aumentar el peso de la fuente variable.",
  },
  "neon-text": {
    en: "The neon glow flickers in a restrained loop; Replay restarts the flicker phase.",
    es: "El brillo neón parpadea en un bucle contenido; Repetir reinicia la fase del parpadeo.",
  },
  "rolling-text": {
    en: "Hover, focus, or touch the phrase to roll its glyphs forward.",
    es: "Pasa el cursor, enfoca o toca la frase para hacer rodar sus glifos hacia delante.",
  },
  "shiny-text": {
    en: "A highlight sweeps across the text while visible; Replay restarts the sweep.",
    es: "Un brillo barre el texto mientras está visible; Repetir reinicia el barrido.",
  },
  "sparkles-text": {
    en: "Decorative sparkles pulse around the unchanged text; Replay restarts their cycle.",
    es: "Destellos decorativos laten alrededor del texto intacto; Repetir reinicia su ciclo.",
  },
  "split-reveal-text": {
    en: "Clipped characters rise into place once; use Replay to restart the split reveal.",
    es: "Los caracteres recortados suben hasta su lugar una vez; usa Repetir para reiniciar el revelado.",
  },
  "text-3d": {
    en: "Hover, focus, or touch the text to shift its 3D perspective.",
    es: "Pasa el cursor, enfoca o toca el texto para cambiar su perspectiva 3D.",
  },
  "text-highlight": {
    en: "The marker sweeps behind the highlighted phrases once; use Replay to redraw it.",
    es: "El marcador barre detrás de las frases resaltadas una vez; usa Repetir para volver a dibujarlo.",
  },
  "text-reveal": {
    en: "Words or letters fade, sharpen, and rise once; use Replay to restart the reveal.",
    es: "Palabras o letras aparecen, se enfocan y suben una vez; usa Repetir para reiniciar el revelado.",
  },
  "text-scramble": {
    en: "Cipher glyphs resolve into the final phrase once; use Replay to decode it again.",
    es: "Los glifos cifrados se resuelven en la frase final una vez; usa Repetir para decodificarla de nuevo.",
  },
  "typewriter-text": {
    en: "The phrase types, pauses, and deletes in a loop; Replay restarts from the first character.",
    es: "La frase se escribe, pausa y borra en bucle; Repetir reinicia desde el primer carácter.",
  },
  "wave-text": {
    en: "A staggered wave travels across the letters while visible; Replay restarts the crest.",
    es: "Una onda escalonada recorre las letras mientras está visible; Repetir reinicia la cresta.",
  },
  "word-rotate": {
    en: "The final word flips through the supplied list; Replay returns to the first word.",
    es: "La palabra final rota por la lista proporcionada; Repetir vuelve a la primera palabra.",
  },
} as const satisfies Readonly<Record<string, Readonly<{ en: string; es: string }>>>;

const TEXT_INTERACTION_CONTRACTS = {
  "animated-underline": {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Draw the underline from left to right.",
      es: "Dibujar el subrayado de izquierda a derecha.",
    },
    hint: TEXT_HINTS["animated-underline"],
    observable: {
      kind: "visual-style",
      properties: ["scale"],
      selector: '[tabindex="0"]',
    },
    slug: "animated-underline",
    triggerSelector: '[tabindex="0"]',
  },
  "letter-swap": {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Translate each duplicated glyph to its second row.",
      es: "Trasladar cada glifo duplicado a su segunda fila.",
    },
    hint: TEXT_HINTS["letter-swap"],
    observable: {
      kind: "visual-style",
      properties: ["translate"],
      selector: '[tabindex="0"]',
    },
    slug: "letter-swap",
    triggerSelector: '[tabindex="0"]',
  },
  "morph-weight-text": {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Move the variable font from its starting weight to its ending weight.",
      es: "Mover la fuente variable desde su peso inicial hasta el final.",
    },
    hint: TEXT_HINTS["morph-weight-text"],
    observable: {
      kind: "visual-style",
      properties: ["fontVariationSettings"],
      selector: '[tabindex="0"]',
    },
    slug: "morph-weight-text",
    triggerSelector: '[tabindex="0"]',
  },
  "rolling-text": {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Rotate and translate every glyph to its second face.",
      es: "Rotar y trasladar cada glifo hasta su segunda cara.",
    },
    hint: TEXT_HINTS["rolling-text"],
    observable: {
      kind: "visual-style",
      properties: ["transform"],
      selector: '[tabindex="0"]',
    },
    slug: "rolling-text",
    triggerSelector: '[tabindex="0"]',
  },
  "text-3d": {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Shift the text extrusion to the opposite 3D perspective.",
      es: "Cambiar la extrusión del texto a la perspectiva 3D opuesta.",
    },
    hint: TEXT_HINTS["text-3d"],
    observable: {
      kind: "visual-style",
      properties: ["transform"],
      selector: '[tabindex="0"]',
    },
    slug: "text-3d",
    triggerSelector: '[tabindex="0"]',
  },
} as const satisfies Readonly<Record<string, PreviewInteractionContract>>;

const DEFAULT_VISUAL_PROPERTIES = [
  "backgroundColor",
  "backgroundPosition",
  "boxShadow",
  "clipPath",
  "color",
  "filter",
  "fontVariationSettings",
  "opacity",
  "rotate",
  "scale",
  "transform",
  "translate",
  "borderColor",
] as const;

type ContractRecipe = Omit<
  PreviewInteractionContract,
  "hint" | "slug"
> & {
  slugs: readonly string[];
};

const CONTRACT_RECIPES: readonly ContractRecipe[] = [
  {
    actions: {
      keyboard: { kind: "press", key: "Enter" },
      mouse: { kind: "activate" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Activate its primary control to change the rendered state or press feedback.",
      es: "Activa su control principal para cambiar el estado renderizado o la respuesta de presión.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: [
      "accordion",
      "button-group",
      "button",
      "card",
      "carousel",
      "command-menu",
      "confetti",
      "confirm-dialog",
      "copy-button",
      "coupon-card",
      "drawer-nav",
      "dropdown-menu",
      "event-card",
      "expandable-card",
      "fab",
      "file-card",
      "flip-card",
      "hamburger-menu-overlay",
      "hero-video-dialog",
      "icon-button",
      "layered-stack",
      "lightbox-gallery",
      "like-button",
      "loading-button",
      "mega-menu",
      "menubar",
      "navbar",
      "notification-card",
      "number-stepper",
      "pagination",
      "pixel-reveal",
      "post-card",
      "pricing-card",
      "product-card",
      "reaction-picker",
      "segmented-nav",
      "share-button",
      "sidebar-nav-tree",
      "sidebar",
      "speed-dial",
      "split-button",
      "staggered-menu",
      "subscribe-button",
      "tabs",
      "theme-toggle",
      "thumbnail-carousel",
      "toggle-button",
      "toggle",
      "vote-buttons",
    ],
    triggerSelector: "button:not([disabled])",
  },
  {
    actions: {
      keyboard: { kind: "fill", value: "Audit 42" },
      mouse: { kind: "focus" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Focus and edit its native field so the visible value or derived state updates.",
      es: "Enfoca y edita su campo nativo para actualizar el valor visible o el estado derivado.",
    },
    observable: {
      kind: "value",
      properties: [],
      selector:
        'input:not([type="hidden"]):not([disabled]), textarea:not([disabled])',
    },
    slugs: [
      "action-search-bar",
      "floating-label-input",
      "input-otp",
      "input",
      "multi-select",
      "password-strength",
      "tags-input",
      "textarea",
    ],
    triggerSelector:
      'input:not([type="hidden"]):not([disabled]), textarea:not([disabled])',
  },
  {
    actions: {
      keyboard: { kind: "press", key: "Space" },
      mouse: { kind: "click" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Toggle the native choice and expose its checked state.",
      es: "Alterna la opción nativa y expone su estado seleccionado.",
    },
    observable: {
      attribute: "checked",
      kind: "attribute",
      properties: [],
      selector: "input",
    },
    slugs: ["checkbox", "radio"],
    triggerSelector:
      'input[type="checkbox"]:not([disabled]), input[type="radio"]:not(:checked):not([disabled])',
  },
  {
    actions: {
      keyboard: { kind: "select" },
      mouse: { kind: "select" },
      touch: { kind: "select" },
    },
    expectedAction: {
      en: "Choose another native option and update the selected value.",
      es: "Elige otra opción nativa y actualiza el valor seleccionado.",
    },
    observable: {
      kind: "value",
      properties: [],
      selector: "select",
    },
    slugs: ["select"],
    triggerSelector: "select:not([disabled])",
  },
  {
    actions: {
      keyboard: { kind: "set-files" },
      mouse: { kind: "set-files" },
      touch: { kind: "set-files" },
    },
    expectedAction: {
      en: "Choose a real file through the native input and render it in the upload list.",
      es: "Elige un archivo real mediante el input nativo y muéstralo en la lista de carga.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["file-upload"],
    triggerSelector: 'input[type="file"]',
  },
  {
    actions: {
      keyboard: { kind: "media-control" },
      mouse: { kind: "media-control" },
      touch: { kind: "media-control" },
    },
    expectedAction: {
      en: "Operate the named media control and update playback or its native value.",
      es: "Opera el control multimedia nombrado y actualiza la reproducción o su valor nativo.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["audio-player", "video-player"],
    triggerSelector: "button:not([disabled]), input:not([disabled])",
  },
  {
    actions: {
      keyboard: { kind: "press", key: "ArrowRight" },
      mouse: { kind: "drag" },
      touch: { kind: "drag" },
    },
    expectedAction: {
      en: "Move the real slider or swipe target and update its position or value.",
      es: "Mueve el slider o destino de deslizamiento real y actualiza su posición o valor.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["image-comparison", "rating", "slider"],
    triggerSelector: '[role="slider"]',
  },
  {
    actions: {
      keyboard: { kind: "activate" },
      mouse: { kind: "click" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Use a real decision control to remove the current card and reveal the next one.",
      es: "Usa un control de decisión real para quitar la tarjeta actual y revelar la siguiente.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["swipe-cards"],
    triggerSelector: "button:not([disabled])",
  },
  {
    actions: {
      keyboard: {
        kind: "activate",
        selector: "button:not([disabled])",
      },
      mouse: { kind: "drag" },
      touch: { kind: "drag" },
    },
    expectedAction: {
      en: "Scratch across the cover, or use the keyboard fallback, to reveal the existing content.",
      es: "Raspa la cubierta, o usa el fallback de teclado, para revelar el contenido existente.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["scratch-to-reveal"],
    triggerSelector: "[data-preview-instance] > *",
  },
  {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Hover, focus, or touch its target to expose the authored visual response.",
      es: "Pasa el cursor, enfoca o toca su destino para mostrar la respuesta visual diseñada.",
    },
    observable: {
      kind: "visual-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: [
      "avatar-circles",
      "dock",
      "glare-hover",
      "image-zoom",
      "magnetic-button",
    ],
    triggerSelector:
      'button:not([disabled]), a[href], [tabindex="0"]',
  },
  {
    actions: {
      keyboard: { kind: "focus" },
      mouse: { kind: "hover" },
      touch: { kind: "tap" },
    },
    expectedAction: {
      en: "Hover or focus the real link, or follow it by touch, to expose its navigation feedback.",
      es: "Pasa el cursor o enfoca el enlace real, o síguelo con toque, para mostrar su respuesta de navegación.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: [
      "breadcrumb",
      "bottom-navigation",
      "gooey-nav",
      "image-card",
      "pill-nav",
      "profile-card",
      "scrollspy-nav",
      "tubelight-navbar",
    ],
    triggerSelector: "a[href]",
  },
  {
    actions: {
      mouse: { kind: "pointer-move" },
    },
    automationExceptions: {
      keyboard:
        "This fine-pointer decoration has no semantic keyboard action; all wrapped content remains keyboard operable without it.",
      touch:
        "Coarse pointers receive the documented static fallback instead of synthetic cursor tracking.",
    },
    expectedAction: {
      en: "Move a fine pointer across the bounded surface and update its local visual coordinates.",
      es: "Mueve un puntero fino sobre la superficie acotada y actualiza sus coordenadas visuales locales.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: [
      "blob-cursor",
      "cursor-follower",
      "glow-effect",
      "image-trail",
      "interactive-grid",
      "magic-card",
      "magnet-lines",
      "spotlight-card",
      "spotlight",
      "tilt-card",
    ],
    triggerSelector: "[data-preview-instance] > *",
  },
  {
    actions: {
      mouse: { kind: "activate" },
      touch: { kind: "tap" },
    },
    automationExceptions: {
      keyboard:
        "The pointer-origin decoration has no meaningful keyboard origin; the underlying button remains keyboard operable.",
    },
    expectedAction: {
      en: "Press the real surface and create a bounded pointer-origin response.",
      es: "Presiona la superficie real y crea una respuesta acotada desde el origen del puntero.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["click-spark", "ripple-effect"],
    triggerSelector: "button:not([disabled])",
  },
  {
    actions: {
      keyboard: { kind: "scroll" },
      mouse: { kind: "scroll" },
      touch: { kind: "scroll" },
    },
    expectedAction: {
      en: "Scroll the bounded pane and update its sticky, visibility, or progress response.",
      es: "Desplaza el panel acotado y actualiza su respuesta sticky, de visibilidad o progreso.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["back-to-top", "floating-nav", "scroll-stack"],
    triggerSelector: ".overflow-y-auto",
  },
  {
    actions: {
      keyboard: { kind: "scroll" },
      mouse: { kind: "scroll" },
      touch: { kind: "scroll" },
    },
    expectedAction: {
      en: "Scroll the document and update the layer geometry while the preview remains visible.",
      es: "Desplaza el documento y actualiza la geometría de las capas mientras la preview sigue visible.",
    },
    observable: {
      kind: "geometry",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["parallax-image", "parallax-scroll"],
    triggerSelector: "[data-preview-instance] > *",
  },
  {
    actions: {
      keyboard: { kind: "press", key: "Shift+F10" },
      mouse: { kind: "context-menu" },
      touch: { kind: "press", key: "Shift+F10" },
    },
    expectedAction: {
      en: "Open the contextual menu at the target and expose its real menuitems.",
      es: "Abre el menú contextual en el destino y expone sus menuitems reales.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-preview-instance]",
    },
    slugs: ["context-menu"],
    triggerSelector: '[aria-label*="context menu" i]',
  },
  {
    actions: {
      keyboard: { kind: "press", key: "Escape" },
      mouse: { kind: "hover" },
    },
    automationExceptions: {
      touch:
        "Hover tooltips have no reliable coarse-pointer lifecycle; the trigger keeps its accessible name and the same information must not be touch-exclusive.",
    },
    expectedAction: {
      en: "Focus or hover the trigger to expose the tooltip, then dismiss it with Escape.",
      es: "Enfoca o pasa el cursor por el trigger para mostrar el tooltip y ciérralo con Escape.",
    },
    observable: {
      attribute: "data-state",
      kind: "attribute",
      properties: [],
      selector: '[role="tooltip"]',
    },
    slugs: ["tooltip"],
    triggerSelector: "button:not([disabled])",
  },
  {
    actions: {
      mouse: { kind: "hover" },
    },
    automationExceptions: {
      keyboard:
        "The preview is an identity image rather than a control; adding a decorative tab stop would be misleading.",
      touch:
        "The hover lift is ornamental and the identity content remains fully available without it on coarse pointers.",
    },
    expectedAction: {
      en: "Hover an avatar frame to inspect its authored lift without changing the identity content.",
      es: "Pasa el cursor por un marco de avatar para inspeccionar su realce sin cambiar el contenido de identidad.",
    },
    observable: {
      kind: "visual-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "[data-avatar-preview]",
    },
    slugs: ["avatar"],
    triggerSelector: "[data-avatar-preview] > *",
  },
  {
    actions: {},
    automationExceptions: {
      keyboard:
        "The current Logo Wall preview supplies no optional href values, so it has no keyboard activation target.",
      mouse:
        "The current framed Logo Wall preview is intentionally presentational; link behavior exists only when an item supplies href.",
      touch:
        "The current Logo Wall preview supplies no optional href values, so touch has no activation target.",
    },
    expectedAction: {
      en: "No direct action in this specimen: optional logo links become real anchors only when href values are supplied.",
      es: "Sin acción directa en este ejemplar: los enlaces opcionales se vuelven anchors reales solo al proporcionar href.",
    },
    observable: {
      kind: "dom-or-style",
      properties: DEFAULT_VISUAL_PROPERTIES,
      selector: "ul",
    },
    slugs: ["logo-wall"],
    triggerSelector: "ul",
  },
  {
    actions: {},
    automationExceptions: {
      keyboard:
        "Steps is a presentational progress sequence; it exposes aria-current and has no activation behavior.",
      mouse:
        "Steps is a presentational progress sequence; its current marker is state supplied by props, not a pointer trigger.",
      touch:
        "Steps is a presentational progress sequence; touch does not mutate its externally owned state.",
    },
    expectedAction: {
      en: "No direct action: read the externally supplied current and completed step state.",
      es: "Sin acción directa: lee el estado actual y completado proporcionado externamente.",
    },
    observable: {
      attribute: "aria-current",
      kind: "attribute",
      properties: [],
      selector: '[aria-current="step"]',
    },
    slugs: ["steps"],
    triggerSelector: "ol",
  },
] as const;

function buildInteractionContracts() {
  const contracts: Record<string, PreviewInteractionContract> = {
    ...TEXT_INTERACTION_CONTRACTS,
  };

  for (const recipe of CONTRACT_RECIPES) {
    for (const slug of recipe.slugs) {
      if (contracts[slug]) {
        throw new Error(`Duplicate preview interaction contract: ${slug}`);
      }
      contracts[slug] = {
        actions: recipe.actions,
        automationExceptions: recipe.automationExceptions,
        expectedAction: recipe.expectedAction,
        hint: recipe.expectedAction,
        observable: recipe.observable,
        slug,
        triggerSelector: recipe.triggerSelector,
      };
    }
  }

  return contracts;
}

export const previewInteractionContracts: Readonly<
  Record<string, PreviewInteractionContract>
> = buildInteractionContracts();

const FALLBACK_HINTS: Readonly<
  Record<PreviewBehavior, Readonly<{ en: string; es: string }>>
> = {
  interaction: {
    en: "Use the live control with its pointer and keyboard interaction.",
    es: "Usa el control real con su interacción de puntero y teclado.",
  },
  "once-replay": {
    en: "The entrance runs once while visible; use Replay to run it again.",
    es: "La entrada corre una vez mientras está visible; usa Repetir para ejecutarla de nuevo.",
  },
  "passive-loop": {
    en: "The effect runs while visible; use Replay to restart its cycle.",
    es: "El efecto corre mientras está visible; usa Repetir para reiniciar su ciclo.",
  },
  static: {
    en: "This preview is static and exposes no hidden interaction.",
    es: "Esta vista previa es estática y no oculta ninguna interacción.",
  },
};

export function getPreviewGuide(
  entry: Pick<
    RegistryEntry,
    "category" | "description" | "descriptionEs" | "slug"
  >,
  variant?: string,
): PreviewGuide {
  const behavior = getPreviewBehavior(entry, variant);
  const variantHint =
    entry.slug === "animated-underline" && variant === "entrance"
      ? {
          en: "The underline draws once on entrance; use Replay to draw it again.",
          es: "El subrayado se dibuja una vez al entrar; usa Repetir para dibujarlo de nuevo.",
        }
      : undefined;
  const textHint = TEXT_HINTS[entry.slug as keyof typeof TEXT_HINTS];
  const interactionContract = previewInteractionContracts[entry.slug];

  return {
    behavior,
    hint: variantHint ?? textHint ??
      (interactionContract
        ? {
            en: `${entry.description} ${interactionContract.hint.en}`,
            es: `${entry.descriptionEs} ${interactionContract.hint.es}`,
          }
        : FALLBACK_HINTS[behavior]),
  };
}

export function getInteractionContract(slug: string) {
  return previewInteractionContracts[slug];
}
