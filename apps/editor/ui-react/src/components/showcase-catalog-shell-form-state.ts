"use no memo";

import { type Dispatch, type SetStateAction, useRef, useState } from "react";
import type DomainTypes from "../types/domain";
import showcaseTreeModule from "../lib/showcase-tree";
import textValue from "../lib/text";

interface ShellEntryDetails {
  readonly denomination: string;
  readonly issue_date: string;
  readonly notes: string;
  readonly source: string;
}

interface ShellEntryOptions {
  readonly catalogNumbers: readonly string[];
  readonly denomination: string;
  readonly editing: boolean;
  readonly issueDate: string;
  readonly notes: string;
  readonly source: string;
}

interface SubmitShellOptions {
  readonly entries: readonly DomainTypes.CatalogEntry[];
  readonly onAdd:
    | ((entries: readonly DomainTypes.CatalogEntry[]) => Promise<void> | void)
    | undefined;
  readonly onClose: (() => void) | undefined;
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
}

interface CatalogShellFieldValues {
  readonly catalogs: string;
  readonly denomination: string;
  readonly issueDate: string;
  readonly notes: string;
  readonly source: string;
}

type CatalogShellFieldSetter = Dispatch<
  SetStateAction<CatalogShellFieldValues>
>;

interface CatalogShellFieldHandlers {
  readonly onCatalogsChange: (value: string) => void;
  readonly onDenominationChange: (value: string) => void;
  readonly onIssueDateChange: (value: string) => void;
  readonly onNotesChange: (value: string) => void;
  readonly onSourceChange: (value: string) => void;
}

type CatalogShellFieldsState = CatalogShellFieldValues &
  CatalogShellFieldHandlers & {
    readonly catalogNumbers: readonly string[];
    readonly entryCount: number;
    readonly firstFieldReference: LockedReferenceObject<LockedHTMLInputElement | null>;
    readonly isEditing: boolean;
  };

interface CatalogShellBusyState {
  readonly busy: boolean;
  readonly error: string;
  readonly setBusy: (isBusy: boolean) => void;
  readonly setError: (message: string) => void;
}

interface CatalogShellStatusState {
  readonly busy: boolean;
  readonly canSubmit: boolean;
  readonly error: string;
  readonly preview: DomainTypes.CatalogEntry;
  readonly previewIdentity: string;
  readonly submit: (
    event: LockedReactFormEvent<LockedHTMLFormElement>,
  ) => Promise<void>;
}

interface ShowcaseCatalogShellFormProperties {
  readonly entry?: DomainTypes.CatalogEntry;
  readonly onAdd?: (
    entries: readonly DomainTypes.CatalogEntry[],
  ) => Promise<void> | void;
  readonly onClose?: () => void;
  readonly parentLabel?: string;
  readonly submitLabel?: string;
}

const { catalogEntryIdentity, normalizeCatalogEntry } = showcaseTreeModule,
  parseCatalogNumbers = function parseCatalogNumbers(
    raw: unknown,
  ): readonly string[] {
    return textValue(raw ?? "")
      .split(",")
      .map((value) => value.trim())
      .filter(Boolean);
  },
  resolveCatalogNumbers = function resolveCatalogNumbers(
    isEditing: boolean,
    catalogs: string,
  ): readonly string[] {
    if (isEditing) {
      if (catalogs.trim()) {
        return [catalogs.trim()];
      }
      return [];
    }
    return parseCatalogNumbers(catalogs);
  },
  resolveSubmitError = function resolveSubmitError(
    submitError: unknown,
  ): string {
    let value = "";
    if (Error.isError(submitError)) {
      value = submitError.message;
    }
    return value || "Could not add the placeholders.";
  },
  buildShellEntryDetails = function buildShellEntryDetails(
    properties: ShellEntryOptions,
  ): ShellEntryDetails {
    return {
      denomination: properties.denomination,
      issue_date: properties.issueDate,
      notes: properties.notes,
      source: properties.source,
    };
  },
  createShellEntry = function createShellEntry(
    details: ShellEntryDetails,
    catalogNumber: string | undefined,
  ): DomainTypes.CatalogEntry {
    return normalizeCatalogEntry({
      ...details,
      catalog_number: catalogNumber,
    });
  },
  buildShellEntries = function buildShellEntries(
    properties: ShellEntryOptions,
  ): readonly DomainTypes.CatalogEntry[] {
    const details = buildShellEntryDetails(properties);
    if (properties.editing) {
      return [createShellEntry(details, properties.catalogNumbers[0])];
    }
    return properties.catalogNumbers.map((catalogNumber) => {
      const returnValue = createShellEntry(details, catalogNumber);
      return returnValue;
    });
  },
  submitShellEntries = async function submitShellEntries(
    properties: SubmitShellOptions,
  ): Promise<void> {
    const add = properties.onAdd ?? ((): void => undefined),
      close = properties.onClose ?? ((): void => undefined);
    properties.setBusy(true);
    properties.setError("");
    try {
      await add(properties.entries);
      close();
    } catch (submitError) {
      properties.setError(resolveSubmitError(submitError));
      properties.setBusy(false);
    }
  },
  createInitialCatalogShellFields = function createInitialCatalogShellFields(
    entry: DomainTypes.CatalogEntry | undefined,
  ): CatalogShellFieldValues {
    return {
      catalogs: entry?.catalog_number ?? "",
      denomination: entry?.denomination ?? "",
      issueDate: entry?.issue_date ?? "",
      notes: entry?.notes ?? "",
      source: entry?.source ?? "",
    };
  },
  updateCatalogShellField = function updateCatalogShellField(
    setFields: CatalogShellFieldSetter,
    fieldName: keyof CatalogShellFieldValues,
    value: string,
  ): void {
    setFields((current) => ({ ...current, [fieldName]: value }));
  },
  createCatalogShellFieldHandler = function createCatalogShellFieldHandler(
    setFields: CatalogShellFieldSetter,
    fieldName: keyof CatalogShellFieldValues,
  ): (value: string) => void {
    return function handleCatalogFieldChange(value): void {
      updateCatalogShellField(setFields, fieldName, value);
    };
  },
  createCatalogShellFieldHandlers = function createCatalogShellFieldHandlers(
    setFields: CatalogShellFieldSetter,
  ): CatalogShellFieldHandlers {
    return {
      onCatalogsChange: createCatalogShellFieldHandler(setFields, "catalogs"),
      onDenominationChange: createCatalogShellFieldHandler(
        setFields,
        "denomination",
      ),
      onIssueDateChange: createCatalogShellFieldHandler(setFields, "issueDate"),
      onNotesChange: createCatalogShellFieldHandler(setFields, "notes"),
      onSourceChange: createCatalogShellFieldHandler(setFields, "source"),
    };
  },
  useCatalogShellFields = function useCatalogShellFields(
    entry: DomainTypes.CatalogEntry | undefined,
  ): CatalogShellFieldsState {
    const [fields, setFields] = useState<CatalogShellFieldValues>(() =>
        createInitialCatalogShellFields(entry),
      ),
      firstFieldReference = useRef<LockedHTMLInputElement | null>(null),
      isEditing = entry !== undefined,
      catalogNumbers = resolveCatalogNumbers(isEditing, fields.catalogs),
      entryCount = catalogNumbers.length,
      handlers = createCatalogShellFieldHandlers(setFields),
      state = { ...fields, ...handlers },
      values = {
        catalogNumbers,
        entryCount,
        firstFieldReference,
        isEditing,
      };
    return { ...state, ...values };
  },
  useCatalogShellBusyState =
    function useCatalogShellBusyState(): CatalogShellBusyState {
      const [busy, setBusy] = useState(false),
        [error, setError] = useState(""),
        state = { busy, error },
        setters = { setBusy, setError };
      return { ...state, ...setters };
    },
  createCatalogShellPreview = function createCatalogShellPreview(
    fields: CatalogShellFieldsState,
  ): DomainTypes.CatalogEntry {
    return normalizeCatalogEntry({
      catalog_number: fields.catalogNumbers[0] ?? "",
      denomination: fields.denomination,
      issue_date: fields.issueDate,
      notes: fields.notes,
      source: fields.source,
    });
  },
  buildShellEntryOptions = function buildShellEntryOptions(
    fields: CatalogShellFieldsState,
  ): ShellEntryOptions {
    return {
      catalogNumbers: fields.catalogNumbers,
      denomination: fields.denomination,
      editing: fields.isEditing,
      issueDate: fields.issueDate,
      notes: fields.notes,
      source: fields.source,
    };
  },
  createCatalogShellSubmitHandler = function createCatalogShellSubmitHandler(
    properties: ShowcaseCatalogShellFormProperties,
    fields: CatalogShellFieldsState,
    busyState: CatalogShellBusyState,
  ): (event: LockedReactFormEvent<LockedHTMLFormElement>) => Promise<void> {
    return async function handleCatalogShellSubmit(event): Promise<void> {
      event.preventDefault();
      if (fields.entryCount === 0 || busyState.busy) {
        return;
      }
      await submitShellEntries({
        entries: buildShellEntries(buildShellEntryOptions(fields)),
        onAdd: properties.onAdd,
        onClose: properties.onClose,
        setBusy: busyState.setBusy,
        setError: busyState.setError,
      });
    };
  },
  useCatalogShellStatus = function useCatalogShellStatus(
    properties: ShowcaseCatalogShellFormProperties,
    fields: CatalogShellFieldsState,
  ): CatalogShellStatusState {
    const busyState = useCatalogShellBusyState(),
      preview = createCatalogShellPreview(fields),
      previewIdentity = catalogEntryIdentity(preview),
      canSubmit = fields.entryCount > 0 && !busyState.busy,
      submit = createCatalogShellSubmitHandler(properties, fields, busyState);
    return {
      busy: busyState.busy,
      canSubmit,
      error: busyState.error,
      preview,
      previewIdentity,
      submit,
    };
  },
  catalogShellFormStateModule = {
    useCatalogShellFields,
    useCatalogShellStatus,
  };

export default catalogShellFormStateModule;
