import { expect, test, type Page } from "@playwright/test";

type BrowserErrors = {
  console: string[];
  page: string[];
};

function watchBrowserErrors(page: Page): BrowserErrors {
  const errors: BrowserErrors = { console: [], page: [] };

  page.on("console", (message) => {
    if (message.type() === "error") errors.console.push(message.text());
  });
  page.on("pageerror", (error) => {
    errors.page.push(error.stack ?? error.message);
  });

  return errors;
}

function expectNoBrowserErrors(errors: BrowserErrors) {
  expect(errors.console, "The page emitted console.error").toEqual([]);
  expect(errors.page, "The page emitted an uncaught pageerror").toEqual([]);
}

test.describe("preview orchestration and catalog hierarchy", () => {
  test("filters by family first and material second with keyboard-operable tabs", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components");

    const familyTabs = page.getByRole("tablist", {
      name: /component family|familia de componentes/i,
    });
    const materialTabs = page.getByRole("tablist", {
      name: /preview material|material de vista previa/i,
    });

    await expect(familyTabs).toBeVisible();
    await expect(materialTabs).toBeVisible();
    await expect(materialTabs.getByRole("tab")).toHaveCount(4);
    await expect(page.locator("[data-catalog-category]")).toHaveAttribute(
      "data-catalog-category",
      "text",
    );
    await expect(page.locator("[data-catalog-material]")).toHaveAttribute(
      "data-catalog-material",
      "adaptive",
    );
    await expect(page.locator("[data-catalog-count]")).toHaveAttribute(
      "data-catalog-count",
      "22",
    );

    await familyTabs.getByRole("tab", { name: /backgrounds|fondos/i }).click();
    await expect(page.locator("[data-catalog-category]")).toHaveAttribute(
      "data-catalog-category",
      "backgrounds",
    );
    await expect(page.locator("[data-catalog-count]")).toHaveAttribute(
      "data-catalog-count",
      "22",
    );

    await materialTabs.getByRole("tab", { name: /clay|arcilla/i }).click();
    await expect(page.locator("[data-catalog-count]")).toHaveAttribute(
      "data-catalog-count",
      "0",
    );
    await expect(
      page.getByText(/no components match|ningún componente coincide/i),
    ).toBeVisible();

    await materialTabs.getByRole("tab", { name: /adaptive|adaptativo/i }).click();
    const textTab = familyTabs.getByRole("tab", { name: /^text|^texto/i });
    await textTab.focus();
    await textTab.press("End");
    await expect(familyTabs.getByRole("tab", { name: /^data|^datos/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await familyTabs.getByRole("tab", { name: /^data|^datos/i }).press("ArrowLeft");
    await expect(
      familyTabs.getByRole("tab", { name: /^blocks|^bloques/i }),
    ).toHaveAttribute("aria-selected", "true");

    expectNoBrowserErrors(errors);
  });

  test("keeps a passive loop dormant offscreen, runs it in view, and restarts on re-entry", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components");

    const host = page.locator('[data-preview-slug="wave-text"]');
    await expect(host).toHaveAttribute("data-preview-behavior", "passive-loop");
    await expect(host).toHaveAttribute("data-preview-mounted", "false");
    await expect(host).toHaveAttribute("data-preview-playing", "false");

    await host.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    await expect(host).toHaveAttribute("data-preview-visible", "true");
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect(host).toHaveAttribute("data-preview-playing", "true");
    const firstCycle = Number(await host.getAttribute("data-preview-cycle"));

    await expect
      .poll(() =>
        host.evaluate((element) =>
          element
            .getAnimations({ subtree: true })
            .some(
              (animation) =>
                animation.playState === "running" &&
                animation.effect?.getComputedTiming().iterations === Infinity,
            ),
        ),
      )
      .toBe(true);

    await page
      .locator("main h1")
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await expect(host).toHaveAttribute("data-preview-visible", "false");
    await expect(host).toHaveAttribute("data-preview-mounted", "false");
    await expect(host).toHaveAttribute("data-preview-playing", "false");

    await host.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect
      .poll(async () => Number(await host.getAttribute("data-preview-cycle")))
      .toBeGreaterThan(firstCycle);

    expectNoBrowserErrors(errors);
  });

  test("starts a once-only preview on entry and exposes deterministic replay on detail", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components");

    const catalogHost = page.locator('[data-preview-slug="text-reveal"]');
    await expect(catalogHost).toHaveAttribute("data-preview-behavior", "once-replay");
    await expect(catalogHost).toHaveAttribute("data-preview-mounted", "false");
    await expect
      .poll(async () => {
        await catalogHost.evaluate((element) =>
          element.scrollIntoView({ block: "center" }),
        );
        return catalogHost.getAttribute("data-preview-mounted");
      })
      .toBe("true");
    await expect(catalogHost).toHaveAttribute("data-preview-playing", "true");

    await page.goto("/components/text-reveal");
    const detailHost = page.locator('[data-preview-slug="text-reveal"]');
    await expect(detailHost).toHaveAttribute("data-preview-mounted", "true");
    const beforeReplay = await detailHost.getAttribute("data-preview-key");
    const replay = page.getByRole("button", {
      name: /replay preview|repetir vista previa/i,
    });
    await expect(replay).toBeVisible();
    await replay.click();
    await expect
      .poll(() => detailHost.getAttribute("data-preview-key"))
      .not.toBe(beforeReplay);

    expectNoBrowserErrors(errors);
  });

  test("preserves real interaction while visible and deactivates it outside the viewport", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components");
    await page
      .getByRole("tablist", { name: /component family|familia de componentes/i })
      .getByRole("tab", { name: /effects|efectos/i })
      .click();

    const host = page.locator('[data-preview-slug="ripple-effect"]');
    await expect(host).toHaveAttribute("data-preview-behavior", "interaction");
    await host.evaluate((element) =>
      element.scrollIntoView({ block: "center" }),
    );
    await expect(host).toHaveAttribute("data-preview-active", "true");
    await expect(host).toHaveAttribute("data-preview-playing", "false");

    const surface = host.locator("[data-ripple-count]");
    await expect(surface).toHaveAttribute("data-ripple-count", "0");
    await surface.click({ position: { x: 20, y: 20 } });
    await expect
      .poll(async () => Number(await surface.getAttribute("data-ripple-count")))
      .toBeGreaterThan(0);

    await page
      .locator("main h1")
      .evaluate((element) => element.scrollIntoView({ block: "center" }));
    await expect(host).toHaveAttribute("data-preview-active", "false");
    await expect(host).toHaveAttribute("data-preview-mounted", "false");

    expectNoBrowserErrors(errors);
  });

  test("keeps catalog selection in history and repairs an unsupported material on family change", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components?category=actions&material=clay");

    const catalog = page.locator("[data-catalog-category]");
    const familyTabs = page.getByRole("tablist", {
      name: /component family|familia de componentes/i,
    });

    await expect(catalog).toHaveAttribute("data-catalog-category", "actions");
    await expect(catalog).toHaveAttribute("data-catalog-material", "clay");

    await familyTabs.getByRole("tab", { name: /^text|^texto/i }).click();
    await expect(catalog).toHaveAttribute("data-catalog-category", "text");
    await expect(catalog).toHaveAttribute("data-catalog-material", "adaptive");
    await expect(page).toHaveURL(/category=text&material=adaptive/);

    await page.goBack();
    await expect(catalog).toHaveAttribute("data-catalog-category", "actions");
    await expect(catalog).toHaveAttribute("data-catalog-material", "clay");

    expectNoBrowserErrors(errors);
  });

  test("keeps detail content usable when IntersectionObserver is unavailable", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.addInitScript(() => {
      Object.defineProperty(window, "IntersectionObserver", {
        configurable: true,
        value: undefined,
      });
    });
    await page.goto("/components/button");

    const host = page.locator('[data-preview-slug="button"]');
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect(host.locator("[data-preview-instance]")).toBeVisible();

    expectNoBrowserErrors(errors);
  });

  test("keeps a very tall preview mounted while a meaningful area remains visible", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.addInitScript(() => {
      class TallPreviewObserver {
        readonly root = null;
        readonly rootMargin = "0px";
        readonly thresholds = [0, 0.2];

        constructor(private callback: IntersectionObserverCallback) {}

        disconnect() {}

        observe(target: Element) {
          const firstBounds = DOMRectReadOnly.fromRect({
            height: 280,
            width: 800,
          });
          const firstIntersection = DOMRectReadOnly.fromRect({
            height: 200,
            width: 800,
          });
          window.queueMicrotask(() => {
            this.callback(
              [
                {
                  boundingClientRect: firstBounds,
                  intersectionRatio: 0.5,
                  intersectionRect: firstIntersection,
                  isIntersecting: true,
                  rootBounds: null,
                  target,
                  time: performance.now(),
                },
              ],
              this as unknown as IntersectionObserver,
            );
          });

          window.setTimeout(() => {
            const tallBounds = DOMRectReadOnly.fromRect({
              height: 2_000,
              width: 800,
            });
            const tallIntersection = DOMRectReadOnly.fromRect({
              height: 300,
              width: 800,
            });
            this.callback(
              [
                {
                  boundingClientRect: tallBounds,
                  intersectionRatio: 0.15,
                  intersectionRect: tallIntersection,
                  isIntersecting: true,
                  rootBounds: null,
                  target,
                  time: performance.now(),
                },
              ],
              this as unknown as IntersectionObserver,
            );
            document.documentElement.dataset.tallPreviewEntry = "delivered";
          }, 50);
        }

        takeRecords() {
          return [];
        }

        unobserve() {}
      }

      Object.defineProperty(window, "IntersectionObserver", {
        configurable: true,
        value: TallPreviewObserver,
      });
    });
    await page.goto("/components/result-state");

    const host = page.locator('[data-preview-slug="result-state"]');
    await expect(page.locator("html")).toHaveAttribute(
      "data-tall-preview-entry",
      "delivered",
    );
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect(host.locator("[data-preview-instance]")).toBeVisible();

    expectNoBrowserErrors(errors);
  });

  test("remounts the detail preview cleanly when its material changes", async ({ page }) => {
    const errors = watchBrowserErrors(page);
    await page.goto("/components/button");

    const host = page.locator('[data-preview-slug="button"]');
    await expect(host).toHaveAttribute("data-preview-material", "clay");
    const clayKey = await host.getAttribute("data-preview-key");

    await page.getByRole("button", { name: /^glass$/i }).click();
    await expect(host).toHaveAttribute("data-preview-material", "glass");
    await expect.poll(() => host.getAttribute("data-preview-key")).not.toBe(clayKey);

    expectNoBrowserErrors(errors);
  });

  test("keeps final content legible and autonomous playback stopped with reduced motion", async ({
    page,
  }) => {
    const errors = watchBrowserErrors(page);
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.goto("/components/wave-text");

    const host = page.locator('[data-preview-slug="wave-text"]');
    await expect(host).toHaveAttribute("data-preview-mounted", "true");
    await expect(host).toHaveAttribute("data-preview-playing", "false");
    await expect(host.getByLabel("Make waves")).toBeVisible();
    await expect
      .poll(() =>
        host.evaluate(
          (element) =>
            element
              .getAnimations({ subtree: true })
              .filter((animation) => animation.playState === "running").length,
        ),
      )
      .toBe(0);

    expectNoBrowserErrors(errors);
  });
});
