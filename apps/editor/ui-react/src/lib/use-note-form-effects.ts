import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import type { NoteFormState } from "./note-form";
import noteFormHelpersModule from "./use-note-form-helpers";

interface DirtyEffectsOptions {
  readonly dirty: boolean;
  readonly form: NoteFormState;
  readonly formRef: { readonly current: NoteFormState };
  readonly imagePreviewKey: string | undefined;
  readonly onDirtyChange: ((isDirty: boolean) => void) | undefined;
  readonly onImagePreviewChange: ((isOpen: boolean) => void) | undefined;
}

interface ReadyEffectsOptions {
  readonly firstFieldRef: { readonly current: LockedHTMLInputElement | null };
  readonly loading: boolean;
  readonly noteId: number | string | undefined;
  readonly onReady: (() => void) | undefined;
}

const { baselineFor } = noteFormHelpersModule,
  useDirtyBaseline = function useDirtyBaseline(
    editorSnapshot: () => string,
    isLoading: boolean,
  ): {
    dirty: boolean;
    setBaselineSignature: Dispatch<SetStateAction<string | undefined>>;
  } {
    const currentSignature = editorSnapshot(),
      [baselineSignature, setBaselineSignature] = useState<
        string | undefined
      >(),
      [baselineLoading, setBaselineLoading] = useState(isLoading);
    if (baselineLoading !== isLoading) {
      setBaselineLoading(isLoading);
      setBaselineSignature(baselineFor(isLoading, currentSignature));
    }
    return {
      dirty:
        !isLoading &&
        baselineSignature !== undefined &&
        currentSignature !== baselineSignature,
      setBaselineSignature,
    };
  },
  useDirtyEffects = function useDirtyEffects({
    dirty,
    form,
    formRef,
    imagePreviewKey,
    onDirtyChange,
    onImagePreviewChange,
  }: DirtyEffectsOptions): void {
    // The scrape resolves asynchronously, so it reads the latest form from a
    // Mirror rather than from the state captured when it started.
    useEffect(() => {
      Reflect.set(formRef, "current", form);
    }, [form, formRef]);

    useEffect(() => {
      onDirtyChange?.(dirty);
    }, [dirty, onDirtyChange]);

    useEffect(() => (): void => onDirtyChange?.(false), [onDirtyChange]);

    // The editor overlay keys its Escape handling off this: the Image popover
    // Layers above the editor, so the press that closes it must not also close
    // The screen (and its draft) underneath.
    useEffect(() => {
      onImagePreviewChange?.(imagePreviewKey !== undefined);
    }, [imagePreviewKey, onImagePreviewChange]);

    useEffect(
      () => (): void => onImagePreviewChange?.(false),
      [onImagePreviewChange],
    );
  },
  useReadyEffects = function useReadyEffects({
    firstFieldRef,
    loading,
    noteId,
    onReady,
  }: ReadyEffectsOptions): void {
    useEffect(() => {
      if (!loading) {
        onReady?.();
      }
    }, [loading, onReady]);

    useEffect(() => {
      if (loading) {
        return;
      }

      firstFieldRef.current?.focus();
    }, [firstFieldRef, loading, noteId]);
  },
  noteFormEffectsModule = {
    useDirtyBaseline,
    useDirtyEffects,
    useReadyEffects,
  };

export default noteFormEffectsModule;
