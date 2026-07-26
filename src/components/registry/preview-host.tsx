"use client";

import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type ComponentProps,
} from "react";
import type { StyleSlug } from "@/lib/component-data";
import type {
  PreviewComponent,
  PreviewState,
  RegistryCategory,
} from "@/registry/schema";
import type { PreviewBehavior } from "@/registry/preview-policy";

type PreviewHostProps = {
  behavior: PreviewBehavior;
  category: RegistryCategory;
  material: StyleSlug;
  Preview: PreviewComponent;
  replayToken?: number;
  size: string;
  slug: string;
  state: PreviewState;
  variant: string;
};

const PREVIEW_VISIBILITY_RATIO = 0.2;
const TALL_PREVIEW_VISIBLE_CAP = 160;
const PREVIEW_THRESHOLDS = Array.from(
  { length: 21 },
  (_, index) => index / 100,
);

function hasMeaningfulVisibleArea(entry: IntersectionObserverEntry) {
  const requiredVisibleHeight = Math.min(
    entry.boundingClientRect.height * PREVIEW_VISIBILITY_RATIO,
    TALL_PREVIEW_VISIBLE_CAP,
  );
  return (
    entry.isIntersecting &&
    entry.intersectionRect.height >= requiredVisibleHeight
  );
}

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncPreference = () => setReduced(media.matches);

    syncPreference();
    media.addEventListener("change", syncPreference);
    return () => media.removeEventListener("change", syncPreference);
  }, []);

  return reduced;
}

/**
 * Viewport-aware execution boundary for every registry preview.
 *
 * Children are not mounted before the host intersects the viewport and are
 * unmounted on exit. That single boundary cleans up component-owned effects,
 * timers, observers and animation frames without coupling distributable source
 * files to documentation concerns.
 */
export function PreviewHost({
  behavior,
  category,
  material,
  Preview,
  replayToken = 0,
  size,
  slug,
  state,
  variant,
}: PreviewHostProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const visibleRef = useRef(false);
  const [visible, setVisible] = useState(false);
  const [cycle, setCycle] = useState(0);
  const reducedMotion = useReducedMotion();

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;

    if (typeof window.IntersectionObserver !== "function") {
      let cancelled = false;
      window.queueMicrotask(() => {
        if (cancelled) return;
        visibleRef.current = true;
        setVisible(true);
        setCycle((current) => current + 1);
      });
      return () => {
        cancelled = true;
      };
    }

    const observer = new IntersectionObserver(
      ([entry]) => {
        const nextVisible = hasMeaningfulVisibleArea(entry);
        if (visibleRef.current === nextVisible) return;

        visibleRef.current = nextVisible;
        setVisible(nextVisible);
        if (nextVisible) setCycle((current) => current + 1);
      },
      { rootMargin: "0px", threshold: PREVIEW_THRESHOLDS },
    );

    observer.observe(host);
    return () => observer.disconnect();
  }, []);

  const mounted = visible;
  const active = mounted && visible;
  const autonomous =
    behavior === "passive-loop" || behavior === "once-replay";
  const playing = active && autonomous && !reducedMotion;
  const previewKey = useMemo(
    () =>
      [
        slug,
        category,
        material,
        variant,
        size,
        state,
        cycle,
        replayToken,
      ].join(":"),
    [category, cycle, material, replayToken, size, slug, state, variant],
  );

  return (
    <div
      className="grid min-h-[280px] w-full place-items-center"
      data-preview-active={String(active)}
      data-preview-behavior={behavior}
      data-preview-category={category}
      data-preview-cycle={cycle}
      data-preview-key={previewKey}
      data-preview-material={material}
      data-preview-mounted={String(mounted)}
      data-preview-playing={String(playing)}
      data-preview-reduced-motion={String(reducedMotion)}
      data-preview-slug={slug}
      data-preview-visible={String(visible)}
      ref={hostRef}
    >
      {mounted ? (
        <div
          className="grid w-full place-items-center"
          data-preview-instance=""
          key={previewKey}
        >
          <Preview
            material={material}
            size={size}
            state={state}
            variant={variant}
          />
        </div>
      ) : (
        <div aria-hidden="true" className="min-h-[1px] w-full" />
      )}
    </div>
  );
}

export type PreviewHostComponentProps = ComponentProps<typeof PreviewHost>;
