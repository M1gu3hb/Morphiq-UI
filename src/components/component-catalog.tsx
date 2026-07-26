"use client";

import {
  useMemo,
  useRef,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { ArrowUpRight } from "lucide-react";
import { PreviewHost } from "@/components/registry/preview-host";
import type { StyleSlug } from "@/lib/component-data";
import { tr, type Locale } from "@/lib/i18n";
import { registry } from "@/registry";
import {
  assertPreviewPolicies,
  getPreviewBehavior,
} from "@/registry/preview-policy";
import { getPreviewGuide } from "@/registry/preview-contracts";
import type { RegistryCategory } from "@/registry/schema";

const CATEGORY_ORDER: readonly RegistryCategory[] = [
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
];

const MATERIAL_ORDER: readonly StyleSlug[] = [
  "clay",
  "glass",
  "skeuo",
  "adaptive",
];

assertPreviewPolicies(registry);

function categoryLabel(category: RegistryCategory, locale: Locale) {
  const labels: Record<RegistryCategory, [string, string]> = {
    text: ["Text", "Texto"],
    backgrounds: ["Backgrounds", "Fondos"],
    effects: ["Effects", "Efectos"],
    cards: ["Cards", "Tarjetas"],
    actions: ["Actions", "Acciones"],
    inputs: ["Inputs", "Entradas"],
    navigation: ["Navigation", "Navegación"],
    feedback: ["Feedback", "Estados"],
    media: ["Media", "Multimedia"],
    blocks: ["Blocks", "Bloques"],
    data: ["Data", "Datos"],
  };
  return tr(locale, ...labels[category]);
}

function materialLabel(material: StyleSlug, locale: Locale) {
  const labels: Record<StyleSlug, [string, string]> = {
    clay: ["Clay", "Arcilla"],
    glass: ["Glass", "Vidrio"],
    skeuo: ["Skeuomorphic", "Esqueuomórfico"],
    adaptive: ["Adaptive", "Adaptativo"],
  };
  return tr(locale, ...labels[material]);
}

type CatalogTabsProps<Value extends string> = {
  ariaLabel: string;
  children: (item: Value, selected: boolean) => ReactNode;
  items: readonly Value[];
  onChange: (value: Value) => void;
  panelId: string;
  value: Value;
};

function CatalogTabs<Value extends string>({
  ariaLabel,
  children,
  items,
  onChange,
  panelId,
  value,
}: CatalogTabsProps<Value>) {
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);

  function selectFromKeyboard(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | undefined;

    if (event.key === "ArrowRight" || event.key === "ArrowDown") {
      nextIndex = (index + 1) % items.length;
    } else if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
      nextIndex = (index - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    if (nextIndex === undefined) return;
    event.preventDefault();
    const nextValue = items[nextIndex];
    onChange(nextValue);
    tabs.current[nextIndex]?.focus();
  }

  return (
    <div
      aria-label={ariaLabel}
      className="filter-pills"
      role="tablist"
    >
      {items.map((item, index) => {
        const selected = item === value;
        return (
          <button
            aria-controls={panelId}
            aria-selected={selected}
            className={`filter-pill ${selected ? "filter-pill-active" : ""}`}
            data-tab-value={item}
            key={item}
            onClick={() => onChange(item)}
            onKeyDown={(event) => selectFromKeyboard(event, index)}
            ref={(element) => {
              tabs.current[index] = element;
            }}
            role="tab"
            tabIndex={selected ? 0 : -1}
            type="button"
          >
            {children(item, selected)}
          </button>
        );
      })}
    </div>
  );
}

/**
 * Registry catalog organized by component family first and material second.
 *
 * Preview execution is delegated to PreviewHost, keeping documentation
 * lifecycle policy outside the distributable components.
 */
export function ComponentCatalog({ locale }: { locale: Locale }) {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const t = (english: string, spanish: string) =>
    tr(locale, english, spanish);

  const categoryParam = searchParams.get("category");
  const category: RegistryCategory = CATEGORY_ORDER.includes(
    categoryParam as RegistryCategory,
  )
    ? (categoryParam as RegistryCategory)
    : "text";
  const materialParam = searchParams.get("material");
  const material = MATERIAL_ORDER.includes(materialParam as StyleSlug)
    ? (materialParam as StyleSlug)
    : "adaptive";

  function updateSelection(
    nextCategory: RegistryCategory,
    nextMaterial: StyleSlug,
  ) {
    const params = new URLSearchParams(searchParams.toString());
    params.set("category", nextCategory);
    params.set("material", nextMaterial);
    window.history.pushState(null, "", `${pathname}?${params.toString()}`);
  }

  function selectCategory(nextCategory: RegistryCategory) {
    const nextMaterial = registry.some(
      (entry) =>
        entry.category === nextCategory && entry.materials.includes(material),
    )
      ? material
      : "adaptive";
    updateSelection(nextCategory, nextMaterial);
  }

  function selectMaterial(nextMaterial: StyleSlug) {
    updateSelection(category, nextMaterial);
  }

  const categoryCounts = useMemo(
    () =>
      new Map(
        CATEGORY_ORDER.map((value) => [
          value,
          registry.filter((entry) => entry.category === value).length,
        ]),
      ),
    [],
  );

  const materialCounts = useMemo(
    () =>
      new Map(
        MATERIAL_ORDER.map((value) => [
          value,
          registry.filter(
            (entry) =>
              entry.category === category && entry.materials.includes(value),
          ).length,
        ]),
      ),
    [category],
  );

  const visibleComponents = useMemo(
    () =>
      registry.filter(
        (entry) =>
          entry.category === category && entry.materials.includes(material),
      ),
    [category, material],
  );

  return (
    <section
      className="catalog-wrap page-grid"
      data-catalog-category={category}
      data-catalog-material={material}
    >
      <div className="flex flex-col gap-[18px]">
        <div className="flex flex-col gap-[8px]">
          <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#65645c]">
            {t("Component family", "Familia de componentes")}
          </span>
          <CatalogTabs
            ariaLabel={t("Component family", "Familia de componentes")}
            items={CATEGORY_ORDER}
            onChange={selectCategory}
            panelId="component-catalog-panel"
            value={category}
          >
            {(value) => (
              <>
                {categoryLabel(value, locale)}
                <span aria-hidden="true"> · {categoryCounts.get(value)}</span>
              </>
            )}
          </CatalogTabs>
        </div>

        <div className="filter-row">
          <div className="flex flex-col gap-[8px]">
            <span className="text-[9px] font-extrabold uppercase tracking-[0.12em] text-[#65645c]">
              {t("Preview material", "Material de vista previa")}
            </span>
            <CatalogTabs
              ariaLabel={t(
                "Preview material",
                "Material de vista previa",
              )}
              items={MATERIAL_ORDER}
              onChange={selectMaterial}
              panelId="component-catalog-panel"
              value={material}
            >
              {(value) => (
                <>
                  {materialLabel(value, locale)}
                  <span aria-hidden="true"> · {materialCounts.get(value)}</span>
                </>
              )}
            </CatalogTabs>
          </div>
          <span
            className="filter-count"
            data-catalog-count={visibleComponents.length}
          >
            {visibleComponents.length}{" "}
            {visibleComponents.length === 1
              ? t("component", "componente")
              : t("components", "componentes")}
          </span>
        </div>
      </div>

      <div
        aria-live="polite"
        className="catalog-grid"
        id="component-catalog-panel"
        role="tabpanel"
      >
        {visibleComponents.length === 0 ? (
          <div className="col-span-full rounded-[26px] border border-[rgba(23,24,23,0.13)] bg-[rgba(255,255,255,0.35)] px-[24px] py-[36px] text-center">
            <h2 className="m-0 text-[20px] font-extrabold text-[#171817]">
              {t(
                "No components match this combination.",
                "Ningún componente coincide con esta combinación.",
              )}
            </h2>
            <p className="mx-auto mt-[8px] mb-0 max-w-[520px] text-[12px] leading-[1.65] text-[#5c5b55]">
              {t(
                "Choose another material or component family. Nothing has been hidden from the registry.",
                "Elige otro material o familia. No se ocultó ninguna entrada del registro.",
              )}
            </p>
          </div>
        ) : (
          visibleComponents.map((entry) => {
            const name = locale === "es" ? entry.nameEs : entry.name;
            const previewGuide = getPreviewGuide(entry);

            return (
              <article className="catalog-card" id={entry.slug} key={entry.slug}>
                <div className={`catalog-preview catalog-preview-${material}`}>
                  <PreviewHost
                    behavior={getPreviewBehavior(entry)}
                    category={entry.category}
                    material={material}
                    Preview={entry.Preview}
                    size={entry.sizes[1]?.id ?? entry.sizes[0]?.id ?? "md"}
                    slug={entry.slug}
                    state="default"
                    variant={entry.variants[0]?.id ?? "primary"}
                  />
                </div>
                <div className="catalog-card-body">
                  <div className="catalog-card-top">
                    <div>
                      <h2>{name}</h2>
                      <p>
                        {locale === "es"
                          ? entry.descriptionEs
                          : entry.description}
                      </p>
                      <p
                        className="mt-[9px] text-[10px] font-bold leading-[1.55] text-[#65645c]"
                        data-preview-interaction-hint=""
                      >
                        {locale === "es"
                          ? previewGuide.hint.es
                          : previewGuide.hint.en}
                      </p>
                    </div>
                    <Link
                      aria-label={t(
                        `Open ${entry.name} documentation`,
                        `Abrir documentación de ${entry.nameEs}`,
                      )}
                      className="catalog-action"
                      href={`/components/${entry.slug}`}
                    >
                      <ArrowUpRight aria-hidden="true" size={18} />
                    </Link>
                  </div>
                  <div className="tag-row">
                    <span>{entry.category}</span>
                    {entry.materials.map((value) => (
                      <span key={value}>{value}</span>
                    ))}
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
}
