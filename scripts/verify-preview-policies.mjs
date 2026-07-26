import { readFileSync, readdirSync } from "node:fs";
import { join, relative } from "node:path";
import process from "node:process";

const root = process.cwd();
const entryDirectory = join(root, "src", "registry", "entries");
const uiDirectory = join(root, "src", "registry", "ui");
const previewDirectory = join(root, "src", "registry", "previews");
const policyPath = join(root, "src", "registry", "preview-policy.ts");

const validBehaviors = new Set([
  "passive-loop",
  "interaction",
  "once-replay",
  "static",
]);

const auditedCategories = new Set(["text", "backgrounds", "effects"]);

const requiredPolicies = new Map(
  Object.entries({
    alert: "once-replay",
    badge: "once-replay",
    "blog-card": "once-replay",
    "confirm-dialog": "interaction",
    "countdown-timer": "passive-loop",
    "empty-state": "once-replay",
    "feature-card": "once-replay",
    "gallery-grid": "static",
    "gradient-button": "passive-loop",
    "infinite-slider": "passive-loop",
    "inline-feedback": "once-replay",
    "loading-bar": "passive-loop",
    "loading-dots": "passive-loop",
    "loading-overlay": "passive-loop",
    "masonry-gallery": "static",
    "neon-gradient-card": "passive-loop",
    progress: "passive-loop",
    "progress-card": "once-replay",
    "progress-steps": "once-replay",
    "rainbow-button": "passive-loop",
    rating: "interaction",
    "result-state": "once-replay",
    "save-indicator": "passive-loop",
    "segmented-progress": "once-replay",
    "shimmer-button": "passive-loop",
    "signal-bars": "once-replay",
    skeleton: "passive-loop",
    spinner: "passive-loop",
    stat: "once-replay",
    "stats-section": "once-replay",
    "status-dot": "passive-loop",
    "status-summary": "once-replay",
    "story-progress": "passive-loop",
    "testimonial-card": "once-replay",
    toast: "once-replay",
    tooltip: "interaction",
    "trend-indicator": "once-replay",
    "weather-card": "passive-loop",
  }),
);

const conditionalInteractionLoops = new Map(
  Object.entries({
    "audio-player": "animationPlayState: playing",
    "glow-effect": 'variant === "pulse"',
  }),
);

const oneShotAnimationFrameFiles = new Set([
  "src/registry/previews/back-to-top-preview.tsx",
  "src/registry/ui/hero-video-dialog.tsx",
  "src/registry/ui/lightbox-gallery.tsx",
  "src/registry/ui/tabs.tsx",
]);

function assert(condition, message) {
  if (!condition) throw new Error(message);
}

function read(path) {
  return readFileSync(path, "utf8");
}

function normalize(path) {
  return relative(root, path).replaceAll("\\", "/");
}

function parsePolicy() {
  const source = read(policyPath);
  const defaultsBlock =
    source.match(
      /PREVIEW_CATEGORY_DEFAULTS[\s\S]*?=\s*\{([\s\S]*?)\n\};/,
    )?.[1] ?? "";
  const defaults = new Map(
    [...defaultsBlock.matchAll(/^\s*([a-z]+):\s*"([^"]+)",?$/gm)].map(
      (match) => [match[1], match[2]],
    ),
  );
  const overridesBlock =
    source.match(
      /PREVIEW_BEHAVIOR_OVERRIDES\s*=\s*\{([\s\S]*?)\n\} as const/,
    )?.[1] ?? "";
  const overrides = new Map(
    [
      ...overridesBlock.matchAll(
        /^\s*(?:"([a-z0-9-]+)"|([a-z][a-z0-9-]*)):\s*"([^"]+)",?$/gm,
      ),
    ].map((match) => [match[1] ?? match[2], match[3]]),
  );
  return { defaults, overrides, source };
}

function parseEntries() {
  return readdirSync(entryDirectory)
    .filter((name) => name.endsWith(".ts"))
    .sort()
    .map((name) => {
      const source = read(join(entryDirectory, name));
      const slug = source.match(/slug:\s*["']([^"']+)["']/)?.[1];
      const category = source.match(/category:\s*["']([^"']+)["']/)?.[1];
      const materialsSource =
        source.match(/materials:\s*\[([^\]]+)\]/)?.[1] ?? "";
      const materials = [...materialsSource.matchAll(/["']([^"']+)["']/g)].map(
        (match) => match[1],
      );

      assert(slug, `Missing slug in ${name}`);
      assert(category, `Missing category in ${name}`);
      assert(name === `${slug}.ts`, `Entry filename does not match slug: ${name}`);

      const uiPath = join(uiDirectory, `${slug}.tsx`);
      const previewPath = join(previewDirectory, `${slug}-preview.tsx`);
      return {
        category,
        materials,
        name,
        previewPath,
        slug,
        source: `${read(uiPath)}\n${read(previewPath)}`,
        uiPath,
      };
    });
}

function verifyResourceCleanup(files) {
  const contracts = [
    ["setInterval", "clearInterval"],
    ["setTimeout", "clearTimeout"],
    ["addEventListener", "removeEventListener"],
    ["ResizeObserver", ".disconnect("],
    ["IntersectionObserver", ".disconnect("],
    ["MutationObserver", ".disconnect("],
  ];
  const audited = [];

  for (const path of files) {
    const source = read(path);
    const file = normalize(path);
    const resources = [];

    for (const [create, cleanup] of contracts) {
      if (!source.includes(create)) continue;
      resources.push(create);
      assert(source.includes(cleanup), `${file} uses ${create} without ${cleanup}`);
    }

    if (source.includes("requestAnimationFrame")) {
      resources.push("requestAnimationFrame");
      assert(
        source.includes("cancelAnimationFrame") ||
          oneShotAnimationFrameFiles.has(file),
        `${file} uses requestAnimationFrame without cancellation or one-shot audit`,
      );
    }

    if (resources.length > 0) audited.push({ file, resources });
  }

  return audited;
}

const { defaults, overrides, source: policySource } = parsePolicy();
const entries = parseEntries();
const entrySlugs = new Set(entries.map((entry) => entry.slug));

assert(entries.length === 225, `Expected 225 entries, found ${entries.length}`);
assert(entrySlugs.size === entries.length, "Registry slugs are not unique");
assert(
  !/animation-iteration-count\s*:\s*infinite|animate-\[[^\]]*infinite/.test(
    policySource,
  ),
  "Preview policy must not add a global infinite animation",
);

for (const [category, behavior] of defaults) {
  assert(validBehaviors.has(behavior), `Invalid default ${category}: ${behavior}`);
}
for (const [slug, behavior] of overrides) {
  assert(entrySlugs.has(slug), `Unknown preview override: ${slug}`);
  assert(validBehaviors.has(behavior), `Invalid override ${slug}: ${behavior}`);
}

const results = entries.map((entry) => {
  const behavior = overrides.get(entry.slug) ?? defaults.get(entry.category) ?? "static";
  assert(validBehaviors.has(behavior), `Unclassified slug: ${entry.slug}`);
  if (auditedCategories.has(entry.category)) {
    assert(overrides.has(entry.slug), `Missing audited override: ${entry.slug}`);
  }
  return { ...entry, behavior };
});

for (const [slug, expected] of requiredPolicies) {
  const actual = results.find((entry) => entry.slug === slug)?.behavior;
  assert(actual === expected, `${slug} must be ${expected}, found ${actual}`);
}

for (const entry of results) {
  const hasUnconditionalLoop =
    /animate-\[[^\]]*_infinite|animation[^;\n]*\binfinite\b|repeat\s*:\s*(?:Infinity|-1)/.test(
      entry.source,
    );
  if (!hasUnconditionalLoop || entry.behavior === "passive-loop") continue;

  const conditionalSignature = conditionalInteractionLoops.get(entry.slug);
  assert(
    entry.behavior === "interaction" &&
      conditionalSignature &&
      entry.source.includes(conditionalSignature),
    `${entry.slug} has an autonomous loop but is classified ${entry.behavior}`,
  );
}

const resourceFiles = [
  ...readdirSync(uiDirectory)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => join(uiDirectory, name)),
  ...readdirSync(previewDirectory)
    .filter((name) => name.endsWith(".tsx"))
    .map((name) => join(previewDirectory, name)),
];
const cleanupAudit = verifyResourceCleanup(resourceFiles);

const policyCounts = Object.fromEntries(
  [...validBehaviors]
    .sort()
    .map((behavior) => [
      behavior,
      results.filter((entry) => entry.behavior === behavior).length,
    ]),
);
const materialCounts = Object.fromEntries(
  ["clay", "glass", "skeuo", "adaptive"].map((material) => [
    material,
    results.filter((entry) => entry.materials.includes(material)).length,
  ]),
);

const summary = {
  cleanupFiles: cleanupAudit.length,
  components: results.length,
  materials: materialCounts,
  overrides: overrides.size,
  policies: policyCounts,
  selfContained: true,
  status: "ok",
};

if (process.argv.includes("--full")) {
  console.log(
    JSON.stringify(
      {
        ...summary,
        cleanupAudit,
        results: results.map(({ behavior, category, materials, slug }) => ({
          behavior,
          category,
          materials,
          slug,
        })),
      },
      null,
      2,
    ),
  );
} else {
  console.log(JSON.stringify(summary));
}
