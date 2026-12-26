"use no memo";

import { type Dispatch, type SetStateAction, useEffect, useState } from "react";
import type { NoteFormState } from "./note-form";
import noteFormHelpersModule from "./use-note-form-helpers";

interface DirtyBaselineResult {
  readonly dirty: boolean;
  readonly setBaselineSignature: Dispatch<SetStateAction<string | undefined>>;
}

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
  isFormDirty = function isFormDirty(
    baselineSignature: string | undefined,
    currentSignature: string,
    isLoading: boolean,
  ): boolean {
    return (
      !isLoading &&
      baselineSignature !== undefined &&
      currentSignature !== baselineSignature
    );
  },
  useDirtyBaseline = function useDirtyBaseline(
    editorSnapshot: () => string,
    isLoading: boolean,
  ): DirtyBaselineResult {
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
      dirty: isFormDirty(baselineSignature, currentSignature, isLoading),
      setBaselineSignature,
    };
  },
  useFormReferenceSync = function useFormReferenceSync(
    formReference: DirtyEffectsOptions["formRef"],
    form: NoteFormState,
  ): void {
    useEffect(() => {
      Reflect.set(formReference, "current", form);
    }, [form, formReference]);
  },
  useDirtyChangeEffect = function useDirtyChangeEffect(
    isDirty: boolean,
    onDirtyChange: ((isDirty: boolean) => void) | undefined,
  ): void {
    useEffect(() => {
      onDirtyChange?.(isDirty);
    }, [isDirty, onDirtyChange]);
    useEffect(() => (): void => onDirtyChange?.(false), [onDirtyChange]);
  },
  // The editor overlay keys its Escape handling off this: the Image popover
  // Layers above the editor, so the press that closes it must not also close
  // The screen (and its draft) underneath.
  useImagePreviewEffect = function useImagePreviewEffect(
    imagePreviewKey: string | undefined,
    onImagePreviewChange: ((isOpen: boolean) => void) | undefined,
  ): void {
    useEffect(() => {
      onImagePreviewChange?.(imagePreviewKey !== undefined);
    }, [imagePreviewKey, onImagePreviewChange]);
    useEffect(
      () => (): void => onImagePreviewChange?.(false),
      [onImagePreviewChange],
    );
  },
  // The scrape resolves asynchronously, so it reads the latest form from a
  // Mirror rather than from the state captured when it started.
  useDirtyEffects = function useDirtyEffects({
    dirty,
    form,
    formRef,
    imagePreviewKey,
    onDirtyChange,
    onImagePreviewChange,
  }: DirtyEffectsOptions): void {
    useFormReferenceSync(formRef, form);
    useDirtyChangeEffect(dirty, onDirtyChange);
    useImagePreviewEffect(imagePreviewKey, onImagePreviewChange);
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
