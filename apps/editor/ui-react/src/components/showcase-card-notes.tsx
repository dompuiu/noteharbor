"use no memo";

import type { JSX } from "react";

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

const ShowcaseCardNotes = function ShowcaseCardNotes({
  id,
  layout = "labels",
  text,
}: ShowcaseCardNotesProperties): JSX.Element | undefined {
  if (text === undefined || text === "") {
    return undefined;
  }

  return (
    <span
      className={`showcase-card-notes showcase-card-notes--${layout}`}
      id={id}
      title={text}
    >
      <span className="showcase-card-notes-label">Note</span>
      <span className="showcase-card-notes-text">{text}</span>
    </span>
  );
};

export default ShowcaseCardNotes;
