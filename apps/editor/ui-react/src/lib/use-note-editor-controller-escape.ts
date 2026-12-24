import domTypeGuards from "./dom-guards";
import editableElementModule from "./editable-element";

interface EditorEscapeContext {
  readonly closeEditorRef: LockedReferenceObject<(() => void) | undefined>;
  readonly confirmOpenRef: LockedReferenceObject<boolean>;
  readonly editorImagePreviewOpenRef: LockedReferenceObject<boolean>;
  readonly editorOverlayRef: LockedReferenceObject<LockedHTMLElement | null>;
  readonly guardEditorExit: (action: () => void) => void;
}

const { isEditableElement } = editableElementModule,
  doesBlurFocusedEditorField = function doesBlurFocusedEditorField(
    activeElement: LockedElement | null,
    overlay: LockedHTMLElement | null,
  ): boolean {
    const fieldFocused =
      activeElement !== null &&
      isEditableElement(activeElement) &&
      overlay?.contains(domTypeGuards.requireNode(activeElement)) === true;
    if (fieldFocused && activeElement instanceof HTMLElement) {
      activeElement.blur();
      return true;
    }
    return false;
  },
  doesIgnoreEditorEscape = function doesIgnoreEditorEscape(
    activeElement: LockedElement | null,
    context: EditorEscapeContext,
  ): boolean {
    return (
      context.editorImagePreviewOpenRef.current ||
      doesBlurFocusedEditorField(
        activeElement,
        context.editorOverlayRef.current,
      )
    );
  },
  handleEditorEscape = function handleEditorEscape(
    event: LockedDOMKeyboardEvent,
    context: EditorEscapeContext,
  ): void {
    if (event.key !== "Escape" || context.confirmOpenRef.current) {
      return;
    }
    // While a confirmation is open, Escape belongs to the dialog.
    const { activeElement } = document;
    // The editor's Image popover is a layer above the editor and owns
    // Escape while it is open, whoever holds focus: the press must close
    // The preview rather than the draft underneath.
    if (doesIgnoreEditorEscape(activeElement, context)) {
      return;
    }
    context.guardEditorExit(() => context.closeEditorRef.current?.());
  },
  editorEscapeModule = {
    handleEditorEscape,
  };

export default editorEscapeModule;
