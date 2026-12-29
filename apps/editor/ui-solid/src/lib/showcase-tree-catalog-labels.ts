import type DomainTypes from "../types/domain";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeWalkModule from "./showcase-tree-walk";
import textValue from "./text";

const {
    formatShowcaseCatalogNumber: formatShowcaseCatalogNumberSolid,
    showcaseNoteDisplayParts: showcaseNoteDisplayPartsSolid,
    showcaseNoteTitleParts: showcaseNoteTitlePartsSolid,
  } = showcaseNoteLabelsModule,
  { isCatalogEntry: isCatalogEntrySolid } = showcaseTreeWalkModule,
  textSolid = (valueSolid: unknown): string => textValue(valueSolid).trim(),
  // The entry's shortest identity, for the empty well and a manager's heading:
  // The catalog value, else the denomination, else "Unidentified".
  catalogEntryIdentitySolid = function catalogEntryIdentitySolid(
    entrySolid: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    return (
      formatShowcaseCatalogNumberSolid({ value: entrySolid?.catalog_number }) ||
      (entrySolid?.denomination ?? "").trim() ||
      "Unidentified"
    );
  },
  // One label for a card of any kind, shared by drag announcements, the spring
  // Drawer, and the move dialog. Catalog entries and notes have no `name`.
  showcaseNodeLabelSolid = function showcaseNodeLabelSolid(
    nodeSolid?: DomainTypes.ShowcaseNode,
  ): string {
    if (!nodeSolid) {
      return "item";
    }

    if (nodeSolid.node_type === "note") {
      return (
        showcaseNoteDisplayPartsSolid(nodeSolid.note ?? {}).join(" ") || "note"
      );
    }

    if (isCatalogEntrySolid(nodeSolid)) {
      return catalogEntryIdentitySolid(nodeSolid.entry);
    }

    return nodeSolid.name ?? "item";
  },
  showcaseNodeTypeLabelSolid = function showcaseNodeTypeLabelSolid(
    nodeSolid?: DomainTypes.ShowcaseNode,
  ): string {
    if (!nodeSolid) {
      return "Item";
    }

    if (nodeSolid.node_type === "note") {
      return "Note";
    }

    if (isCatalogEntrySolid(nodeSolid)) {
      return "Placeholder";
    }

    if (nodeSolid.node_type === "grouping") {
      return "Grouping";
    }
    return "Category";
  },
  // The entry's one-line caption for cards, previews, and the editor: catalog
  // Value · date · denomination, falling back to the identity when the entry
  // Carries no details.
  // `compact` is the small card's `P17` form of the catalog value.
  catalogEntryCaptionSolid = function catalogEntryCaptionSolid({
    compact: compactSolid,
    entry: entrySolid,
  }: {
    readonly compact?: boolean;
    readonly entry?: Readonly<Partial<DomainTypes.CatalogEntry>>;
  } = {}): string {
    return (
      showcaseNoteTitlePartsSolid(entrySolid, { compact: compactSolid }).join(
        " · ",
      ) || catalogEntryIdentitySolid(entrySolid)
    );
  },
  // The entry's identity for accessible names and managers: its own catalog
  // Metadata, because the position and the record are independent. Falls back to
  // The denomination, then to "Unidentified".
  catalogEntryLabelSolid = function catalogEntryLabelSolid(
    entrySolid: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    const catalogSolid = formatShowcaseCatalogNumberSolid({
        value: entrySolid?.catalog_number,
      }),
      denominationSolid = (entrySolid?.denomination ?? "").trim(),
      issueDateSolid = (entrySolid?.issue_date ?? "").trim(),
      identitySolid = catalogEntryIdentitySolid(entrySolid);
    let valueSolid = "";
    if (catalogSolid) {
      valueSolid = denominationSolid;
    }
    {
      const detailsSolid = [valueSolid, issueDateSolid].filter(Boolean);

      return [identitySolid, ...detailsSolid].join(", ");
    }
  },
  // One entry's catalog metadata as the wire shape carries it: five trimmed
  // Strings. A partial entry feeds it. Notes are the entry's own reminder, never
  // The linked Note's notes field.
  normalizeCatalogEntrySolid = function normalizeCatalogEntrySolid(
    entrySolid: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): DomainTypes.CatalogEntry {
    return {
      catalog_number: textSolid(entrySolid?.catalog_number),
      denomination: textSolid(entrySolid?.denomination),
      issue_date: textSolid(entrySolid?.issue_date),
      notes: textSolid(entrySolid?.notes),
      source: textSolid(entrySolid?.source),
    };
  },
  // Metadata equality ignores surrounding whitespace, the only difference the
  // Form can introduce without meaning a change.
  isSameCatalogEntrySolid = function isSameCatalogEntrySolid(
    leftSolid: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
    rightSolid: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): boolean {
    const normalizedLeftSolid = normalizeCatalogEntrySolid(leftSolid),
      normalizedRightSolid = normalizeCatalogEntrySolid(rightSolid);

    return (
      normalizedLeftSolid.catalog_number ===
        normalizedRightSolid.catalog_number &&
      normalizedLeftSolid.denomination === normalizedRightSolid.denomination &&
      normalizedLeftSolid.issue_date === normalizedRightSolid.issue_date &&
      normalizedLeftSolid.notes === normalizedRightSolid.notes &&
      normalizedLeftSolid.source === normalizedRightSolid.source
    );
  },
  showcaseTreeCatalogLabelsModuleSolid = {
    catalogEntryCaption: catalogEntryCaptionSolid,
    catalogEntryIdentity: catalogEntryIdentitySolid,
    catalogEntryLabel: catalogEntryLabelSolid,
    isSameCatalogEntry: isSameCatalogEntrySolid,
    normalizeCatalogEntry: normalizeCatalogEntrySolid,
    showcaseNodeLabel: showcaseNodeLabelSolid,
    showcaseNodeTypeLabel: showcaseNodeTypeLabelSolid,
  };

export default showcaseTreeCatalogLabelsModuleSolid;
