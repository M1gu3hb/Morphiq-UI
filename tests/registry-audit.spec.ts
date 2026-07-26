import {
  mkdirSync,
  readFileSync,
  readdirSync,
} from "node:fs";
import { join } from "node:path";
import {
  expect,
  test,
  type Page,
} from "@playwright/test";

type Material = "clay" | "glass" | "skeuo" | "adaptive";
type RegistryAuditEntry = {
  category: string;
  materials: Material[];
  name: string;
  slug: string;
};

const entryDirectory = join(process.cwd(), "src", "registry", "entries");
const registryEntries: RegistryAuditEntry[] = readdirSync(entryDirectory)
  .filter((name) => name.endsWith(".ts"))
  .sort()
  .map((name) => {
    const source = readFileSync(join(entryDirectory, name), "utf8");
    const slug = source.match(/slug:\s*["']([^"']+)["']/)?.[1];
    const category = source.match(/category:\s*["']([^"']+)["']/)?.[1];
    const componentName = source.match(/name:\s*["']([^"']+)["']/)?.[1];
    const materialSource =
      source.match(/materials:\s*\[([^\]]+)\]/)?.[1] ?? "";
    const materials = [
      ...materialSource.matchAll(/["'](clay|glass|skeuo|adaptive)["']/g),
    ].map((match) => match[1] as Material);

    if (!slug || !category || !componentName || materials.length === 0) {
      throw new Error(`Invalid audit metadata in ${name}`);
    }
    return { category, materials, name: componentName, slug };
  });

const categories = [
  "text",
  "backgrounds",
  "effects",
  "cards",
  "actions",
  "inputs",
  "navigation",
  "feedback",
  "media",
  "blocks",
  "data",
] as const;
const materials: readonly Material[] = [
  "clay",
  "glass",
  "skeuo",
  "adaptive",
];
const validBehaviors = new Set([
  "passive-loop",
  "interaction",
  "once-replay",
  "static",
]);
const batchSize = 10;
const batches = Array.from(
  { length: Math.ceil(registryEntries.length / batchSize) },
  (_, index) =>
    registryEntries.slice(index * batchSize, (index + 1) * batchSize),
);

function captureErrors(page: Page) {
  const errors = new Map<string, string[]>();
  let currentSlug = "unassigned";
  const record = (message: string) => {
    const current = errors.get(currentSlug) ?? [];
    current.push(message);
    errors.set(currentSlug, current);
  };

  page.on("console", (message) => {
    if (message.type() === "error") record(`console.error: ${message.text()}`);
  });
  page.on("pageerror", (error) => {
    record(`pageerror: ${error.stack ?? error.message}`);
  });

  return {
    errorsFor: (slug: string) => errors.get(slug) ?? [],
    reset: (slug: string) => {
      currentSlug = slug;
      errors.delete(slug);
    },
  };
}

test.describe("all registry detail pages", () => {
  test.describe.configure({ mode: "serial", timeout: 180_000 });

  for (const [batchIndex, entries] of batches.entries()) {
    test(`batch ${String(batchIndex + 1).padStart(2, "0")} audits ${entries.map((entry) => entry.slug).join(", ")}`, async ({
      page,
    }) => {
      const browserErrors = captureErrors(page);

      for (const entry of entries) {
        browserErrors.reset(entry.slug);
        await page.emulateMedia({ reducedMotion: "no-preference" });
        const response = await page.goto(`/components/${entry.slug}`, {
          waitUntil: "domcontentloaded",
        });
        expect(response?.status(), `${entry.slug} did not respond 200`).toBe(200);
        await expect(
          page.getByRole("heading", { level: 1, name: entry.name }),
          `${entry.slug} did not render its heading`,
        ).toBeVisible();
        await expect(
          page.getByText(/^(Real source|Código real)$/i),
        ).toBeVisible();

        const host = page.locator(`[data-preview-slug="${entry.slug}"]`);
        await host.evaluate((element) =>
          element.scrollIntoView({ block: "center" }),
        );
        await expect(host).toHaveAttribute("data-preview-mounted", "true");
        await expect(host.locator("[data-preview-instance]")).toBeVisible();
        if ((await host.locator("img").count()) > 0) {
          await expect
            .poll(
              () =>
                host.locator("img").evaluateAll((images) =>
                  images.every(
                    (image) =>
                      image instanceof HTMLImageElement &&
                      image.complete &&
                      image.naturalWidth > 0,
                  ),
                ),
              { message: `${entry.slug} has an image asset that did not load` },
            )
            .toBe(true);
        }
        const mediaErrorCodes = await host
          .locator("audio, video")
          .evaluateAll((media) =>
            media.map((element) =>
              element instanceof HTMLMediaElement
                ? (element.error?.code ?? 0)
                : -1,
            ),
          );
        expect(
          mediaErrorCodes.every((code) => code === 0),
          `${entry.slug} has a media element error`,
        ).toBe(true);
        const behavior = await host.getAttribute("data-preview-behavior");
        expect(
          validBehaviors.has(behavior ?? ""),
          `${entry.slug} has invalid policy ${behavior}`,
        ).toBe(true);
        const autonomous =
          behavior === "passive-loop" || behavior === "once-replay";
        await expect(host).toHaveAttribute(
          "data-preview-playing",
          String(autonomous),
        );

        const replay = page.locator("[data-preview-replay-button]");
        if (autonomous) {
          await expect(replay, `${entry.slug} requires Replay`).toBeVisible();
        } else {
          await expect(replay, `${entry.slug} must not show Replay`).toHaveCount(0);
        }

        const materialControls = page.locator("[data-detail-material]");
        await expect(
          materialControls,
          `${entry.slug} material control count`,
        ).toHaveCount(entry.materials.length);
        expect(
          await materialControls.evaluateAll((controls) =>
            controls.map((control) =>
              control.getAttribute("data-detail-material"),
            ),
          ),
          `${entry.slug} exposed the wrong material controls`,
        ).toEqual(entry.materials);

        for (const material of entry.materials) {
          await page
            .locator(`[data-detail-material="${material}"]`)
            .click();
          await host.evaluate((element) =>
            element.scrollIntoView({ block: "center" }),
          );
          await expect(host).toHaveAttribute("data-preview-mounted", "true");
          await expect(host).toHaveAttribute("data-preview-material", material);
          await expect(host.locator("[data-preview-instance]")).toBeVisible();

          if (process.env.AUDIT_SCREENSHOTS === "1") {
            const directory = join(
              process.cwd(),
              "output",
              "playwright",
              "audit",
              entry.category,
              material,
            );
            mkdirSync(directory, { recursive: true });
            await host.screenshot({
              animations: "disabled",
              path: join(directory, `${entry.slug}.png`),
            });
          }
        }

        for (const undeclared of materials.filter(
          (material) => !entry.materials.includes(material),
        )) {
          await expect(
            page.locator(`[data-detail-material="${undeclared}"]`),
          ).toHaveCount(0);
        }

        const bounds = await host.boundingBox();
        expect(bounds, `${entry.slug} preview has no bounds`).not.toBeNull();
        expect(bounds?.width ?? 0, `${entry.slug} preview is too narrow`).toBeGreaterThan(40);
        expect(bounds?.height ?? 0, `${entry.slug} preview is too short`).toBeGreaterThan(40);
        expect(
          await page.evaluate(
            () =>
              document.documentElement.scrollWidth -
              document.documentElement.clientWidth,
          ),
          `${entry.slug} causes document-level horizontal overflow`,
        ).toBeLessThanOrEqual(2);

        await page.emulateMedia({ reducedMotion: "reduce" });
        await expect(host).toHaveAttribute("data-preview-reduced-motion", "true");
        await expect(host).toHaveAttribute("data-preview-playing", "false");
        await expect(host.locator("[data-preview-instance]")).toBeVisible();

        if (autonomous) {
          await page.emulateMedia({ reducedMotion: "no-preference" });
          await expect(host).toHaveAttribute(
            "data-preview-reduced-motion",
            "false",
          );
          await expect(host).toHaveAttribute("data-preview-playing", "true");
          const cycleBeforeExit = Number(
            await host.getAttribute("data-preview-cycle"),
          );

          await page.evaluate(() =>
            window.scrollTo(0, document.body.scrollHeight),
          );
          await expect(host).toHaveAttribute("data-preview-mounted", "false");
          await expect(host).toHaveAttribute("data-preview-playing", "false");

          await host.evaluate((element) =>
            element.scrollIntoView({ block: "center" }),
          );
          await expect(host).toHaveAttribute("data-preview-mounted", "true");
          await expect(host).toHaveAttribute("data-preview-playing", "true");
          await expect
            .poll(async () =>
              Number(await host.getAttribute("data-preview-cycle")),
            )
            .toBeGreaterThan(cycleBeforeExit);

          const keyBeforeReplay = await host.getAttribute("data-preview-key");
          await replay.click();
          await expect
            .poll(() => host.getAttribute("data-preview-key"))
            .not.toBe(keyBeforeReplay);
        }

        expect(
          browserErrors.errorsFor(entry.slug),
          `${entry.slug} emitted browser errors`,
        ).toEqual([]);
      }
    });
  }
});

test("catalog matrix contains every expected slug and link exactly once per combination", async ({
  page,
}) => {
  test.setTimeout(240_000);
  const browserErrors = captureErrors(page);
  browserErrors.reset("catalog-matrix");
  await page.goto("/components?category=text&material=adaptive");
  const seen = new Set<string>();

  for (const category of categories) {
    await page.locator(`[role="tab"][data-tab-value="${category}"]`).click();

    for (const requestedMaterial of materials) {
      await page
        .locator(`[role="tab"][data-tab-value="${requestedMaterial}"]`)
        .click();
      await expect(page.locator("[data-catalog-material]")).toHaveAttribute(
        "data-catalog-material",
        requestedMaterial,
      );
      const expected = registryEntries
        .filter(
          (entry) =>
            entry.category === category &&
            entry.materials.includes(requestedMaterial),
        )
        .map((entry) => entry.slug)
        .sort();
      const articles = page.locator(
        "#component-catalog-panel > article.catalog-card",
      );
      const actual = (
        await articles.evaluateAll((items) => items.map((item) => item.id))
      ).sort();
      expect(
        actual,
        `${category}/${requestedMaterial} slugs`,
      ).toEqual(expected);
      expect(
        new Set(actual).size,
        `${category}/${requestedMaterial} duplicates`,
      ).toBe(actual.length);

      for (const slug of actual) {
        seen.add(slug);
        await expect(
          page.locator(`#${slug} a[href="/components/${slug}"]`),
          `${slug} catalog link`,
        ).toHaveCount(1);
      }
    }
  }

  expect([...seen].sort()).toEqual(
    registryEntries.map((entry) => entry.slug).sort(),
  );
  expect(browserErrors.errorsFor("catalog-matrix")).toEqual([]);
});

test("catalog tabs remain usable without horizontal document overflow on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/components?category=text&material=adaptive");

  await page.locator('[role="tab"][data-tab-value="effects"]').click();
  await page.locator('[role="tab"][data-tab-value="adaptive"]').click();
  await expect(page.locator("[data-catalog-category]")).toHaveAttribute(
    "data-catalog-category",
    "effects",
  );
  expect(
    await page.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.clientWidth,
    ),
  ).toBeLessThanOrEqual(2);
});

test("one detail preview per category remains visible and bounded on mobile", async ({
  page,
}) => {
  test.setTimeout(120_000);
  await page.setViewportSize({ width: 390, height: 844 });
  const representatives = categories.map((category) => {
    const entry = registryEntries.find((candidate) => candidate.category === category);
    if (!entry) throw new Error(`Missing mobile representative for ${category}`);
    return entry;
  });

  for (const entry of representatives) {
    const response = await page.goto(`/components/${entry.slug}`, {
      waitUntil: "domcontentloaded",
    });
    expect(response?.status(), `${entry.slug} mobile response`).toBe(200);
    const host = page.locator(`[data-preview-slug="${entry.slug}"]`);
    await host.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect(host.locator("[data-preview-instance]")).toBeVisible();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth -
          document.documentElement.clientWidth,
      ),
      `${entry.slug} overflows the mobile document`,
    ).toBeLessThanOrEqual(2);
  }
});
