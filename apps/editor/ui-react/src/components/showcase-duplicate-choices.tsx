import showcaseDuplicateModule, {
  type DuplicateTreeState,
} from "../lib/showcase-duplicate";
import type DomainTypes from "../types/domain";
import type { JSX } from "react";

interface ShowcaseDuplicateChoicesProperties {
  readonly busy: boolean;
  readonly headingId: string;
  readonly isGrouping: boolean;
  readonly selectedId: number | undefined;
  readonly showcases: readonly DomainTypes.Showcase[];
  readonly source: DomainTypes.ShowcaseNode;
  readonly onSelect: (showcaseId: number) => void;
}

interface ShowcaseDuplicateParentRowProperties {
  readonly busy: boolean;
  readonly choice: DuplicateTreeState["choices"][number];
  readonly parentId: number | undefined;
  readonly onSelect: (parentId: number) => void;
}

interface ShowcaseDuplicateChoiceRowProperties {
  readonly ariaDescribedby: string | undefined;
  readonly busy: boolean;
  readonly placed: boolean;
  readonly reasonId: string;
  readonly selectedId: number | undefined;
  readonly showcase: DomainTypes.Showcase;
  readonly onSelect: (showcaseId: number) => void;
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
  }: ShowcaseDuplicateChoiceRowProperties): JSX.Element {
    return (
      <div className="showcase-manager-row">
        <label className="showcase-manager-choice">
          <input
            aria-describedby={ariaDescribedby}
            autoFocus={selectedId === showcase.id}
            checked={selectedId === showcase.id}
            disabled={placed || busy}
            name="duplicate-showcase"
            onChange={() => {
              onSelect(showcase.id);
            }}
            type="radio"
            value={showcase.id}
          />
          <span className="showcase-manager-note">{showcase.name}</span>
          <span className="showcase-manager-chip">
            {entryCountLabel(showcase)}
          </span>
        </label>
        {placed && (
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
  }: ShowcaseDuplicateParentRowProperties): JSX.Element {
    return (
      <div className="showcase-manager-row">
        <label className="showcase-manager-choice">
          <input
            checked={parentId === choice.id}
            disabled={busy}
            name="duplicate-parent"
            onChange={() => {
              onSelect(choice.id);
            }}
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
  }: ShowcaseDuplicateChoicesProperties): JSX.Element {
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

          let resolvedAriaDescribedby: string | undefined = reasonId;
          if (!placed) {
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
  }: ShowcaseDuplicateParentsProperties): JSX.Element {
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
  readonly busy: boolean;
  readonly headingId: string;
  readonly parentId: number | undefined;
  readonly selectedShowcaseName?: string;
  readonly tree: DuplicateTreeState;
  readonly onRetry: () => void;
  readonly onSelect: (parentId: number) => void;
}

export default showcaseDuplicateChoicesModule;
