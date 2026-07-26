import { expect, test, type Page } from "@playwright/test";

type ResourceSnapshot = {
  eventListeners: Record<string, number>;
  intersectionDisconnects: number;
  intersectionObservers: number;
  intervals: number;
  resizeObservers: number;
  timeouts: number;
};

type AuditedWindow = Window &
  typeof globalThis & {
    __mqResourceAudit: {
      snapshot: () => ResourceSnapshot;
    };
  };

async function installResourceAudit(page: Page) {
  await page.addInitScript(() => {
    const intervalIds = new Set<number>();
    const timeoutIds = new Set<number>();
    const intersectionObservers = new Set<IntersectionObserver>();
    let intersectionDisconnects = 0;
    const resizeObservers = new Set<ResizeObserver>();
    const eventListeners = new Map<string, number>();

    const nativeSetInterval = window.setInterval.bind(window);
    const nativeClearInterval = window.clearInterval.bind(window);
    window.setInterval = ((handler: TimerHandler, timeout?: number, ...args: unknown[]) => {
      const id = nativeSetInterval(handler, timeout, ...args);
      intervalIds.add(id);
      return id;
    }) as typeof window.setInterval;
    window.clearInterval = ((id?: number) => {
      if (id !== undefined) intervalIds.delete(id);
      nativeClearInterval(id);
    }) as typeof window.clearInterval;

    const nativeSetTimeout = window.setTimeout.bind(window);
    const nativeClearTimeout = window.clearTimeout.bind(window);
    window.setTimeout = ((
      handler: TimerHandler,
      timeout?: number,
      ...args: unknown[]
    ) => {
      let id = 0;
      if (typeof handler === "function") {
        id = nativeSetTimeout(
          (...callbackArgs: unknown[]) => {
            timeoutIds.delete(id);
            handler(...callbackArgs);
          },
          timeout,
          ...args,
        );
      } else {
        id = nativeSetTimeout(handler, timeout, ...args);
      }
      timeoutIds.add(id);
      return id;
    }) as typeof window.setTimeout;
    window.clearTimeout = ((id?: number) => {
      if (id !== undefined) timeoutIds.delete(id);
      nativeClearTimeout(id);
    }) as typeof window.clearTimeout;

    const NativeIntersectionObserver = window.IntersectionObserver;
    window.IntersectionObserver = class TrackedIntersectionObserver extends NativeIntersectionObserver {
      constructor(
        callback: IntersectionObserverCallback,
        options?: IntersectionObserverInit,
      ) {
        super(callback, options);
        intersectionObservers.add(this);
      }

      override disconnect() {
        intersectionDisconnects += 1;
        intersectionObservers.delete(this);
        super.disconnect();
      }
    };

    const NativeResizeObserver = window.ResizeObserver;
    window.ResizeObserver = class TrackedResizeObserver extends NativeResizeObserver {
      constructor(callback: ResizeObserverCallback) {
        super(callback);
        resizeObservers.add(this);
      }

      override disconnect() {
        resizeObservers.delete(this);
        super.disconnect();
      }
    };

    const nativeAddEventListener = window.addEventListener.bind(window);
    const nativeRemoveEventListener = window.removeEventListener.bind(window);
    window.addEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | AddEventListenerOptions,
    ) => {
      eventListeners.set(type, (eventListeners.get(type) ?? 0) + 1);
      nativeAddEventListener(type, listener, options);
    }) as typeof window.addEventListener;
    window.removeEventListener = ((
      type: string,
      listener: EventListenerOrEventListenerObject,
      options?: boolean | EventListenerOptions,
    ) => {
      eventListeners.set(type, Math.max(0, (eventListeners.get(type) ?? 0) - 1));
      nativeRemoveEventListener(type, listener, options);
    }) as typeof window.removeEventListener;

    (window as AuditedWindow).__mqResourceAudit = {
      snapshot: () => ({
        eventListeners: Object.fromEntries(eventListeners),
        intersectionDisconnects,
        intersectionObservers: intersectionObservers.size,
        intervals: intervalIds.size,
        resizeObservers: resizeObservers.size,
        timeouts: timeoutIds.size,
      }),
    };
  });
}

async function snapshot(page: Page) {
  return page.evaluate(() =>
    (window as AuditedWindow).__mqResourceAudit.snapshot(),
  );
}

async function mountPreview(page: Page, slug: string) {
  await page.goto(`/components/${slug}`, { waitUntil: "domcontentloaded" });
  const host = page.locator(`[data-preview-slug="${slug}"]`);
  await host.evaluate((element) =>
    element.scrollIntoView({ block: "center" }),
  );
  await expect(host).toHaveAttribute("data-preview-mounted", "true");
  await expect(host.locator("[data-preview-instance]")).toBeVisible();
  return host;
}

async function unmountPreview(page: Page, slug: string) {
  const host = page.locator(`[data-preview-slug="${slug}"]`);
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  await expect(host).toHaveAttribute("data-preview-mounted", "false");
}

test("countdown timer clears its interval when its preview leaves the viewport", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "countdown-timer");
  const mounted = await snapshot(page);
  expect(mounted.intervals).toBeGreaterThan(0);

  await unmountPreview(page, "countdown-timer");
  await expect
    .poll(async () => (await snapshot(page)).intervals)
    .toBeLessThan(mounted.intervals);
});

test("scroll reveal disconnects its component observer on preview unmount", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "scroll-reveal");
  const mounted = await snapshot(page);
  expect(mounted.intersectionDisconnects).toBeGreaterThan(0);

  await unmountPreview(page, "scroll-reveal");
  await expect
    .poll(async () => (await snapshot(page)).intersectionDisconnects)
    .toBeGreaterThan(mounted.intersectionDisconnects);
});

test("animated beam disconnects ResizeObserver on preview unmount", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "animated-beam");
  const mounted = await snapshot(page);
  expect(mounted.resizeObservers).toBeGreaterThan(0);

  await unmountPreview(page, "animated-beam");
  await expect
    .poll(async () => (await snapshot(page)).resizeObservers)
    .toBeLessThan(mounted.resizeObservers);
});

test("parallax scroll removes window scroll and resize listeners on unmount", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "parallax-scroll");
  const mounted = await snapshot(page);
  expect(mounted.eventListeners.scroll).toBeGreaterThan(0);
  expect(mounted.eventListeners.resize).toBeGreaterThan(0);

  await unmountPreview(page, "parallax-scroll");
  await expect
    .poll(async () => (await snapshot(page)).eventListeners.scroll ?? 0)
    .toBeLessThan(mounted.eventListeners.scroll);
  await expect
    .poll(async () => (await snapshot(page)).eventListeners.resize ?? 0)
    .toBeLessThan(mounted.eventListeners.resize);
});

test("typewriter clears its scheduled timeout on preview unmount", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "typewriter-text");
  await expect
    .poll(async () => (await snapshot(page)).timeouts)
    .toBeGreaterThan(0);
  const mounted = await snapshot(page);

  await unmountPreview(page, "typewriter-text");
  await expect
    .poll(async () => (await snapshot(page)).timeouts)
    .toBeLessThan(mounted.timeouts);
});

test("word rotate clears its interval when its preview leaves the viewport", async ({
  page,
}) => {
  await installResourceAudit(page);
  await mountPreview(page, "word-rotate");
  await expect
    .poll(async () => (await snapshot(page)).intervals)
    .toBeGreaterThan(0);
  const mounted = await snapshot(page);

  await unmountPreview(page, "word-rotate");
  await expect
    .poll(async () => (await snapshot(page)).intervals)
    .toBeLessThan(mounted.intervals);
});
