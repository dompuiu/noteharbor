import { useId } from "react";

type GhostAddVariant = "bar" | "centered";

const VARIANT_CLASS: Record<GhostAddVariant, string> = {
    bar: "showcase-ghost-add--bar",
    centered: "showcase-ghost-add--centered",
  },
  ShowcaseGhostAdd = function ShowcaseGhostAdd({
    ariaLabel,
    hint = null,
    label,
    onClick,
    variant = "bar",
  }: ShowcaseGhostAddProps) {
    const hintId = useId(),
      className = ["showcase-ghost-add", VARIANT_CLASS[variant]]
        .filter(Boolean)
        .join(" ");

    return (
      <button
        aria-describedby={hint ? hintId : undefined}
        aria-label={ariaLabel}
        className={className}
        onClick={onClick}
        type="button"
      >
        <span aria-hidden="true" className="showcase-ghost-add-plus">
          +
        </span>
        <span className="showcase-ghost-add-copy">
          <span className="showcase-ghost-add-label">{label}</span>
          {hint ? (
            <span className="showcase-ghost-add-sub" id={hintId}>
              {hint}
            </span>
          ) : null}
        </span>
      </button>
    );
  };

// One flat add affordance shared by every showcase level. The bar variant
// Closes a grid; the centered variant sits inside the empty-state box. Keeping
// The markup here means the label, hint, and plus never drift between the two
// Entry points.
interface ShowcaseGhostAddProps {
  ariaLabel: string;
  hint?: string | null;
  label: string;
  onClick?: () => void;
  variant?: GhostAddVariant;
}

export { ShowcaseGhostAdd };
