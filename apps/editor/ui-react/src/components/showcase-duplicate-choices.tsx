"use no memo";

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

interface ShowcaseDuplicateParentsProperties {
  readonly busy: boolean;
  readonly headingId: string;
  readonly parentId: number | undefined;
  readonly selectedShowcaseName?: string;
  readonly tree: DuplicateTreeState;
  readonly onRetry: () => void;
  readonly onSelect: (parentId: number) => void;
}

const { entryCountLabel, placesCategory } = showcaseDuplicateModule,
  createChoiceSelectHandler = function createChoiceSelectHandler(
    showcaseId: number,
    onSelect: (showcaseId: number) => void,
  ): () => void {
    return function handleChoiceSelect(): void {
      onSelect(showcaseId);
    };
  },
  resolveChoiceAriaDescribedby = function resolveChoiceAriaDescribedby(
    reasonId: string,
    isPlaced: boolean,
  ): string | undefined {
    if (isPlaced) {
      return reasonId;
    }
    return undefined;
  },
  createChoiceRowProperties = function createChoiceRowProperties(
    properties: ShowcaseDuplicateChoicesProperties,
    showcase: DomainTypes.Showcase,
    isPlaced: boolean,
  ): ShowcaseDuplicateChoiceRowProperties {
    const reasonId = `${properties.headingId}-placed-${showcase.id}`;
    return {
      ariaDescribedby: resolveChoiceAriaDescribedby(reasonId, isPlaced),
      busy: properties.busy,
      onSelect: properties.onSelect,
      placed: isPlaced,
      reasonId,
      selectedId: properties.selectedId,
      showcase,
    };
  },
  ShowcaseDuplicateChoiceInput = function ShowcaseDuplicateChoiceInput(
    properties: ShowcaseDuplicateChoiceRowProperties,
  ): JSX.Element {
    return (
      <input
        aria-describedby={properties.ariaDescribedby}
        autoFocus={properties.selectedId === properties.showcase.id}
        checked={properties.selectedId === properties.showcase.id}
        disabled={properties.placed || properties.busy}
        name="duplicate-showcase"
        onChange={createChoiceSelectHandler(
          properties.showcase.id,
          properties.onSelect,
        )}
        type="radio"
        value={properties.showcase.id}
      />
    );
  },
  ShowcaseDuplicatePlacedNotice =
    function ShowcaseDuplicatePlacedNotice(properties: {
      readonly reasonId: string;
    }): JSX.Element {
      return (
        <span className="muted" id={properties.reasonId}>
          Already in this showcase
        </span>
      );
    },
  ShowcaseDuplicateChoiceRow = function ShowcaseDuplicateChoiceRow(
    properties: ShowcaseDuplicateChoiceRowProperties,
  ): JSX.Element {
    return (
      <div className="showcase-manager-row">
        <label className="showcase-manager-choice">
          <ShowcaseDuplicateChoiceInput {...properties} />
          <span className="showcase-manager-note">
            {properties.showcase.name}
          </span>
          <span className="showcase-manager-chip">
            {entryCountLabel(properties.showcase)}
          </span>
        </label>
        {properties.placed && (
          <ShowcaseDuplicatePlacedNotice reasonId={properties.reasonId} />
        )}
      </div>
    );
  },
  ShowcaseDuplicateParentInput = function ShowcaseDuplicateParentInput(
    properties: ShowcaseDuplicateParentRowProperties,
  ): JSX.Element {
    return (
      <input
        checked={properties.parentId === properties.choice.id}
        disabled={properties.busy}
        name="duplicate-parent"
        onChange={createChoiceSelectHandler(
          properties.choice.id,
          properties.onSelect,
        )}
        type="radio"
        value={properties.choice.id}
      />
    );
  },
  ShowcaseDuplicateParentRow = function ShowcaseDuplicateParentRow(
    properties: ShowcaseDuplicateParentRowProperties,
  ): JSX.Element {
    return (
      <div className="showcase-manager-row">
        <label className="showcase-manager-choice">
          <ShowcaseDuplicateParentInput {...properties} />
          <span className="showcase-manager-note">
            {properties.choice.path.join(" › ")}
          </span>
        </label>
      </div>
    );
  },
  renderChoiceRow = function renderChoiceRow(
    properties: ShowcaseDuplicateChoicesProperties,
    showcase: DomainTypes.Showcase,
  ): JSX.Element {
    const isPlaced =
        !properties.isGrouping &&
        placesCategory(showcase, properties.source.category_id),
      rowProperties = createChoiceRowProperties(properties, showcase, isPlaced);
    return <ShowcaseDuplicateChoiceRow {...rowProperties} key={showcase.id} />;
  },
  ShowcaseDuplicateChoices = function ShowcaseDuplicateChoices(
    properties: ShowcaseDuplicateChoicesProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={properties.headingId}
        className="showcase-manager-list"
        role="radiogroup"
      >
        {properties.showcases.map((showcase) =>
          renderChoiceRow(properties, showcase),
        )}
      </div>
    );
  },
  renderParentRow = function renderParentRow(
    properties: ShowcaseDuplicateParentsProperties,
    choice: DuplicateTreeState["choices"][number],
  ): JSX.Element {
    return (
      <ShowcaseDuplicateParentRow
        busy={properties.busy}
        choice={choice}
        key={choice.id}
        onSelect={properties.onSelect}
        parentId={properties.parentId}
      />
    );
  },
  DuplicateParentsLoading = function DuplicateParentsLoading(): JSX.Element {
    return (
      <p className="muted" role="status">
        Loading showcase contents…
      </p>
    );
  },
  DuplicateParentsRetryButton = function DuplicateParentsRetryButton(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <button
        className="button"
        disabled={properties.busy}
        onClick={properties.onRetry}
        type="button"
      >
        Try again
      </button>
    );
  },
  DuplicateParentsLoadError = function DuplicateParentsLoadError(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    if (properties.tree.status !== "failed") {
      return <></>;
    }
    return (
      <div className="showcase-duplicate-load-error">
        <p className="showcase-error" role="alert">
          {properties.tree.error}
        </p>
        <DuplicateParentsRetryButton {...properties} />
      </div>
    );
  },
  DuplicateParentsEmpty = function DuplicateParentsEmpty(): JSX.Element {
    return (
      <p className="muted">
        This showcase has no category or grouping to hold the copy.
      </p>
    );
  },
  DuplicateParentsList = function DuplicateParentsList(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    if (properties.tree.status !== "ready") {
      return <></>;
    }
    return (
      <div
        aria-labelledby={properties.headingId}
        className="showcase-manager-list"
        role="radiogroup"
      >
        {properties.tree.choices.map((choice) =>
          renderParentRow(properties, choice),
        )}
      </div>
    );
  },
  DuplicateParentsIntro = function DuplicateParentsIntro(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <p className="muted" id={properties.headingId}>
        {`Copy into ${properties.selectedShowcaseName ?? "the chosen showcase"}`}
      </p>
    );
  },
  ShowcaseDuplicateParents = function ShowcaseDuplicateParents(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    const { tree } = properties;
    return (
      <div className="showcase-duplicate-parents">
        <DuplicateParentsIntro {...properties} />
        {tree.status === "loading" && <DuplicateParentsLoading />}
        {tree.status === "failed" && (
          <DuplicateParentsLoadError {...properties} />
        )}
        {tree.status === "ready" && tree.choices.length === 0 && (
          <DuplicateParentsEmpty />
        )}
        {tree.status === "ready" && tree.choices.length > 0 && (
          <DuplicateParentsList {...properties} />
        )}
      </div>
    );
  },
  showcaseDuplicateChoicesModule = {
    ShowcaseDuplicateChoices,
    ShowcaseDuplicateParents,
  };

export default showcaseDuplicateChoicesModule;
