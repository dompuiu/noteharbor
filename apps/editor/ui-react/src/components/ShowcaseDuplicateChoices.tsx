import type { Showcase, ShowcaseNode } from "../types/domain";
import type { DuplicateTreeState } from "../lib/showcaseDuplicate";
import showcaseDuplicateModule from "../lib/showcaseDuplicate";

let { entryCountLabel, placesCategory } = showcaseDuplicateModule;

interface ShowcaseDuplicateChoicesProps {
  busy: boolean;
  headingId: string;
  isGrouping: boolean;
  selectedId: number | undefined;
  showcases: Showcase[];
  source: ShowcaseNode;
  onSelect: (showcaseId: number) => void;
}

// The target Showcase list. A Category copy disables a target that already
// Places the same category label.
const ShowcaseDuplicateChoices = function ShowcaseDuplicateChoices({
    busy,
    headingId,
    isGrouping,
    selectedId,
    showcases,
    source,
    onSelect,
  }: ShowcaseDuplicateChoicesProps) {
    return (
      <div
        aria-labelledby={headingId}
        className="showcase-manager-list"
        role="radiogroup"
      >
        {showcases.map((showcase) => {
          const placed =
              !isGrouping && placesCategory(showcase, source.category_id),
            reasonId = `${headingId}-placed-${showcase.id}`;

          let resolvedAriaDescribedby;
          if (placed) {
            resolvedAriaDescribedby = reasonId;
          } else {
            resolvedAriaDescribedby = undefined;
          }
          return (
            <div className="showcase-manager-row" key={showcase.id}>
              <label className="showcase-manager-choice">
                <input
                  aria-describedby={resolvedAriaDescribedby}
                  autoFocus={selectedId === showcase.id}
                  checked={selectedId === showcase.id}
                  disabled={placed || busy}
                  name="duplicate-showcase"
                  onChange={() => onSelect(showcase.id)}
                  type="radio"
                  value={showcase.id}
                />
                <span className="showcase-manager-note">{showcase.name}</span>
                <span className="showcase-manager-chip">
                  {entryCountLabel(showcase)}
                </span>
              </label>
              {Boolean(placed) && (
                <span className="muted" id={reasonId}>
                  Already in this showcase
                </span>
              )}
            </div>
          );
        })}
      </div>
    );
  },
  // A Grouping copy is not top-level, so it asks for the container that will
  // Hold it in the chosen Showcase.
  ShowcaseDuplicateParents = function ShowcaseDuplicateParents({
    busy,
    headingId,
    parentId,
    selectedShowcaseName,
    tree,
    onRetry,
    onSelect,
  }: ShowcaseDuplicateParentsProps) {
    return (
      <div className="showcase-duplicate-parents">
        <p className="muted" id={headingId}>
          {`Copy into ${selectedShowcaseName ?? "the chosen showcase"}`}
        </p>

        {tree.status === "loading" && (
          <p className="muted" role="status">
            Loading showcase contents…
          </p>
        )}

        {tree.status === "failed" && (
          <div className="showcase-duplicate-load-error">
            <p className="showcase-error" role="alert">
              {tree.error}
            </p>
            <button
              className="button"
              disabled={busy}
              onClick={onRetry}
              type="button"
            >
              Try again
            </button>
          </div>
        )}

        {tree.status === "ready" && tree.choices.length === 0 && (
          <p className="muted">
            This showcase has no category or grouping to hold the copy.
          </p>
        )}

        {tree.status === "ready" && tree.choices.length > 0 && (
          <div
            aria-labelledby={headingId}
            className="showcase-manager-list"
            role="radiogroup"
          >
            {tree.choices.map((choice) => (
              <div className="showcase-manager-row" key={choice.id}>
                <label className="showcase-manager-choice">
                  <input
                    checked={parentId === choice.id}
                    disabled={busy}
                    name="duplicate-parent"
                    onChange={() => onSelect(choice.id)}
                    type="radio"
                    value={choice.id}
                  />
                  <span className="showcase-manager-note">
                    {choice.path.join(" › ")}
                  </span>
                </label>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  },
  showcaseDuplicateChoicesModule = {
    ShowcaseDuplicateChoices,
    ShowcaseDuplicateParents,
  };

interface ShowcaseDuplicateParentsProps {
  busy: boolean;
  headingId: string;
  parentId: number | undefined;
  selectedShowcaseName?: string;
  tree: DuplicateTreeState;
  onRetry: () => void;
  onSelect: (parentId: number) => void;
}

export default showcaseDuplicateChoicesModule;
