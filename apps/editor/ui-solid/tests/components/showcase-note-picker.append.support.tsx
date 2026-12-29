/* oxlint-disable unicorn-js/consistent-arrow-return-style -- The showcase-note-picker append support suite mirrors the React scenarios and shares their fixtures and assertions. */
import { render, screen, within } from "../support/solid-testing-library";
import type { ComponentProps } from "solid-js";
import type DomainTypes from "../../src/types/domain";
import MemoryRouter from "../support/memory-router";
import ShowcaseNotePicker from "../../src/components/showcase-note-picker";
import domTypeGuards from "../../src/lib/dom-guards";
import fixturesModule from "../support/fixtures";
import userEvent from "@testing-library/user-event";
import { vi } from "vitest";

const { makeCollection, makeNote, makeShowcaseNode } = fixturesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
  },
  THIRD_NOTE_ID = 3,
  collections = [makeCollection({ id: 1, name: "Kingdom" })],
  note = function note(
    id: number,
    overrides: Readonly<Partial<DomainTypes.Note>> = {},
  ): DomainTypes.Note {
    return makeNote({
      catalog_number: "22",
      collection_name: "Kingdom",
      denomination: `Note ${id}`,
      id,
      images: [],
      issue_date: "1917",
      owned: true,
      updated_at: `rev${id}`,
      ...overrides,
    });
  },
  requireElement = function requireElement(
    element: LockedElement | null | undefined,
  ): Element {
    if (!element) {
      throw new Error("expected element");
    }

    return domTypeGuards.requireElement(element);
  },
  renderEmbedded = function renderEmbedded(
    properties: Readonly<
      Partial<ComponentProps<typeof ShowcaseNotePicker>>
    > = {},
  ): ReturnType<typeof render> {
    return render(() => (
      <MemoryRouter>
        <ShowcaseNotePicker
          collections={collections}
          embedded
          node={makeShowcaseNode({ id: 10, name: "Pick 22a" })}
          onAdd={vi.fn()}
          onClose={vi.fn<() => void>()}
          {...properties}
        />
      </MemoryRouter>
    ));
  },
  chooseNotesAndAdd = async function chooseNotesAndAdd(
    onAdd: ComponentProps<typeof ShowcaseNotePicker>["onAdd"],
  ): Promise<void> {
    const user = userEvent.setup();
    renderEmbedded({ onAdd });

    {
      const region = await screen.findByRole("region", { name: "Add notes" });

      await user.click(
        within(region).getByRole("checkbox", { name: /Note 1/ }),
      );
      await user.click(
        within(region).getByRole("checkbox", { name: /Note 3/ }),
      );
      await user.click(
        within(region).getByRole("button", { name: "Add selected (2)" }),
      );
    }
  },
  support = {
    THIRD_NOTE_ID,
    chooseNotesAndAdd,
    collections,
    note,
    renderEmbedded,
    requireElement,
    setupTest,
  };

export default support;
