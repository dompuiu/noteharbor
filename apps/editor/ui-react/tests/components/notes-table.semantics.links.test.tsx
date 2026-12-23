import { describe, expect, test, vi } from "vitest";
import runWithSetupModule from "../support/run-with-setup";
import { screen } from "@testing-library/react";
import semanticsSupport from "./notes-table.semantics.support";
import userEvent from "@testing-library/user-event";

const { currentHash, openSourceLink, renderTable, setupTest } =
  semanticsSupport;

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createNote: vi.fn(),
      deleteNote: vi.fn(),
      getNote: vi.fn(),
      getNotes: vi.fn(),
      getTags: vi.fn(),
      moveNote: vi.fn(),
      reorderNotes: vi.fn(),
      scrapePreview: vi.fn(),
      updateNote: vi.fn(),
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/collections", () => {
  const returnValue = {
    default: {
      useCollections: (): {
        collections: { id: number; is_default: number; name: string }[];
      } => {
        const returnValue = {
          collections: [{ id: 1, is_default: 1, name: "Test" }],
        };
        return returnValue;
      },
    },
  };
  return returnValue;
});

vi.mock("../../src/lib/use-virtualizer", async () => {
  const { default: virtualizerModule } =
    await import("./notes-table.semantics.virtualizer");
  return virtualizerModule;
});

describe("notes table semantics", () => {
  test("the denomination links to the note's source URL, not the note", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await openSourceLink(user);

      expect(currentHash()).not.toContain("slideshow");
    });
  });

  test("a note without a source URL renders its denomination as text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderTable();
      await screen.findByText("BBBB");

      expect(
        screen.queryByRole("link", { name: "BBBB" }),
      ).not.toBeInTheDocument();
    });
  });

  test("the source URL stays reachable from the row menu", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const user = userEvent.setup();
      renderTable();
      await screen.findByText("AAAA");

      await user.click(
        screen.getByRole("button", { name: "Actions for AAAA" }),
      );

      {
        const source = await screen.findByRole("menuitem", {
          name: "Open source",
        });

        expect(source).toHaveAttribute("href", "https://example.test/aaaa");
      }
    });
  });
});
