import { describe, expect, test, vi } from "vitest";
import { screen, waitFor, within } from "@testing-library/react";
import runWithSetupModule from "./support/run-with-setup";
import showcaseGroupingsSupportModule from "./app.showcase-groupings.support";
import userEvent from "@testing-library/user-event";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.showcase-groupings.api");
  return { default: apiMock };
});

vi.mock("../src/components/notes-table", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.notesTable;
});

vi.mock("../src/components/collection-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.collectionScreen;
});

vi.mock("../src/components/import-screen", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.importScreen;
});

vi.mock("../src/components/note-edit-form", async () => {
  const { default: componentMocks } =
    await import("./app.showcase-groupings.component-mocks");
  return componentMocks.noteEditForm;
});

const {
  SHOWCASE_ROUTES,
  currentSearch,
  groupingCard,
  renderAndDrillIntoSub,
  renderAt,
  requireElement,
  setupTest,
} = showcaseGroupingsSupportModule;

describe("grouping drill navigation", () => {
  test("categories expand inline but groupings still drill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
      // Sub's own children stay hidden until Sub is opened.
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the expanded root shows its grouping cards", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
    });
  });

  test("a grouping merges its reorder chrome into one folio header", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        cell = requireElement(
          card.closest<HTMLElement>(".showcase-reorder-cell"),
        ),
        header = requireElement(
          cell.querySelector<HTMLElement>(".showcase-grouping-head"),
        );

      expect(cell.querySelector(".showcase-reorder-bar")).toBeNull();
      expect(header).toHaveTextContent("Sub");
      expect(cell.querySelector(".showcase-reorder-handle")).not.toBeNull();
      expect(
        within(header).queryByRole("button", { name: "Actions for Sub" }),
      ).not.toBeInTheDocument();
      expect(
        within(cell).getByRole("button", { name: "Actions for Sub" }),
      ).toBeInTheDocument();
    });
  });

  test("a grouping footer carries the contents while the header carries only the name", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));

      const card = await screen.findByRole("button", {
          name: "Open grouping Sub",
        }),
        cell = requireElement(
          card.closest<HTMLElement>(".showcase-reorder-cell"),
        ),
        header = requireElement(
          cell.querySelector<HTMLElement>(".showcase-grouping-head"),
        );

      // The footer carries the contents; the header carries only the name.
      expect(within(cell).getByText("1 note · 1 grouping")).toBeInTheDocument();
      expect(header).not.toHaveTextContent(/1 note/);
    });
  });

  test("clicking a grouping drills in; the breadcrumb goes back", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const breadcrumb = await renderAndDrillIntoSub();

      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
      expect(groupingCard("Sub")).toBeInTheDocument();
      expect(
        screen.queryByRole("button", { name: "Open grouping Deep" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the category segment is plain text and never navigates", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      const breadcrumb = await screen.findByRole("navigation", {
        name: "Showcase breadcrumb",
      });

      // The category has no level of its own, so it renders as text, not a
      // Control — clicking it must not leave the grouping.
      expect(
        within(breadcrumb).queryByRole("button", { name: "Summer" }),
      ).not.toBeInTheDocument();
      expect(within(breadcrumb).getByText("Summer").tagName).toBe("SPAN");
    });
  });

  test("the breadcrumb jumps straight to an ancestor grouping level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Deep" }),
      );

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("Sub"));

      await expect(
        screen.findByRole("button", { name: "Open grouping Deep" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("the showcase breadcrumb returns to the top level", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcase(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      const breadcrumb = screen.getByRole("navigation", {
        name: "Showcase breadcrumb",
      });
      await userEvent.click(within(breadcrumb).getByText("My showcase"));

      await expect(
        screen.findByRole("heading", { name: "Summer" }),
      ).resolves.toBeInTheDocument();
    });
  });

  test("a retired edit URL redirects to the view and keeps the drill", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderAt(SHOWCASE_ROUTES.showcaseEdit(1));
      await userEvent.click(
        await screen.findByRole("button", { name: "Open grouping Sub" }),
      );

      expect(groupingCard("Deep")).toBeInTheDocument();
      expect(screen.getByTestId("pathname")).toHaveTextContent(
        SHOWCASE_ROUTES.showcase(1),
      );

      await waitFor(() => {
        expect(currentSearch()).toBe("?node=20");
      });
    });
  });
});
