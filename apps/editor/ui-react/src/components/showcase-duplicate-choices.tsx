import showcaseDuplicateModule, {
  type DuplicateTreeState,
} from "../lib/showcase-duplicate";
import type DomainTypes from "../types/domain";

interface ShowcaseDuplicateChoicesProperties {
  busy: boolean;
  headingId: string;
  isGrouping: boolean;
  selectedId: number | undefined;
  showcases: DomainTypes.Showcase[];
  source: DomainTypes.ShowcaseNode;
  onSelect: (showcaseId: number) => void;
}

interface ShowcaseDuplicateParentRowProperties {
  busy: boolean;
  choice: DuplicateTreeState["choices"][number];
  parentId: number | undefined;
  onSelect: (parentId: number) => void;
}

interface ShowcaseDuplicateChoiceRowProperties {
  ariaDescribedby: string | undefined;
  busy: boolean;
  placed: boolean;
  reasonId: string;
  selectedId: number | undefined;
  showcase: DomainTypes.Showcase;
  onSelect: (showcaseId: number) => void;
}

// The target Showcase list. A Category copy disables a target that already
// Places the same category label.
const { entryCountLabel, placesCategory } = showcaseDuplicateModule,
  ShowcaseDuplicateChoiceRow = function ShowcaseDuplicateChoiceRow({
    ariaDescribedby,
    busy,
    placed,
    reasonId,
    selectedId,
    showcase,
    onSelect,
  }: ShowcaseDuplicateChoiceRowProperties) {
    return (
      <div className="showcase-manager-row">
        <label className="showcase-manager-choice">
          <input
            aria-describedby={ariaDescribedby}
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
  },
  ShowcaseDuplicateParentRow = function ShowcaseDuplicateParentRow({
    busy,
    choice,
    parentId,
    onSelect,
  }: ShowcaseDuplicateParentRowProperties) {
    return (
      <div className="showcase-manager-row">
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
    );
  },
  ShowcaseDuplicateChoices = function ShowcaseDuplicateChoices({
    busy,
    headingId,
    isGrouping,
    selectedId,
    showcases,
    source,
    onSelect,
  }: ShowcaseDuplicateChoicesProperties) {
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
            <ShowcaseDuplicateChoiceRow
              ariaDescribedby={resolvedAriaDescribedby}
              busy={busy}
              key={showcase.id}
              placed={placed}
              reasonId={reasonId}
              selectedId={selectedId}
              showcase={showcase}
              onSelect={onSelect}
            />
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
  }: ShowcaseDuplicateParentsProperties) {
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
            {tree.choices.map((choice) => {
              const returnValue = (
                <ShowcaseDuplicateParentRow
                  busy={busy}
                  choice={choice}
                  key={choice.id}
                  onSelect={onSelect}
                  parentId={parentId}
                />
              );
              return returnValue;
            })}
          </div>
        )}
      </div>
    );
  },
  showcaseDuplicateChoicesModule = {
    ShowcaseDuplicateChoices,
    ShowcaseDuplicateParents,
  };

interface ShowcaseDuplicateParentsProperties {
  busy: boolean;
  headingId: string;
  parentId: number | undefined;
  selectedShowcaseName?: string;
  tree: DuplicateTreeState;
  onRetry: () => void;
  onSelect: (parentId: number) => void;
}

export default showcaseDuplicateChoicesModule;
