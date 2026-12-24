import noteCounterEditingModule from "./note-counter-editing";

interface NoteCounterProperties {
  readonly addMode?: boolean;
  readonly canGoNext?: boolean;
  readonly canGoPrevious?: boolean;
  readonly counterTitle?: string;
  readonly countNoun?: string;
  readonly jumpLabel?: string;
  readonly nextLabel?: string;
  readonly onJump?: (position: number | undefined) => void;
  readonly onNext?: () => void;
  readonly onPrevious?: () => void;
  readonly position?: number;
  readonly previousLabel?: string;
  readonly separator?: string;
  readonly showArrows?: boolean;
  readonly total?: number;
  readonly valueRole?: "textbox" | "spinbutton";
  readonly variant?: "light" | "dark";
}

interface SpinbuttonProperties {
  readonly "aria-valuemax": number;
  readonly "aria-valuemin": number;
  readonly "aria-valuenow": number;
  readonly "aria-valuetext": string;
}

interface EditableCounterPropertiesOptions {
  readonly beginEdit: () => void;
  readonly editable: boolean;
  readonly editing: boolean;
  readonly jumpLabel: string;
  readonly spinbuttonProps: SpinbuttonProperties | undefined;
  readonly valueRole: "textbox" | "spinbutton";
}

interface EditableCounterAttributes {
  readonly "aria-label": string;
  readonly "aria-valuemax"?: number | undefined;
  readonly "aria-valuemin"?: number | undefined;
  readonly "aria-valuenow"?: number | undefined;
  readonly "aria-valuetext"?: string | undefined;
  readonly onClick: () => void;
  readonly onFocus: () => void;
  readonly role: "spinbutton" | "textbox";
  readonly tabIndex: number;
}

interface EditableCounterProperties {
  readonly attributes: EditableCounterAttributes;
  readonly elementClass: string;
}

interface NoteCounterClasses {
  readonly rootClassName: string;
  readonly showArrowControls: boolean;
  readonly valueClassName: string;
}

type NoteCounterEditingState = ReturnType<
  typeof noteCounterEditingModule.useNoteCounterEditing
>;

type NoteCounterModel = NoteCounterEditingState &
  NoteCounterProperties & {
    readonly editableProperties: EditableCounterProperties | undefined;
    readonly rootClassName: string;
    readonly showArrowControls: boolean;
    readonly valueClassName: string;
  };

const { useNoteCounterEditing } = noteCounterEditingModule,
  noteCounterRootClassName = function noteCounterRootClassName(
    variant: "light" | "dark",
    isAddMode: boolean,
  ): string {
    if (variant === "dark") {
      return "counter-pill note-counter note-counter--dark";
    }
    if (isAddMode) {
      return "note-nav-group note-counter note-counter--add";
    }
    return "note-nav-group note-counter";
  },
  noteCounterValueClassName = function noteCounterValueClassName(
    variant: "light" | "dark",
    isAddMode: boolean,
  ): string {
    return [
      variant === "light" && "note-nav-counter",
      "note-counter-value",
      isAddMode && "note-counter-value--add",
    ]
      .filter(Boolean)
      .join(" ");
  },
  // The number alone is the editable value; the total stays beside it so a
  // Textbox never exposes "3 / 12" as its value. A positional caller (the
  // Image popover's page counter) asks for a spinbutton instead, so assistive
  // Tech hears a position rather than an anonymous text field.
  resolveSpinbuttonProperties = function resolveSpinbuttonProperties(
    valueRole: "textbox" | "spinbutton",
    total: number,
    position: number | undefined,
  ): SpinbuttonProperties | undefined {
    if (valueRole !== "spinbutton") {
      return undefined;
    }
    return {
      "aria-valuemax": total,
      "aria-valuemin": 1,
      "aria-valuenow": position ?? 1,
      "aria-valuetext": `${position ?? 1} of ${total}`,
    };
  },
  resolveEditableProperties = function resolveEditableProperties(
    options: EditableCounterPropertiesOptions,
  ): EditableCounterProperties | undefined {
    if (!options.editable || options.editing) {
      return undefined;
    }
    return {
      attributes: {
        "aria-label": options.jumpLabel,
        ...options.spinbuttonProps,
        onClick: options.beginEdit,
        onFocus: options.beginEdit,
        role: options.valueRole,
        tabIndex: 0,
      },
      elementClass: "note-counter-value--editable",
    };
  },
  buildNoteCounterClasses = function buildNoteCounterClasses(
    properties: NoteCounterProperties,
  ): NoteCounterClasses {
    const variant = properties.variant ?? "light",
      isAddMode = properties.addMode ?? false,
      total = properties.total ?? 0;
    return {
      rootClassName: noteCounterRootClassName(variant, isAddMode),
      showArrowControls: (properties.showArrows ?? true) && total > 0,
      valueClassName: noteCounterValueClassName(variant, isAddMode),
    };
  },
  buildNoteCounterValueProperties = function buildNoteCounterValueProperties(
    properties: NoteCounterProperties,
    editing: NoteCounterEditingState,
  ): EditableCounterProperties | undefined {
    const valueRole = properties.valueRole ?? "textbox",
      total = properties.total ?? 0,
      jumpLabel = properties.jumpLabel ?? "Note position";
    return resolveEditableProperties({
      beginEdit: editing.beginEdit,
      editable: editing.editable,
      editing: editing.editing,
      jumpLabel,
      spinbuttonProps: resolveSpinbuttonProperties(
        valueRole,
        total,
        properties.position,
      ),
      valueRole,
    });
  },
  useNoteCounterModel = function useNoteCounterModel(
    properties: NoteCounterProperties,
  ): NoteCounterModel {
    const editing = useNoteCounterEditing({
      addMode: properties.addMode ?? false,
      onJump: properties.onJump,
      position: properties.position,
      total: properties.total ?? 0,
    });
    return {
      ...properties,
      ...editing,
      ...buildNoteCounterClasses(properties),
      editableProperties: buildNoteCounterValueProperties(properties, editing),
    };
  },
  noteCounterModelModule = {
    useNoteCounterModel,
  };

export default noteCounterModelModule;
