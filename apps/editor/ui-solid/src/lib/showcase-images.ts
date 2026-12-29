// Showcase-local note image selection. This is intentionally separate from the
// Note slideshow and the Notes table: the presentation spec forbids coupling the
// Showcase cards to their duplicated image logic (presentation spec §10). It
// Picks the first available image (front before back) and the distinct back for
// The flip control, both at the thumbnail size with a full-size fallback, and
// Cache-busts with the note's `updated_at`.

import type DomainTypes from "../types/domain";
import textValue from "./text";

const IMAGE_SLOTSSolid: [string, string][] = [
    ["front", "thumbnail"],
    ["front", "full"],
    ["back", "thumbnail"],
    ["back", "full"],
  ],
  THUMBNAIL_SLOTSSolid: [string, string][] = [
    ["front", "thumbnail"],
    ["back", "thumbnail"],
  ],
  versionedImagePathSolid = function versionedImagePathSolid(
    pathSolid: string | undefined,
    versionSolid: unknown,
  ): string {
    if (pathSolid === undefined || pathSolid.length === 0) {
      return "";
    }

    const hasVersionSolid = Boolean(versionSolid);
    let separatorSolid = "?";
    if (pathSolid.includes("?")) {
      separatorSolid = "&";
    }

    if (hasVersionSolid) {
      return `${pathSolid}${separatorSolid}v=${encodeURIComponent(textValue(versionSolid))}`;
    }
    return pathSolid;
  },
  pickNoteImageSolid = function pickNoteImageSolid(
    noteSolid: DomainTypes.Note | undefined,
    typeSolid: string,
    variantSolid = "full",
  ): string {
    const localPathSolid =
      noteSolid?.images.find(
        (imageSolid) =>
          imageSolid.type === typeSolid && imageSolid.variant === variantSolid,
      )?.localPath ?? undefined;

    return versionedImagePathSolid(localPathSolid, noteSolid?.updated_at);
  },
  // The first resolvable image, in the presentation order: front (thumbnail, then
  // Full), then back (thumbnail, then full). Returns `{ path, type, variant }` so
  // The card knows which side it is showing, or undefined when the note has none.
  firstNoteImageInSolid = function firstNoteImageInSolid(
    noteSolid: DomainTypes.Note | undefined,
    slotsSolid: readonly (readonly [string, string])[],
  ): { path: string; type: string; variant: string } | undefined {
    for (const [typeSolid, variantSolid] of slotsSolid) {
      const pathSolid = pickNoteImageSolid(noteSolid, typeSolid, variantSolid);

      if (pathSolid) {
        return { path: pathSolid, type: typeSolid, variant: variantSolid };
      }
    }

    return undefined;
  },
  firstAvailableNoteImageSolid = function firstAvailableNoteImageSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): { path: string; type: string; variant: string } | undefined {
    return firstNoteImageInSolid(noteSolid, IMAGE_SLOTSSolid);
  },
  // Card photos stay on thumbnails alone. A note without a thumbnail waits for
  // The flip or preview instead of pulling a full-size scan onto every card.
  firstThumbnailNoteImageSolid = function firstThumbnailNoteImageSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): { path: string; type: string; variant: string } | undefined {
    return firstNoteImageInSolid(noteSolid, THUMBNAIL_SLOTSSolid);
  },
  // The back face's path, thumbnail first with a full-size fallback. The flip
  // Control only exists when this is a distinct back beside a front.
  pickBackImageSolid = function pickBackImageSolid(
    noteSolid: DomainTypes.Note | undefined,
  ): string {
    return (
      pickNoteImageSolid(noteSolid, "back", "thumbnail") ||
      pickNoteImageSolid(noteSolid, "back")
    );
  },
  showcaseImagesModuleSolid = {
    firstAvailableNoteImage: firstAvailableNoteImageSolid,
    firstThumbnailNoteImage: firstThumbnailNoteImageSolid,
    pickBackImage: pickBackImageSolid,
    pickNoteImage: pickNoteImageSolid,
    versionedImagePath: versionedImagePathSolid,
  };

export default showcaseImagesModuleSolid;
