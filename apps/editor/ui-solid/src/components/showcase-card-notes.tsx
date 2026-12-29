/* oxlint-disable eslint/sort-imports -- Component markup and controller setup keep the DOM contract and handlers together. */
import { Show } from "solid-js";
import type { JSX } from "@solidjs/web";

// The free-text the collector wrote on the card. One block serves both leaves:
// A note reads its record's notes, a placeholder reads its own reminder. The
// Library label keeps two lines under the metadata; the Auction rail gives four
// Lines in the identity column, pinned by a margin rule. A card without notes
// Renders nothing, keeping quiet cards quiet. The clamped text keeps the full
// String in `title`, so the pointer never loses the rest.
interface ShowcaseCardNotesProperties {
  readonly id?: string;
  readonly layout?: string;
  readonly text: string | undefined;
}

const ShowcaseCardNotes = function ShowcaseCardNotes(
  properties: ShowcaseCardNotesProperties,
): JSX.Element {
  const layoutSolid = (): string => properties.layout ?? "labels",
    hasTextSolid = (): boolean =>
      properties.text !== undefined && properties.text !== "";
  return (
    <Show when={hasTextSolid()}>
      <span
        class={["showcase-card-notes", `showcase-card-notes--${layoutSolid()}`]}
        id={properties.id}
        title={properties.text}
      >
        <span class="showcase-card-notes-label">Note</span>
        <span class="showcase-card-notes-text">{properties.text}</span>
      </span>
    </Show>
  );
};

export default ShowcaseCardNotes;
