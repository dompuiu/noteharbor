import { useId } from "react";

type GhostAddVariant = "bar" | "centered";

const VARIANT_CLASS: Record<GhostAddVariant, string> = {
    bar: "showcase-ghost-add--bar",
    centered: "showcase-ghost-add--centered",
  },
  ShowcaseGhostAdd = function ShowcaseGhostAdd({
    ariaLabel,
    hint,
    label,
    onClick,
    variant = "bar",
  }: ShowcaseGhostAddProperties) {
    const hintId = useId(),
      elementClass = ["showcase-ghost-add", VARIANT_CLASS[variant]]
        .filter(Boolean)
        .join(" ");

    let resolvedAriaDescribedby;
    if (hint) {
      resolvedAriaDescribedby = hintId;
    } else {
      resolvedAriaDescribedby = undefined;
    }
    return (
      <button
        aria-describedby={resolvedAriaDescribedby}
        aria-label={ariaLabel}
        className={elementClass}
        onClick={onClick}
        type="button"
      >
        <span aria-hidden="true" className="showcase-ghost-add-plus">
          +
        </span>
        <span className="showcase-ghost-add-copy">
          <span className="showcase-ghost-add-label">{label}</span>
          {Boolean(hint) && (
            <span className="showcase-ghost-add-sub" id={hintId}>
              {hint}
            </span>
          )}
        </span>
      </button>
    );
  };

// One flat add affordance shared by every showcase level. The bar variant
// Closes a grid; the centered variant sits inside the empty-state box. Keeping
// The markup here means the label, hint, and plus never drift between the two
// Entry points.
interface ShowcaseGhostAddProperties {
  ariaLabel: string;
  hint?: string;
  label: string;
  onClick?: () => void;
  variant?: GhostAddVariant;
}

export default ShowcaseGhostAdd;
