// Showcase-local note image selection. This is intentionally separate from the
// Note slideshow and the Notes table: the presentation spec forbids coupling the
// Showcase cards to their duplicated image logic (presentation spec §10). It
// Picks the first available image (front before back) and the distinct back for
// The flip control, both at the thumbnail size with a full-size fallback, and
// Cache-busts with the note's `updated_at`.

import type DomainTypes from "../types/domain";
import textValue from "./text";

const IMAGE_SLOTS: [string, string][] = [
    ["front", "thumbnail"],
    ["front", "full"],
    ["back", "thumbnail"],
    ["back", "full"],
  ],
  THUMBNAIL_SLOTS: [string, string][] = [
    ["front", "thumbnail"],
    ["back", "thumbnail"],
  ],
  versionedImagePath = function versionedImagePath(
    path: string | undefined,
    version: unknown,
  ): string {
    if (path === undefined || path.length === 0) {
      return "";
    }

    const hasVersion = Boolean(version);
    let separator = "?";
    if (path.includes("?")) {
      separator = "&";
    }

    if (hasVersion) {
      return `${path}${separator}v=${encodeURIComponent(textValue(version))}`;
    }
    return path;
  },
  pickNoteImage = function pickNoteImage(
    note: DomainTypes.Note | undefined,
    type: string,
    variant = "full",
  ): string {
    const localPath =
      note?.images.find(
        (image) => image.type === type && image.variant === variant,
      )?.localPath ?? undefined;

    return versionedImagePath(localPath, note?.updated_at);
  },
  // The first resolvable image, in the presentation order: front (thumbnail, then
  // Full), then back (thumbnail, then full). Returns `{ path, type, variant }` so
  // The card knows which side it is showing, or undefined when the note has none.
  firstNoteImageIn = function firstNoteImageIn(
    note: DomainTypes.Note | undefined,
    slots: readonly (readonly [string, string])[],
  ): { path: string; type: string; variant: string } | undefined {
    for (const [type, variant] of slots) {
      const path = pickNoteImage(note, type, variant);

      if (path) {
        return { path, type, variant };
      }
    }

    return undefined;
  },
  firstAvailableNoteImage = function firstAvailableNoteImage(
    note: DomainTypes.Note | undefined,
  ): { path: string; type: string; variant: string } | undefined {
    return firstNoteImageIn(note, IMAGE_SLOTS);
  },
  // Card photos stay on thumbnails alone. A note without a thumbnail waits for
  // The flip or preview instead of pulling a full-size scan onto every card.
  firstThumbnailNoteImage = function firstThumbnailNoteImage(
    note: DomainTypes.Note | undefined,
  ): { path: string; type: string; variant: string } | undefined {
    return firstNoteImageIn(note, THUMBNAIL_SLOTS);
  },
  // The back face's path, thumbnail first with a full-size fallback. The flip
  // Control only exists when this is a distinct back beside a front.
  pickBackImage = function pickBackImage(
    note: DomainTypes.Note | undefined,
  ): string {
    return (
      pickNoteImage(note, "back", "thumbnail") || pickNoteImage(note, "back")
    );
  },
  showcaseImagesModule = {
    firstAvailableNoteImage,
    firstThumbnailNoteImage,
    pickBackImage,
    pickNoteImage,
    versionedImagePath,
  };

export default showcaseImagesModule;
