import type { RegistryCategory, RegistryEntry } from "@/registry/schema";

/**
 * Lifecycle contract for documentation previews.
 *
 * This metadata belongs to the documentation runtime, never to the
 * distributable component. A copied component therefore keeps no dependency on
 * PreviewHost or on the catalog.
 */
export type PreviewBehavior =
  | "passive-loop"
  | "interaction"
  | "once-replay"
  | "static";

export const PREVIEW_CATEGORY_DEFAULTS: Readonly<
  Record<RegistryCategory, PreviewBehavior>
> = {
  actions: "interaction",
  cards: "interaction",
  navigation: "interaction",
  feedback: "static",
  media: "interaction",
  inputs: "interaction",
  text: "static",
  backgrounds: "static",
  effects: "static",
  blocks: "static",
  data: "static",
};

/**
 * Explicit audit of the animation-heavy families.
 *
 * Text, backgrounds and effects are listed slug-by-slug so an autonomous loop
 * cannot silently inherit an interactive/static policy. New slugs still get a
 * safe category default and are surfaced by `validatePreviewPolicies`.
 */
export const PREVIEW_BEHAVIOR_OVERRIDES = {
  // Text
  "animated-underline": "interaction",
  "aurora-text": "passive-loop",
  "blur-in-text": "once-replay",
  "bounce-text": "once-replay",
  "circular-text": "passive-loop",
  "count-up": "once-replay",
  "glitch-text": "passive-loop",
  "gradient-text": "passive-loop",
  "letter-swap": "interaction",
  "morph-weight-text": "interaction",
  "neon-text": "passive-loop",
  "rolling-text": "interaction",
  "shiny-text": "passive-loop",
  "sparkles-text": "passive-loop",
  "split-reveal-text": "once-replay",
  "text-3d": "interaction",
  "text-highlight": "once-replay",
  "text-reveal": "once-replay",
  "text-scramble": "once-replay",
  "typewriter-text": "passive-loop",
  "wave-text": "passive-loop",
  "word-rotate": "passive-loop",

  // Backgrounds
  "animated-gradient": "passive-loop",
  "aurora-background": "passive-loop",
  "blob-background": "passive-loop",
  "diagonal-stripes": "passive-loop",
  "dot-pattern": "static",
  "flickering-grid": "passive-loop",
  "floating-bubbles": "passive-loop",
  "gradient-mesh": "passive-loop",
  "grid-beams": "passive-loop",
  "grid-pattern": "static",
  "hexagon-pattern": "static",
  "interactive-grid": "interaction",
  "light-rays": "passive-loop",
  "meteors": "passive-loop",
  "particles": "passive-loop",
  "plus-pattern": "passive-loop",
  "retro-grid": "passive-loop",
  "ripple-background": "passive-loop",
  "starfield": "passive-loop",
  "topography": "passive-loop",
  "warp-grid": "passive-loop",
  "wavy-background": "passive-loop",

  // Effects
  "animated-beam": "passive-loop",
  "animated-list": "once-replay",
  "blob-cursor": "interaction",
  "border-beam": "passive-loop",
  "box-reveal": "once-replay",
  "click-spark": "interaction",
  "confetti": "interaction",
  "cursor-follower": "interaction",
  "fireworks": "passive-loop",
  "glare-hover": "interaction",
  "glow-effect": "interaction",
  "image-trail": "interaction",
  "magnet-lines": "interaction",
  "marquee": "passive-loop",
  "noise-overlay": "static",
  "orbiting-circles": "passive-loop",
  "parallax-scroll": "interaction",
  "pixel-reveal": "interaction",
  "pulse-ring": "passive-loop",
  "ripple-effect": "interaction",
  "scratch-to-reveal": "interaction",
  "scroll-reveal": "once-replay",
  "shine-border": "passive-loop",
  "spotlight": "interaction",

  // Actions with an autonomous visual layer (the button remains interactive).
  "gradient-button": "passive-loop",
  "rainbow-button": "passive-loop",
  "shimmer-button": "passive-loop",

  // Cards whose default preview has a mount narrative or ambient loop.
  "blog-card": "once-replay",
  "feature-card": "once-replay",
  "neon-gradient-card": "passive-loop",
  "progress-card": "once-replay",
  stat: "once-replay",
  "testimonial-card": "once-replay",
  "weather-card": "passive-loop",

  // Feedback is static by default; these are its audited exceptions.
  alert: "once-replay",
  badge: "once-replay",
  "confirm-dialog": "interaction",
  "countdown-timer": "passive-loop",
  "empty-state": "once-replay",
  "inline-feedback": "once-replay",
  "loading-bar": "passive-loop",
  "loading-dots": "passive-loop",
  "loading-overlay": "passive-loop",
  progress: "passive-loop",
  "progress-steps": "once-replay",
  rating: "interaction",
  "result-state": "once-replay",
  "save-indicator": "passive-loop",
  "segmented-progress": "once-replay",
  "signal-bars": "once-replay",
  skeleton: "passive-loop",
  spinner: "passive-loop",
  "status-dot": "passive-loop",
  "status-summary": "once-replay",
  toast: "once-replay",
  tooltip: "interaction",
  "trend-indicator": "once-replay",

  // Media exceptions to the interaction-first category default.
  "gallery-grid": "static",
  "infinite-slider": "passive-loop",
  "masonry-gallery": "static",
  "story-progress": "passive-loop",

  // Composed sections are static unless their preview performs a narrative run.
  "stats-section": "once-replay",
} as const satisfies Readonly<Record<string, PreviewBehavior>>;

const AUDITED_CATEGORIES = new Set<RegistryCategory>([
  "text",
  "backgrounds",
  "effects",
]);

const VALID_BEHAVIORS = new Set<PreviewBehavior>([
  "passive-loop",
  "interaction",
  "once-replay",
  "static",
]);

const PREVIEW_VARIANT_BEHAVIORS: Readonly<
  Record<string, Readonly<Record<string, PreviewBehavior>>>
> = {
  "animated-underline": {
    entrance: "once-replay",
  },
};

export type PreviewPolicyValidation = {
  invalidBehaviors: string[];
  missingAuditedSlugs: string[];
  unknownOverrides: string[];
};

export function getPreviewBehavior(
  entry: Pick<RegistryEntry, "category" | "slug">,
  variant?: string,
): PreviewBehavior {
  const variantBehavior = variant
    ? PREVIEW_VARIANT_BEHAVIORS[entry.slug]?.[variant]
    : undefined;
  if (variantBehavior) return variantBehavior;

  const override =
    PREVIEW_BEHAVIOR_OVERRIDES[
      entry.slug as keyof typeof PREVIEW_BEHAVIOR_OVERRIDES
    ];

  if (override && VALID_BEHAVIORS.has(override)) return override;
  return PREVIEW_CATEGORY_DEFAULTS[entry.category] ?? "static";
}

export function validatePreviewPolicies(
  entries: readonly Pick<RegistryEntry, "category" | "slug">[],
): PreviewPolicyValidation {
  const registeredSlugs = new Set(entries.map((entry) => entry.slug));
  const overrideSlugs = new Set(Object.keys(PREVIEW_BEHAVIOR_OVERRIDES));

  return {
    invalidBehaviors: Object.entries(PREVIEW_BEHAVIOR_OVERRIDES)
      .filter(([, behavior]) => !VALID_BEHAVIORS.has(behavior))
      .map(([slug]) => slug),
    missingAuditedSlugs: entries
      .filter(
        (entry) =>
          AUDITED_CATEGORIES.has(entry.category) && !overrideSlugs.has(entry.slug),
      )
      .map((entry) => entry.slug),
    unknownOverrides: [...overrideSlugs].filter(
      (slug) => !registeredSlugs.has(slug),
    ),
  };
}

export function assertPreviewPolicies(
  entries: readonly Pick<RegistryEntry, "category" | "slug">[],
) {
  const result = validatePreviewPolicies(entries);
  const failures = [
    ...result.invalidBehaviors.map((slug) => `invalid behavior: ${slug}`),
    ...result.missingAuditedSlugs.map(
      (slug) => `missing explicit audited policy: ${slug}`,
    ),
    ...result.unknownOverrides.map((slug) => `unknown override slug: ${slug}`),
  ];

  if (failures.length > 0) {
    throw new Error(`Invalid preview policy:\n- ${failures.join("\n- ")}`);
  }
}
