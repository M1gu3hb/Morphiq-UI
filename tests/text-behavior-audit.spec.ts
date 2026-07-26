import {
  devices,
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";

type BrowserErrors = {
  console: string[];
  page: string[];
};

type InteractiveTextContract = {
  hint: RegExp;
  slug: string;
  styleProperties: readonly string[];
};

const INTERACTIVE_TEXT: readonly InteractiveTextContract[] = [
  {
    hint: /hover, focus, or touch.*underline|subrayado.*cursor, foco.*toque/i,
    slug: "animated-underline",
    styleProperties: ["scale"],
  },
  {
    hint: /hover, focus, or touch.*letters|letras.*cursor, foco.*toque/i,
    slug: "letter-swap",
    styleProperties: ["translate"],
  },
  {
    hint: /hover, focus, or touch.*weight|peso.*cursor, foco.*toque/i,
    slug: "morph-weight-text",
    styleProperties: ["fontVariationSettings"],
  },
  {
    hint: /hover, focus, or touch.*roll|rodar.*cursor, foco.*toque/i,
    slug: "rolling-text",
    styleProperties: ["transform"],
  },
  {
    hint: /hover, focus, or touch.*perspective|perspectiva.*cursor, foco.*toque/i,
    slug: "text-3d",
    styleProperties: ["transform"],
  },
] as const;

const ONCE_REPLAY_TEXT = [
  "blur-in-text",
  "bounce-text",
  "count-up",
  "split-reveal-text",
  "text-highlight",
  "text-reveal",
  "text-scramble",
] as const;

const LOOP_TEXT = [
  "aurora-text",
  "circular-text",
  "glitch-text",
  "gradient-text",
  "neon-text",
  "shiny-text",
  "sparkles-text",
  "typewriter-text",
  "wave-text",
  "word-rotate",
] as const;

const ALL_TEXT = [
  "animated-underline",
  "aurora-text",
  "blur-in-text",
  "bounce-text",
  "circular-text",
  "count-up",
  "glitch-text",
  "gradient-text",
  "letter-swap",
  "morph-weight-text",
  "neon-text",
  "rolling-text",
  "shiny-text",
  "sparkles-text",
  "split-reveal-text",
  "text-3d",
  "text-highlight",
  "text-reveal",
  "text-scramble",
  "typewriter-text",
  "wave-text",
  "word-rotate",
] as const;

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

async function styleSnapshot(
  target: Locator,
  properties: readonly string[],
) {
  return target.evaluate(
    (element, requestedProperties) => {
      const nodes = [element, ...element.querySelectorAll<HTMLElement>("*")];
      return nodes.map((node) => {
        const style = getComputedStyle(node);
        return requestedProperties.map(
          (property) =>
            style[property as keyof CSSStyleDeclaration]?.toString() ?? "",
        );
      });
    },
    [...properties],
  );
}

async function visualSnapshot(host: Locator) {
  return host.evaluate((element) => {
    const nodes = [
      element,
      ...element.querySelectorAll<HTMLElement>("*"),
    ].slice(0, 90);
    return nodes.map((node) => {
      const style = getComputedStyle(node);
      const rect = node.getBoundingClientRect();
      return {
        clipPath: style.clipPath,
        filter: style.filter,
        fontVariationSettings: style.fontVariationSettings,
        opacity: style.opacity,
        position: style.backgroundPosition,
        rect: [
          Math.round(rect.x),
          Math.round(rect.y),
          Math.round(rect.width),
          Math.round(rect.height),
        ],
        scale: style.scale,
        text: (
          (node instanceof HTMLElement ? node.innerText : "") ||
          node.textContent ||
          ""
        )
          .replace(/\s+/g, " ")
          .trim()
          .slice(0, 180),
        transform: style.transform,
        translate: style.translate,
      };
    });
  });
}

async function runningAnimations(host: Locator) {
  return host.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === "running")
      .map((animation) => ({
        currentTime:
          typeof animation.currentTime === "number"
            ? Math.round(animation.currentTime)
            : null,
        infinite:
          animation.effect?.getComputedTiming().iterations === Infinity,
      })),
  );
}

async function loopSignal(host: Locator, slug: string) {
  if (slug !== "glitch-text") return visualSnapshot(host);

  return host.evaluate((element) =>
    element
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === "running")
      .map((animation) => {
        const effect = animation.effect;
        const keyframes =
          effect instanceof KeyframeEffect
            ? effect.getKeyframes().map((frame) => ({
                clipPath: frame.clipPath?.toString() ?? "",
                transform: frame.transform?.toString() ?? "",
              }))
            : [];
        return {
          currentTime:
            typeof animation.currentTime === "number"
              ? Math.round(animation.currentTime)
              : null,
          keyframes,
        };
      }),
  );
}

async function glitchHasVisualKeyframes(host: Locator) {
  return host.evaluate((element) =>
    element.getAnimations({ subtree: true }).some((animation) => {
      const effect = animation.effect;
      if (!(effect instanceof KeyframeEffect)) return false;
      const frames = effect.getKeyframes().map((frame) =>
        JSON.stringify({
          clipPath: frame.clipPath?.toString() ?? "",
          transform: frame.transform?.toString() ?? "",
        }),
      );
      return new Set(frames).size > 1;
    }),
  );
}

test.describe("Text interaction behavior contracts", () => {
  test.describe.configure({ mode: "serial" });

  for (const contract of INTERACTIVE_TEXT) {
    test(`${contract.slug} responds to mouse and keyboard and documents the exact action`, async ({
      page,
    }) => {
      const errors = watchBrowserErrors(page);
      await page.goto(`/components/${contract.slug}`);

      const host = page.locator(`[data-preview-slug="${contract.slug}"]`);
      const target = host.locator('[tabindex="0"]').first();
      await expect(target, `${contract.slug} needs a real keyboard target`).toBeVisible();
      await expect(
        page.locator("[data-preview-interaction-hint]"),
        `${contract.slug} needs a behavior-specific hint`,
      ).toContainText(contract.hint);

      const resting = await styleSnapshot(target, contract.styleProperties);
      await target.hover();
      await expect
        .poll(() => styleSnapshot(target, contract.styleProperties))
        .not.toEqual(resting);

      await page.mouse.move(0, 0);
      await target.focus();
      await expect
        .poll(() => styleSnapshot(target, contract.styleProperties))
        .not.toEqual(resting);

      if (contract.slug === "morph-weight-text") {
        expect(
          await page.evaluate(() =>
            document.fonts.check('48px "Manrope Variable"'),
          ),
          "Manrope Variable must be loaded before the weight axis is audited",
        ).toBe(true);
      }

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload({ waitUntil: "domcontentloaded" });
      const reducedHost = page.locator(
        `[data-preview-slug="${contract.slug}"]`,
      );
      await expect(reducedHost.locator('[tabindex="0"]').first()).toBeVisible();
      await expect
        .poll(() => runningAnimations(reducedHost))
        .toEqual([]);

      expectNoBrowserErrors(errors);
    });
  }

  test("all five interactive Text previews expose a visible touch response", async ({
    browser,
  }, testInfo) => {
    const context = await browser.newContext({
      ...devices["Pixel 7"],
      baseURL: String(testInfo.project.use.baseURL),
    });
    const page = await context.newPage();
    const errors = watchBrowserErrors(page);

    for (const contract of INTERACTIVE_TEXT) {
      await page.goto(`/components/${contract.slug}`);
      const target = page
        .locator(`[data-preview-slug="${contract.slug}"]`)
        .locator('[tabindex="0"]')
        .first();
      await expect(target).toBeVisible();
      await target.tap();
      await expect
        .poll(() =>
          target.evaluate((element) =>
            element
              .getAnimations({ subtree: true })
              .some((animation) => animation.playState === "running"),
          ),
        )
        .toBe(true);
    }

    expectNoBrowserErrors(errors);
    await context.close();
  });

  test("Animated Underline entrance variant gains once/replay behavior", async ({
    page,
  }) => {
    await page.goto("/components/animated-underline");
    const host = page.locator(
      '[data-preview-slug="animated-underline"]',
    );
    await page.getByRole("button", { name: /^entrance$/i }).click();
    await expect(host).toHaveAttribute(
      "data-preview-behavior",
      "once-replay",
    );
    await expect(
      page.getByRole("button", {
        name: /replay preview|repetir vista previa/i,
      }),
    ).toBeVisible();
  });
});

test.describe("Text once/replay behavior contracts", () => {
  test.describe.configure({ mode: "serial" });

  test("all seven remain unmounted before their catalog cards enter the viewport", async ({
    page,
  }) => {
    await page.goto("/components");
    for (const slug of ONCE_REPLAY_TEXT) {
      await expect(
        page.locator(`[data-preview-slug="${slug}"]`),
        `${slug} started outside the viewport`,
      ).toHaveAttribute("data-preview-mounted", "false");
    }
  });

  for (const slug of ONCE_REPLAY_TEXT) {
    test(`${slug} changes visually, finishes, and Replay restarts the real effect`, async ({
      page,
    }) => {
      const errors = watchBrowserErrors(page);
      await page.goto(`/components/${slug}`, {
        waitUntil: "domcontentloaded",
      });
      const host = page.locator(`[data-preview-slug="${slug}"]`);
      await expect(host).toHaveAttribute(
        "data-preview-behavior",
        "once-replay",
      );

      const initial = await visualSnapshot(host);
      await expect
        .poll(
          async () =>
            JSON.stringify(await visualSnapshot(host)) !==
            JSON.stringify(initial),
          { message: `${slug} never left its initial visual state` },
        )
        .toBe(true);

      if (slug === "text-scramble") {
        await expect(host.locator("[data-resolved]")).toHaveAttribute(
          "data-resolved",
          "true",
        );
      } else if (slug === "count-up") {
        await expect
          .poll(() =>
            host
              .locator('[aria-hidden="true"]')
              .evaluateAll((nodes) =>
                nodes
                  .filter((node) => {
                    const style = getComputedStyle(node);
                    return (
                      style.display !== "none" &&
                      style.visibility !== "hidden"
                    );
                  })
                  .map((node) => node.textContent ?? "")
                  .join(" "),
              ),
          )
          .toContain("12,840+");
      } else {
        await expect
          .poll(() => runningAnimations(host))
          .toEqual([]);
      }

      const finalState = await visualSnapshot(host);
      const keyBeforeReplay = await host.getAttribute("data-preview-key");
      const replay = page.getByRole("button", {
        name: /replay preview|repetir vista previa/i,
      });
      await replay.click();
      await expect
        .poll(() => host.getAttribute("data-preview-key"))
        .not.toBe(keyBeforeReplay);
      await expect
        .poll(
          async () =>
            JSON.stringify(await visualSnapshot(host)) !==
            JSON.stringify(finalState),
          { message: `${slug} Replay remounted but did not restart the visual` },
        )
        .toBe(true);

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload({ waitUntil: "domcontentloaded" });
      const reducedHost = page.locator(
        `[data-preview-slug="${slug}"]`,
      );
      await expect(reducedHost.locator("[data-preview-instance]")).toBeVisible();
      await expect
        .poll(() => runningAnimations(reducedHost))
        .toEqual([]);

      expectNoBrowserErrors(errors);
    });
  }
});

test.describe("Text loop behavior contracts", () => {
  test.describe.configure({ mode: "serial" });

  for (const slug of LOOP_TEXT) {
    test(`${slug} moves in view, stops outside, restarts, replays, and stabilizes for reduced motion`, async ({
      page,
    }) => {
      const errors = watchBrowserErrors(page);
      await page.goto(`/components/${slug}`, {
        waitUntil: "domcontentloaded",
      });
      const host = page.locator(`[data-preview-slug="${slug}"]`);
      await expect(host).toHaveAttribute(
        "data-preview-behavior",
        "passive-loop",
      );
      const firstCycle = Number(
        await host.getAttribute("data-preview-cycle"),
      );
      const initial = await loopSignal(host, slug);
      if (slug === "glitch-text") {
        expect(
          await glitchHasVisualKeyframes(host),
          "glitch-text needs keyframes with a real visual delta",
        ).toBe(true);
      }
      await expect
        .poll(
          async () =>
            JSON.stringify(await loopSignal(host, slug)) !==
            JSON.stringify(initial),
          { message: `${slug} had no perceptible running change` },
        )
        .toBe(true);

      const keyBeforeReplay = await host.getAttribute("data-preview-key");
      const phaseBeforeReplay = await loopSignal(host, slug);
      await page
        .getByRole("button", {
          name: /replay preview|repetir vista previa/i,
        })
        .click();
      await expect
        .poll(() => host.getAttribute("data-preview-key"))
        .not.toBe(keyBeforeReplay);
      await expect
        .poll(
          async () =>
            JSON.stringify(await loopSignal(host, slug)) !==
            JSON.stringify(phaseBeforeReplay),
          { message: `${slug} Replay did not reset its visual phase` },
        )
        .toBe(true);

      await page.evaluate(() =>
        window.scrollTo(0, document.documentElement.scrollHeight),
      );
      await expect(host).toHaveAttribute("data-preview-mounted", "false");
      await expect(host).toHaveAttribute("data-preview-playing", "false");

      await host.evaluate((element) =>
        element.scrollIntoView({ block: "center" }),
      );
      await expect(host).toHaveAttribute("data-preview-mounted", "true");
      await expect
        .poll(async () => Number(await host.getAttribute("data-preview-cycle")))
        .toBeGreaterThan(firstCycle);
      const reentry = await loopSignal(host, slug);
      await expect
        .poll(
          async () =>
            JSON.stringify(await loopSignal(host, slug)) !==
            JSON.stringify(reentry),
          { message: `${slug} did not resume after viewport re-entry` },
        )
        .toBe(true);

      await page.emulateMedia({ reducedMotion: "reduce" });
      await page.reload({ waitUntil: "domcontentloaded" });
      const reducedHost = page.locator(
        `[data-preview-slug="${slug}"]`,
      );
      await expect(reducedHost.locator("[data-preview-instance]")).toBeVisible();
      await expect(reducedHost).toHaveAttribute(
        "data-preview-playing",
        "false",
      );
      await expect
        .poll(() => runningAnimations(reducedHost))
        .toEqual([]);

      expectNoBrowserErrors(errors);
    });
  }

  test("catalog and detail expose a behavior-specific hint for all 22 Text components", async ({
    page,
  }) => {
    await page.goto("/components");
    await expect(
      page.locator("[data-preview-interaction-hint]"),
    ).toHaveCount(22);

    for (const slug of ALL_TEXT) {
      const card = page.locator(`#${slug}`);
      await expect(card.locator("[data-preview-interaction-hint]")).not.toBeEmpty();
    }
  });
});
