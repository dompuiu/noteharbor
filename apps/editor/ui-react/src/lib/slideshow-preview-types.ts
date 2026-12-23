import type DomainTypes from "../types/domain";

type PreviewItemKind = "front" | "back" | "missing";

interface PreviewItem {
  readonly alt: string;
  readonly kind: PreviewItemKind;
  readonly label: string;
  readonly src: string | undefined;
  readonly slide: string | undefined;
  readonly thumb: string | undefined;
}

interface PreviewSequenceItem extends PreviewItem {
  readonly note: DomainTypes.Note;
}

export default interface SlideshowPreviewTypes {
  readonly PreviewItem: PreviewItem;
  readonly PreviewSequenceItem: PreviewSequenceItem;
}
