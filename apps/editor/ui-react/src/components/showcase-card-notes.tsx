// The free-text the collector wrote on the card. One block serves both leaves:
// A note reads its record's notes, a placeholder reads its own reminder. The
// Library label keeps two lines under the metadata; the Auction rail gives four
// Lines in the identity column, pinned by a margin rule. A card without notes
// Renders nothing, keeping quiet cards quiet. The clamped text keeps the full
// String in `title`, so the pointer never loses the rest.
interface ShowcaseCardNotesProps {
  id?: string;
  layout?: string;
  text: string | undefined;
}

const ShowcaseCardNotes = function ShowcaseCardNotes({
  id,
  layout = "labels",
  text,
}: ShowcaseCardNotesProps) {
  if (!text) {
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
