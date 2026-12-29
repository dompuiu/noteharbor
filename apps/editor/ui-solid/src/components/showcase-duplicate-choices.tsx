/* oxlint-disable eslint/arrow-body-style, eslint/max-lines-per-function, eslint/no-ternary, eslint/sort-imports -- Duplicate choices keep the showcase target list and grouping parent list together. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import showcaseDuplicateModule, {
  type DuplicateTreeState,
} from "../lib/showcase-duplicate";
import type DomainTypes from "../types/domain";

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

interface ShowcaseDuplicateChoiceInputProperties {
  readonly ariaDescribedby: string | undefined;
  readonly busy: boolean;
  readonly placed: boolean;
  readonly selectedId: number | undefined;
  readonly showcase: DomainTypes.Showcase;
  readonly onSelect: (showcaseId: number) => void;
}

interface ShowcaseDuplicateChoiceRowProperties extends ShowcaseDuplicateChoiceInputProperties {
  readonly reasonId: string;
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
  ShowcaseDuplicateChoiceInputSolid =
    function ShowcaseDuplicateChoiceInputSolid(
      properties: ShowcaseDuplicateChoiceInputProperties,
    ): JSX.Element {
      return (
        <input
          aria-describedby={properties.ariaDescribedby}
          autofocus={properties.selectedId === properties.showcase.id}
          checked={properties.selectedId === properties.showcase.id}
          disabled={properties.placed || properties.busy}
          name="duplicate-showcase"
          onChange={(): void => {
            properties.onSelect(properties.showcase.id);
          }}
          type="radio"
          value={properties.showcase.id}
        />
      );
    },
  ShowcaseDuplicatePlacedNoticeSolid =
    function ShowcaseDuplicatePlacedNoticeSolid(properties: {
      readonly reasonId: string;
    }): JSX.Element {
      return (
        <span class="muted" id={properties.reasonId}>
          Already in this showcase
        </span>
      );
    },
  ShowcaseDuplicateChoiceRowSolid = function ShowcaseDuplicateChoiceRowSolid(
    properties: ShowcaseDuplicateChoiceRowProperties,
  ): JSX.Element {
    return (
      <div class="showcase-manager-row">
        <label class="showcase-manager-choice">
          <ShowcaseDuplicateChoiceInputSolid {...properties} />
          <span class="showcase-manager-note">{properties.showcase.name}</span>
          <span class="showcase-manager-chip">
            {entryCountLabel(properties.showcase)}
          </span>
        </label>
        <Show when={properties.placed}>
          <ShowcaseDuplicatePlacedNoticeSolid reasonId={properties.reasonId} />
        </Show>
      </div>
    );
  },
  ShowcaseDuplicateParentInputSolid =
    function ShowcaseDuplicateParentInputSolid(
      properties: ShowcaseDuplicateParentRowProperties,
    ): JSX.Element {
      return (
        <input
          checked={properties.parentId === properties.choice.id}
          disabled={properties.busy}
          name="duplicate-parent"
          onChange={(): void => {
            properties.onSelect(properties.choice.id);
          }}
          type="radio"
          value={properties.choice.id}
        />
      );
    },
  ShowcaseDuplicateParentRowSolid = function ShowcaseDuplicateParentRowSolid(
    properties: ShowcaseDuplicateParentRowProperties,
  ): JSX.Element {
    return (
      <div class="showcase-manager-row">
        <label class="showcase-manager-choice">
          <ShowcaseDuplicateParentInputSolid
            busy={properties.busy}
            choice={properties.choice}
            onSelect={properties.onSelect}
            parentId={properties.parentId}
          />
          <span class="showcase-manager-note">
            {properties.choice.path.join(" › ")}
          </span>
        </label>
      </div>
    );
  },
  ShowcaseDuplicateChoices = function ShowcaseDuplicateChoices(
    properties: ShowcaseDuplicateChoicesProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={properties.headingId}
        class="showcase-manager-list"
        role="radiogroup"
      >
        <For each={properties.showcases} keyed={(showcase) => showcase.id}>
          {(showcase) => {
            const reasonIdSolid = (): string =>
                `${properties.headingId}-placed-${showcase().id}`,
              isPlacedSolid = (): boolean => {
                return (
                  !properties.isGrouping &&
                  placesCategory(showcase(), properties.source.category_id)
                );
              };
            return (
              <ShowcaseDuplicateChoiceRowSolid
                ariaDescribedby={isPlacedSolid() ? reasonIdSolid() : undefined}
                busy={properties.busy}
                onSelect={properties.onSelect}
                placed={isPlacedSolid()}
                reasonId={reasonIdSolid()}
                selectedId={properties.selectedId}
                showcase={showcase()}
              />
            );
          }}
        </For>
      </div>
    );
  },
  DuplicateParentsLoadingSolid =
    function DuplicateParentsLoadingSolid(): JSX.Element {
      return (
        <p class="muted" role="status">
          Loading showcase contents…
        </p>
      );
    },
  DuplicateParentsRetryButtonSolid = function DuplicateParentsRetryButtonSolid(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <button
        class="button"
        disabled={properties.busy}
        onClick={(): void => {
          properties.onRetry();
        }}
        type="button"
      >
        Try again
      </button>
    );
  },
  DuplicateParentsLoadErrorSolid = function DuplicateParentsLoadErrorSolid(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-duplicate-load-error">
        <p class="showcase-error" role="alert">
          {properties.tree.error}
        </p>
        <DuplicateParentsRetryButtonSolid {...properties} />
      </div>
    );
  },
  DuplicateParentsEmptySolid =
    function DuplicateParentsEmptySolid(): JSX.Element {
      return (
        <p class="muted">
          This showcase has no category or grouping to hold the copy.
        </p>
      );
    },
  DuplicateParentsListSolid = function DuplicateParentsListSolid(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <div
        aria-labelledby={properties.headingId}
        class="showcase-manager-list"
        role="radiogroup"
      >
        <For each={properties.tree.choices} keyed={(choice) => choice.id}>
          {(choice) => {
            return (
              <ShowcaseDuplicateParentRowSolid
                busy={properties.busy}
                choice={choice()}
                onSelect={properties.onSelect}
                parentId={properties.parentId}
              />
            );
          }}
        </For>
      </div>
    );
  },
  DuplicateParentsIntroSolid = function DuplicateParentsIntroSolid(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <p class="muted" id={properties.headingId}>
        {`Copy into ${properties.selectedShowcaseName ?? "the chosen showcase"}`}
      </p>
    );
  },
  ShowcaseDuplicateParents = function ShowcaseDuplicateParents(
    properties: ShowcaseDuplicateParentsProperties,
  ): JSX.Element {
    return (
      <div class="showcase-duplicate-parents">
        <DuplicateParentsIntroSolid {...properties} />
        <Show when={properties.tree.status === "loading"}>
          <DuplicateParentsLoadingSolid />
        </Show>
        <Show when={properties.tree.status === "failed"}>
          <DuplicateParentsLoadErrorSolid {...properties} />
        </Show>
        <Show
          when={
            properties.tree.status === "ready" &&
            properties.tree.choices.length === 0
          }
        >
          <DuplicateParentsEmptySolid />
        </Show>
        <Show
          when={
            properties.tree.status === "ready" &&
            properties.tree.choices.length > 0
          }
        >
          <DuplicateParentsListSolid {...properties} />
        </Show>
      </div>
    );
  },
  showcaseDuplicateChoicesModuleSolid = {
    ShowcaseDuplicateChoices,
    ShowcaseDuplicateParents,
  };

export default showcaseDuplicateChoicesModuleSolid;
