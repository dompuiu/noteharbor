import type DomainTypes from "../types/domain";
import showcaseNoteLabelsModule from "./showcase-note-labels";
import showcaseTreeWalkModule from "./showcase-tree-walk";
import textValue from "./text";

const {
    formatShowcaseCatalogNumber,
    showcaseNoteDisplayParts,
    showcaseNoteTitleParts,
  } = showcaseNoteLabelsModule,
  { isCatalogEntry } = showcaseTreeWalkModule,
  text = (value: unknown): string => textValue(value).trim(),
  // The entry's shortest identity, for the empty well and a manager's heading:
  // The catalog value, else the denomination, else "Unidentified".
  catalogEntryIdentity = function catalogEntryIdentity(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    return (
      formatShowcaseCatalogNumber({ value: entry?.catalog_number }) ||
      (entry?.denomination ?? "").trim() ||
      "Unidentified"
    );
  },
  // One label for a card of any kind, shared by drag announcements, the spring
  // Drawer, and the move dialog. Catalog entries and notes have no `name`.
  showcaseNodeLabel = function showcaseNodeLabel(
    node?: DomainTypes.ShowcaseNode,
  ): string {
    if (!node) {
      return "item";
    }

    if (node.node_type === "note") {
      return showcaseNoteDisplayParts(node.note ?? {}).join(" ") || "note";
    }

    if (isCatalogEntry(node)) {
      return catalogEntryIdentity(node.entry);
    }

    return node.name ?? "item";
  },
  showcaseNodeTypeLabel = function showcaseNodeTypeLabel(
    node?: DomainTypes.ShowcaseNode,
  ): string {
    if (!node) {
      return "Item";
    }

    if (node.node_type === "note") {
      return "Note";
    }

    if (isCatalogEntry(node)) {
      return "Placeholder";
    }

    if (node.node_type === "grouping") {
      return "Grouping";
    }
    return "Category";
  },
  // The entry's one-line caption for cards, previews, and the editor: catalog
  // Value · date · denomination, falling back to the identity when the entry
  // Carries no details.
  // `compact` is the small card's `P17` form of the catalog value.
  catalogEntryCaption = function catalogEntryCaption({
    compact,
    entry,
  }: {
    readonly compact?: boolean;
    readonly entry?: Readonly<Partial<DomainTypes.CatalogEntry>>;
  } = {}): string {
    return (
      showcaseNoteTitleParts(entry, { compact }).join(" · ") ||
      catalogEntryIdentity(entry)
    );
  },
  // The entry's identity for accessible names and managers: its own catalog
  // Metadata, because the position and the record are independent. Falls back to
  // The denomination, then to "Unidentified".
  catalogEntryLabel = function catalogEntryLabel(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): string {
    const catalog = formatShowcaseCatalogNumber({
        value: entry?.catalog_number,
      }),
      denomination = (entry?.denomination ?? "").trim(),
      issueDate = (entry?.issue_date ?? "").trim(),
      identity = catalogEntryIdentity(entry);
    let value = "";
    if (catalog) {
      value = denomination;
    }
    {
      const details = [value, issueDate].filter(Boolean);

      return [identity, ...details].join(", ");
    }
  },
  // One entry's catalog metadata as the wire shape carries it: five trimmed
  // Strings. A partial entry feeds it. Notes are the entry's own reminder, never
  // The linked Note's notes field.
  normalizeCatalogEntry = function normalizeCatalogEntry(
    entry: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): DomainTypes.CatalogEntry {
    return {
      catalog_number: text(entry?.catalog_number),
      denomination: text(entry?.denomination),
      issue_date: text(entry?.issue_date),
      notes: text(entry?.notes),
      source: text(entry?.source),
    };
  },
  // Metadata equality ignores surrounding whitespace, the only difference the
  // Form can introduce without meaning a change.
  isSameCatalogEntry = function isSameCatalogEntry(
    left: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
    right: Readonly<Partial<DomainTypes.CatalogEntry>> | undefined,
  ): boolean {
    const normalizedLeft = normalizeCatalogEntry(left),
      normalizedRight = normalizeCatalogEntry(right);

    return (
      normalizedLeft.catalog_number === normalizedRight.catalog_number &&
      normalizedLeft.denomination === normalizedRight.denomination &&
      normalizedLeft.issue_date === normalizedRight.issue_date &&
      normalizedLeft.notes === normalizedRight.notes &&
      normalizedLeft.source === normalizedRight.source
    );
  },
  showcaseTreeCatalogLabelsModule = {
    catalogEntryCaption,
    catalogEntryIdentity,
    catalogEntryLabel,
    isSameCatalogEntry,
    normalizeCatalogEntry,
    showcaseNodeLabel,
    showcaseNodeTypeLabel,
  };

export default showcaseTreeCatalogLabelsModule;
