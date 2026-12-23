import type DomainTypes from "../types/domain";

interface NoteImage {
  readonly path: string;
  readonly type: string;
  readonly variant: string;
}

interface TrayNoteCardProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly current?: boolean;
  readonly inShowcase?: boolean;
  readonly note: DomainTypes.Note;
  readonly onOpenPhoto?: (
    trigger: LockedHTMLElement | undefined,
    image: NoteImage | undefined,
  ) => void;
  readonly onSelect?: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly selected?: boolean;
}

interface TrayBodyProperties {
  readonly collections: readonly DomainTypes.Collection[];
  readonly note: DomainTypes.Note;
  readonly ownership: string;
  readonly selection: string;
  readonly tags: readonly string[];
}

interface TraySelectAreaProperties {
  readonly body: TrayBodyProperties;
  readonly current: boolean;
  readonly inShowcase: boolean;
  readonly label: string;
  readonly onSelect?: (
    note: DomainTypes.Note,
    event: LockedReactMouseEvent<LockedHTMLButtonElement>,
  ) => void;
  readonly selected: boolean;
}

export default interface ShowcaseTrayNoteCardTypes {
  readonly NoteImage: NoteImage;
  readonly TrayBodyProperties: TrayBodyProperties;
  readonly TrayNoteCardProperties: TrayNoteCardProperties;
  readonly TraySelectAreaProperties: TraySelectAreaProperties;
}
