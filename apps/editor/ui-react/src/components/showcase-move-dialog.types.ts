interface MoveDestinationRow {
  readonly id: number | undefined;
  readonly name: string | undefined;
  readonly depth: number;
  readonly kind: string;
  readonly disabled?: boolean;
  readonly why?: string;
}

export default interface ShowcaseMoveDialogTypes {
  readonly MoveDestinationRow: MoveDestinationRow;
}
