import { describe, expect, test, vi } from "vitest";
import { screen, within } from "./support/solid-testing-library";
import catalogAssertionsModule from "./app.showcase-catalog.assertions";
import catalogSupportModule from "./app.showcase-catalog.support";
import runWithSetupModule from "./support/run-with-setup";
import userEvent from "@testing-library/user-event";

var { expectCatalogCardTabPath } = catalogAssertionsModule,
  { openShowcase, requireElement, setupTest } = catalogSupportModule,
  cardBodyLeadsThen = async function cardBodyLeadsThen(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await openShowcase();

    await expectCatalogCardTabPath(user, container);
    await user.tab();

    {
      const nextCard = within(
        requireElement(
          container.querySelector<HTMLElement>(
            '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="31"])',
          ),
        ),
      ).getByRole("button", { name: /^Pick 23b · 1919 · 2 lei$/ });

      expect(nextCard).toHaveFocus();
    }
  },
  railLayoutWalksSame = async function railLayoutWalksSame(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await openShowcase();

    await user.click(
      within(screen.getByRole("group", { name: "Card layout" })).getByRole(
        "radio",
        { name: "Auction rail" },
      ),
    );
    await expectCatalogCardTabPath(user, container);
  },
  unseenShellTargets = function unseenShellTargets(
    container: LockedHTMLElement,
  ): { readonly card: HTMLElement; readonly trigger: HTMLElement } {
    const cell = requireElement(
      container.querySelector<HTMLElement>(
        '.showcase-reorder-cell:has(.showcase-catalog-cell[data-showcase-node-id="22"])',
      ),
    );
    return {
      card: within(cell).getByRole("button", {
        name: /Pick 25d .* is unseen/,
      }),
      trigger: within(cell).getByRole("button", {
        name: "Actions for Pick 25d",
      }),
    };
  },
  unseenShellWalksBody = async function unseenShellWalksBody(): Promise<void> {
    const user = userEvent.setup(),
      { container } = await openShowcase(),
      { card, trigger } = unseenShellTargets(container);

    card.focus();

    expect(card).toHaveFocus();

    await user.tab();

    expect(trigger).toHaveFocus();
  },
  registerKeyboardPathThroughA = function registerKeyboardPathThroughA(): void {
    // Tab walks the card body first (the slideshow opener), then the dots, then
    // The ownership footer; arrow keys already move the card focus, so the
    // Picture is never a dead end. Focus never lands on the drag grip.
    test("the card body leads, then the actions menu, then the ownership label", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, cardBodyLeadsThen);
    });

    test("the rail layout walks the same path", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, railLayoutWalksSame);
    });
  },
  registerKeyboardPathThroughB = function registerKeyboardPathThroughB(): void {
    test("an unseen shell walks its body, then its dots", async () => {
      expect.hasAssertions();

      await runWithSetupModule(setupTest, unseenShellWalksBody);
    });
  };

// The catalog checklist tests drive the real shell (sidebar + routes) with the
// Web API mocked. The other screens are stubbed so the assertions land on the
// Showcase canvas, the ownership menu, the finder, and Slideshow.
vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-catalog.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-catalog.component-mocks");
  return componentMocks.noteEditForm;
});

describe("the keyboard path through a catalog card", () => {
  registerKeyboardPathThroughA();
  registerKeyboardPathThroughB();
});
