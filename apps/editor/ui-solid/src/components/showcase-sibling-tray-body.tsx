/* oxlint-disable eslint/capitalized-comments, eslint/max-lines-per-function, eslint/sort-imports, typescript/no-unsafe-type-assertion, unicorn-js/consistent-arrow-return-style, unicorn-js/no-adjacent-block-comments -- Sibling tray body renders the pinned current note and its sibling filmstrip states. */
/* Solid port mirrors the React showcase source for behavior parity; jscpd skips the marked cross-app duplicate blocks. */
import { For, Show } from "solid-js";
import type { JSX } from "@solidjs/web";
import type DomainTypes from "../types/domain";
import showcaseTrayNoteCardModule, {
  type NoteImage,
} from "./showcase-tray-note-card";
import type ShowcaseSiblingTrayTypes from "./showcase-sibling-tray-types";

type SiblingTraySelectEvent = Parameters<
  ShowcaseSiblingTrayTypes["SiblingInteraction"]["selectSibling"]
  /* jscpd:ignore-start */
>[1];

interface ShowcaseSiblingTrayBodyProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly error: string;
  readonly inShowcase: Readonly<Set<number>>;
  readonly loading: boolean;
  readonly note: DomainTypes.Note;
  readonly selectedId: number | undefined;
  readonly siblings: readonly DomainTypes.Note[];
  readonly onOpenCurrentImage: () => void;
  readonly onOpenSiblingPhoto: (
    sibling: DomainTypes.Note,
    trigger: LockedHTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  readonly onRetry: () => void;
  readonly onSelect: (
    note: DomainTypes.Note,
    event: SiblingTraySelectEvent,
    /* jscpd:ignore-end */
  ) => void;
}

interface BodyPartProperties {
  readonly properties: ShowcaseSiblingTrayBodyProperties;
}

interface SiblingTrayItemProperties extends BodyPartProperties {
  readonly sibling: DomainTypes.Note;
}

const { TrayNoteCard } = showcaseTrayNoteCardModule,
  ShowcaseTrayError = function ShowcaseTrayError(properties: {
    readonly error: string;
    readonly onRetry: () => void;
  }): JSX.Element {
    return (
      <div class="showcase-tray-error" role="alert">
        <p>{properties.error}</p>
        <button
          class="button"
          onClick={(): void => {
            properties.onRetry();
          }}
          type="button"
        >
          Try again
        </button>
      </div>
    );
  },
  TrayListState = function TrayListState(
    properties: BodyPartProperties,
  ): JSX.Element {
    return (
      <>
        <Show when={properties.properties.loading}>
          <p class="showcase-tray-state">Loading siblings…</p>
        </Show>
        <Show
          when={
            !properties.properties.loading && properties.properties.error !== ""
          }
        >
          <ShowcaseTrayError
            error={properties.properties.error}
            onRetry={properties.properties.onRetry}
          />
        </Show>
        <Show
          when={
            !properties.properties.loading &&
            properties.properties.error === "" &&
            properties.properties.siblings.length === 0
          }
        >
          <p class="showcase-tray-state">No siblings found.</p>
        </Show>
      </>
    );
  },
  SiblingTrayItem = function SiblingTrayItem(
    properties: SiblingTrayItemProperties,
  ): JSX.Element {
    return (
      <TrayNoteCard
        collections={properties.properties.collections}
        inShowcase={properties.properties.inShowcase.has(properties.sibling.id)}
        note={properties.sibling}
        onOpenPhoto={(trigger, image): void => {
          properties.properties.onOpenSiblingPhoto(
            properties.sibling,
            trigger,
            image,
          );
        }}
        onSelect={(note, event): void => {
          properties.properties.onSelect(
            note,
            event as unknown as SiblingTraySelectEvent,
          );
        }}
        selected={properties.sibling.id === properties.properties.selectedId}
      />
    );
  },
  SiblingTrayList = function SiblingTrayList(
    properties: BodyPartProperties,
  ): JSX.Element {
    return (
      <div class="showcase-tray-list">
        <TrayListState properties={properties.properties} />
        <For
          each={properties.properties.siblings}
          keyed={(sibling) => sibling.id}
        >
          {(sibling) => (
            <SiblingTrayItem
              properties={properties.properties}
              sibling={sibling()}
            />
          )}
        </For>
      </div>
    );
  },
  ShowcaseSiblingTrayBody = function ShowcaseSiblingTrayBody(
    properties: ShowcaseSiblingTrayBodyProperties,
  ): JSX.Element {
    return (
      <div class="showcase-tray-body">
        <TrayNoteCard
          collections={properties.collections}
          current
          note={properties.note}
          onOpenPhoto={properties.onOpenCurrentImage}
        />
        <SiblingTrayList properties={properties} />
      </div>
    );
  };

export default ShowcaseSiblingTrayBody;
