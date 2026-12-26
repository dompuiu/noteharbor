"use no memo";

import { type JSX, useId } from "react";

type GhostAddVariant = "bar" | "centered";

interface ShowcaseGhostAddContentProperties {
  readonly hint?: string;
  readonly hintId: string;
  readonly label: string;
}

interface ShowcaseGhostAddHintProperties {
  readonly hint?: string;
  readonly hintId: string;
}

const VARIANT_CLASS: Record<GhostAddVariant, string> = {
    bar: "showcase-ghost-add--bar",
    centered: "showcase-ghost-add--centered",
  },
  resolveGhostAddClassName = function resolveGhostAddClassName(
    variant: GhostAddVariant,
  ): string {
    return ["showcase-ghost-add", VARIANT_CLASS[variant]]
      .filter(Boolean)
      .join(" ");
  },
  resolveGhostAddDescribedby = function resolveGhostAddDescribedby(
    hint: string | undefined,
    hintId: string,
  ): string | undefined {
    if (hint !== undefined && hint !== "") {
      return hintId;
    }
    return undefined;
  },
  ShowcaseGhostAddHint = function ShowcaseGhostAddHint(
    properties: ShowcaseGhostAddHintProperties,
  ): JSX.Element | undefined {
    if (properties.hint === undefined || properties.hint.length === 0) {
      return undefined;
    }
    return (
      <span className="showcase-ghost-add-sub" id={properties.hintId}>
        {properties.hint}
      </span>
    );
  },
  ShowcaseGhostAddContent = function ShowcaseGhostAddContent(
    properties: ShowcaseGhostAddContentProperties,
  ): JSX.Element {
    return (
      <>
        <span aria-hidden="true" className="showcase-ghost-add-plus">
          +
        </span>
        <span className="showcase-ghost-add-copy">
          <span className="showcase-ghost-add-label">{properties.label}</span>
          <ShowcaseGhostAddHint
            hint={properties.hint}
            hintId={properties.hintId}
          />
        </span>
      </>
    );
  },
  ShowcaseGhostAdd = function ShowcaseGhostAdd(
    properties: ShowcaseGhostAddProperties,
  ): JSX.Element {
    const hintId = useId();
    return (
      <button
        aria-describedby={resolveGhostAddDescribedby(properties.hint, hintId)}
        aria-label={properties.ariaLabel}
        className={resolveGhostAddClassName(properties.variant ?? "bar")}
        onClick={properties.onClick}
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

// One flat add affordance shared by every showcase level. The bar variant
// Closes a grid; the centered variant sits inside the empty-state box. Keeping
// The markup here means the label, hint, and plus never drift between the two
// Entry points.
interface ShowcaseGhostAddProperties {
  readonly ariaLabel: string;
  readonly hint?: string;
  readonly label: string;
  readonly onClick?: () => void;
  readonly variant?: GhostAddVariant;
}

export default ShowcaseGhostAdd;
