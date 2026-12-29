/* oxlint-disable eslint/max-lines-per-function, eslint/sort-imports -- Ghost add keeps its two variants and optional hint in one small module. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import reactiveModule from "../lib/reactive";

type GhostAddVariant = "bar" | "centered";

interface ShowcaseGhostAddProperties {
  readonly ariaLabel: string;
  readonly hint?: string;
  readonly label: string;
  readonly onClick?: () => void;
  readonly variant?: GhostAddVariant;
}

interface ShowcaseGhostAddContentProperties {
  readonly hint?: string;
  readonly hintId: string;
  readonly label: string;
}

interface ShowcaseGhostAddHintProperties {
  readonly hint?: string;
  readonly hintId: string;
}

const { createDomId } = reactiveModule,
  VARIANT_CLASS: Record<GhostAddVariant, string> = {
    bar: "showcase-ghost-add--bar",
    centered: "showcase-ghost-add--centered",
  },
  resolveGhostAddClassNameSolid = function resolveGhostAddClassNameSolid(
    variantSolid: GhostAddVariant,
  ): string {
    return ["showcase-ghost-add", VARIANT_CLASS[variantSolid]]
      .filter(Boolean)
      .join(" ");
  },
  resolveGhostAddDescribedbySolid = function resolveGhostAddDescribedbySolid(
    hintSolid: string | undefined,
    hintIdSolid: string,
  ): string | undefined {
    if (hintSolid !== undefined && hintSolid !== "") {
      return hintIdSolid;
    }
    return undefined;
  },
  ShowcaseGhostAddHint = function ShowcaseGhostAddHint(
    properties: ShowcaseGhostAddHintProperties,
  ): JSX.Element {
    const hasHintSolid = (): boolean =>
      properties.hint !== undefined && properties.hint.length > 0;
    return (
      <Show when={hasHintSolid()}>
        <span class="showcase-ghost-add-sub" id={properties.hintId}>
          {properties.hint}
        </span>
      </Show>
    );
  },
  ShowcaseGhostAddContent = function ShowcaseGhostAddContent(
    properties: ShowcaseGhostAddContentProperties,
  ): JSX.Element {
    return (
      <>
        <span aria-hidden="true" class="showcase-ghost-add-plus">
          +
        </span>
        <span class="showcase-ghost-add-copy">
          <span class="showcase-ghost-add-label">{properties.label}</span>
          <ShowcaseGhostAddHint
            hint={properties.hint}
            hintId={properties.hintId}
          />
        </span>
      </>
    );
  },
  // One flat add affordance shared by every showcase level. The bar variant
  // Closes a grid; the centered variant sits inside the empty-state box. Keeping
  // The markup here means the label, hint, and plus never drift between the two
  // Entry points.
  ShowcaseGhostAdd = function ShowcaseGhostAdd(
    properties: ShowcaseGhostAddProperties,
  ): JSX.Element {
    const hintId = createDomId("ghost-add"),
      variantSolid = (): GhostAddVariant => properties.variant ?? "bar";
    return (
      <button
        aria-describedby={resolveGhostAddDescribedbySolid(
          properties.hint,
          hintId,
        )}
        aria-label={properties.ariaLabel}
        class={resolveGhostAddClassNameSolid(variantSolid())}
        onClick={(): void => {
          properties.onClick?.();
        }}
        type="button"
      >
        <ShowcaseGhostAddContent
          hint={properties.hint}
          hintId={hintId}
          label={properties.label}
        />
      </button>
    );
  };

export default ShowcaseGhostAdd;
