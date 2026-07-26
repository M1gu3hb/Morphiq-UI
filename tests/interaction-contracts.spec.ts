import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import {
  expect,
  test,
  type Locator,
  type Page,
} from "@playwright/test";
import {
  previewInteractionContracts,
  type PreviewAction,
  type PreviewInteractionContract,
  type PreviewModality,
} from "../src/registry/preview-contracts";

const ENTRY_DIRECTORY = join(process.cwd(), "src", "registry", "entries");
const POLICY_SOURCE = readFileSync(
  join(process.cwd(), "src", "registry", "preview-policy.ts"),
  "utf8",
);
const MODALITIES: readonly PreviewModality[] = [
  "mouse",
  "keyboard",
  "touch",
];
const INTERACTION_DEFAULT_CATEGORIES = new Set([
  "actions",
  "cards",
  "inputs",
  "media",
  "navigation",
]);
const contractEntries = Object.values(previewInteractionContracts).sort(
  (left, right) => left.slug.localeCompare(right.slug),
);
const contractBatches = Array.from(
  { length: Math.ceil(contractEntries.length / 12) },
  (_, index) => contractEntries.slice(index * 12, (index + 1) * 12),
);

function interactionSlugs() {
  const overrides = new Map<string, string>();
  const overridePattern =
    /^\s*(?:"([^"]+)"|([a-z][a-z0-9-]*)):\s*"(passive-loop|interaction|once-replay|static)",/gm;

  for (const match of POLICY_SOURCE.matchAll(overridePattern)) {
    const slug = match[1] ?? match[2];
    const behavior = match[3];
    if (slug && behavior) overrides.set(slug, behavior);
  }

  return readdirSync(ENTRY_DIRECTORY)
    .filter((name) => name.endsWith(".ts"))
    .map((name) => {
      const source = readFileSync(join(ENTRY_DIRECTORY, name), "utf8");
      const slug = source.match(/slug:\s*["']([^"']+)["']/)?.[1];
      const category = source.match(/category:\s*["']([^"']+)["']/)?.[1];
      if (!slug || !category) {
        throw new Error(`Invalid registry entry metadata in ${name}`);
      }
      const behavior =
        overrides.get(slug) ??
        (INTERACTION_DEFAULT_CATEGORIES.has(category)
          ? "interaction"
          : "static");
      return { behavior, slug };
    })
    .filter((entry) => entry.behavior === "interaction")
    .map((entry) => entry.slug)
    .sort();
}

function watchBrowserErrors(page: Page) {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") {
      errors.push(`console.error: ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    errors.push(`pageerror: ${error.stack ?? error.message}`);
  });
  return errors;
}

async function behaviorSnapshot(
  host: Locator,
  contract: PreviewInteractionContract,
) {
  return host.locator(contract.observable.selector).evaluateAll(
    (elements, properties) => {
      if (elements.length === 0) return { count: 0 };
      return {
        count: elements.length,
        nodes: elements.slice(0, 8).map((element) => {
          const candidates = [
            element,
            ...element.querySelectorAll<HTMLElement>("*"),
          ].slice(0, 60);
          return candidates.map((node) => {
            const style = getComputedStyle(node);
            const htmlNode = node as HTMLElement & {
              checked?: boolean;
              value?: string;
            };
            const rect = node.getBoundingClientRect();
            return {
              active: document.activeElement === node,
              attributes: Array.from(node.attributes)
                .filter(({ name }) =>
                  /^(aria-|data-|open$|style$|value$)/.test(name),
                )
                .map(({ name, value }) => [name, value])
                .sort(([left], [right]) => left.localeCompare(right)),
              checked: htmlNode.checked,
              rect: [
                Math.round(rect.x),
                Math.round(rect.y),
                Math.round(rect.width),
                Math.round(rect.height),
              ],
              scroll: [node.scrollLeft, node.scrollTop],
              styles: properties.map(
                (property) =>
                  style[property as keyof CSSStyleDeclaration]?.toString() ??
                  "",
              ),
              text: (
                (node instanceof HTMLElement ? node.innerText : "") ||
                node.textContent ||
                ""
              )
                .replace(/\s+/g, " ")
                .trim()
                .slice(0, 240),
              value: htmlNode.value,
            };
          });
        }),
      };
    },
    [...contract.observable.properties],
  );
}

function meaningfulAction(contract: PreviewInteractionContract) {
  const keyboardAction = contract.actions.keyboard;
  if (
    keyboardAction &&
    [
      "fill",
      "press",
      "select",
      "set-files",
    ].includes(keyboardAction.kind)
  ) {
    return keyboardAction;
  }
  return (
    contract.actions.mouse ??
    contract.actions.keyboard ??
    contract.actions.touch
  );
}

async function nextAnimationFrame(page: Page) {
  await page.evaluate(
    () =>
      new Promise<void>((resolve) => {
        window.requestAnimationFrame(() => resolve());
      }),
  );
}

async function executeAction(
  page: Page,
  host: Locator,
  contract: PreviewInteractionContract,
  action: PreviewAction,
) {
  const selector =
    "selector" in action && action.selector
      ? action.selector
      : contract.triggerSelector;
  const target = host.locator(selector).first();
  await expect(
    target,
    `${contract.slug} trigger ${selector} is absent`,
  ).toBeVisible();

  switch (action.kind) {
    case "activate": {
      await target.scrollIntoViewIfNeeded();
      const box = await target.boundingBox();
      expect(box, `${contract.slug} has no activation geometry`).not.toBeNull();
      if (!box) return undefined;
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await nextAnimationFrame(page);
      const during = await behaviorSnapshot(host, contract);
      await page.mouse.up();
      return during;
    }
    case "click":
      await target.click();
      return undefined;
    case "context-menu":
      await target.click({ button: "right" });
      return undefined;
    case "drag": {
      const box = await target.boundingBox();
      expect(box, `${contract.slug} has no drag geometry`).not.toBeNull();
      if (!box) return undefined;
      const y = box.y + box.height / 2;
      await page.mouse.move(box.x + box.width * 0.25, y);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width * 0.72, y, { steps: 4 });
      await page.mouse.up();
      return undefined;
    }
    case "fill":
      await target.fill(
        contract.slug === "input-otp" ? "7" : action.value,
      );
      return undefined;
    case "focus":
      await target.focus();
      await nextAnimationFrame(page);
      return undefined;
    case "hover":
      await target.hover();
      await nextAnimationFrame(page);
      return undefined;
    case "media-control":
      await target.click();
      return undefined;
    case "pointer-move": {
      const box = await target.boundingBox();
      expect(box, `${contract.slug} has no pointer geometry`).not.toBeNull();
      if (!box) return undefined;
      await page.mouse.move(box.x + 4, box.y + 4);
      await page.mouse.move(
        box.x + Math.max(6, box.width * 0.72),
        box.y + Math.max(6, box.height * 0.64),
        { steps: 3 },
      );
      await nextAnimationFrame(page);
      return undefined;
    }
    case "press":
      await target.focus();
      await target.press(action.key);
      return undefined;
    case "scroll":
      await target.evaluate((element) => {
        if (element.scrollHeight > element.clientHeight) {
          element.scrollTop = Math.min(
            element.scrollTop + Math.max(90, element.clientHeight * 0.55),
            element.scrollHeight - element.clientHeight,
          );
        } else {
          window.scrollBy(0, 120);
        }
      });
      await nextAnimationFrame(page);
      return undefined;
    case "select": {
      const options = await target
        .locator("option")
        .evaluateAll((nodes) =>
          nodes.map((node) => (node as HTMLOptionElement).value),
        );
      const current = await target.inputValue();
      const next =
        action.value ??
        options.find((value) => value !== current && value !== "") ??
        options.find((value) => value !== current);
      expect(
        next,
        `${contract.slug} has no alternate option`,
      ).not.toBeUndefined();
      if (next !== undefined) await target.selectOption(next);
      return undefined;
    }
    case "set-files":
      await target.setInputFiles({
        buffer: Buffer.from("Morphiq interaction audit"),
        mimeType: "text/plain",
        name: "interaction-audit.txt",
      });
      return undefined;
    case "tap":
      await target.click();
      return undefined;
  }
}

test.describe("declarative interaction contracts", () => {
  test("covers every interaction slug with an executable action or a documented modality exception", () => {
    const expectedSlugs = interactionSlugs();
    const contractSlugs = Object.keys(previewInteractionContracts).sort();

    expect(expectedSlugs).toHaveLength(108);
    expect(contractSlugs).toEqual(expectedSlugs);

    for (const slug of contractSlugs) {
      const contract = previewInteractionContracts[slug];
      expect(contract.slug).toBe(slug);
      expect(contract.triggerSelector.trim()).not.toBe("");
      expect(contract.observable.selector.trim()).not.toBe("");
      expect(contract.expectedAction.en.trim()).not.toBe("");
      expect(contract.expectedAction.es.trim()).not.toBe("");

      for (const modality of MODALITIES) {
        const action = contract.actions[modality];
        const exception = contract.automationExceptions?.[modality];
        expect(
          Boolean(action) !== Boolean(exception),
          `${slug} must declare exactly one ${modality} action or exception`,
        ).toBe(true);
        if (exception) expect(exception.trim().length).toBeGreaterThan(24);
      }
    }
  });

  test.describe("real trigger execution", () => {
    test.describe.configure({ mode: "serial", timeout: 240_000 });

    for (const [batchIndex, contracts] of contractBatches.entries()) {
      test(`batch ${batchIndex + 1} executes ${contracts.map(({ slug }) => slug).join(", ")}`, async ({
        page,
      }) => {
        const browserErrors = watchBrowserErrors(page);

        for (const contract of contracts) {
          const response = await page.goto(`/components/${contract.slug}`, {
            waitUntil: "domcontentloaded",
          });
          expect(
            response?.status(),
            `${contract.slug} did not respond 200`,
          ).toBe(200);

          const host = page.locator(
            `[data-preview-slug="${contract.slug}"]`,
          );
          await expect(host).toHaveAttribute("data-preview-mounted", "true");
          await expect(
            host.locator(contract.triggerSelector).first(),
            `${contract.slug} contract selector is absent`,
          ).toBeVisible();

          const action = meaningfulAction(contract);
          if (action) {
            const before = await behaviorSnapshot(host, contract);
            const during = await executeAction(
              page,
              host,
              contract,
              action,
            );
            const duringChanged =
              during !== undefined &&
              JSON.stringify(during) !== JSON.stringify(before);

            await expect
              .poll(
                async () =>
                  duringChanged ||
                  JSON.stringify(await behaviorSnapshot(host, contract)) !==
                    JSON.stringify(before),
                {
                  message: `${contract.slug} trigger was a visual and DOM no-op`,
                },
              )
              .toBe(true);
          } else {
            expect(
              MODALITIES.every(
                (modality) =>
                  Boolean(contract.automationExceptions?.[modality]),
              ),
              `${contract.slug} needs a documented exception for every modality`,
            ).toBe(true);
            await expect(
              host.locator(contract.observable.selector).first(),
            ).toBeVisible();
          }

          await page.keyboard.press("Escape");
          await page.evaluate(() =>
            window.scrollTo(0, document.documentElement.scrollHeight),
          );
          await expect(
            host,
            `${contract.slug} remained active outside the viewport`,
          ).toHaveAttribute("data-preview-mounted", "false");
        }

        expect(browserErrors).toEqual([]);
      });
    }
  });
});
