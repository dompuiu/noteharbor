import { act, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import showcasesModule from "../../src/lib/showcases";
import { useEffect } from "react";

var { ShowcasesProvider, useShowcases } = showcasesModule,
  {
    createShowcase,
    deleteShowcase,
    getShowcases,
    renameShowcase,
    reorderShowcases,
  } = apiModule,
  { makeShowcase } = fixturesModule,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer" }),
        makeShowcase({ id: 2, name: "Vienna" }),
      ],
    });
  };

vi.mock("../../src/lib/api", () => {
  const returnValue = {
    default: {
      createShowcase: vi.fn(),
      deleteShowcase: vi.fn(),
      getShowcases: vi.fn(),
      renameShowcase: vi.fn(),
      reorderShowcases: vi.fn(),
    },
  };
  return returnValue;
});

type TestShowcasesContext = ReturnType<typeof useShowcases> & {
  // The provider forwards the optional name to `createShowcase`'s API, which
  // Defaults it; the context type is stricter than the call it wraps.
  createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
};

// A tiny consumer that surfaces the context controls so tests can drive them
// And read back the state the provider hands out.
const contextState: { current: TestShowcasesContext | undefined } = {
    current: undefined,
  },
  Probe = function Probe() {
    const value = useShowcases() as TestShowcasesContext;
    useEffect(() => {
      contextState.current = value;
    });
    return (
      <>
        <output data-testid="names">
          {value.showcases.map((showcase) => showcase.name).join(",")}
        </output>
      </>
    );
  },
  renderProvider = function renderProvider() {
    return render(
      <ShowcasesProvider>
        <Probe />
      </ShowcasesProvider>,
    );
  },
  requireContext = function requireContext(): TestShowcasesContext {
    if (!contextState.current) {
      throw new Error("Showcases context is not mounted");
    }

    return contextState.current;
  };

describe("showcases provider", () => {
  test("loads the showcases on mount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();

      await expect(
        screen.findByText("Summer,Vienna"),
      ).resolves.toBeInTheDocument();
      expect(getShowcases).toHaveBeenCalledTimes(1);
    });
  });

  test("creating a showcase appends it without refetching the whole list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");

      const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
      vi.mocked(createShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 3, name: "Showcase 3" }),
      });

      await act(async () => {
        await requireContext().createShowcase();
      });

      expect(screen.getByTestId("names")).toHaveTextContent(
        "Summer,Vienna,Showcase 3",
      );
      expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
      expect(createShowcase).toHaveBeenCalledWith(undefined);
    });
  });

  test("renaming updates the row and the sidebar without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");

      const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
      vi.mocked(renameShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 1, name: "Winter" }),
      });

      await act(async () => {
        await requireContext().renameShowcase(1, "Winter");
      });

      expect(screen.getByTestId("names")).toHaveTextContent("Winter,Vienna");
      expect(renameShowcase).toHaveBeenCalledWith(1, "Winter");
      expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("deleting removes the row and hands back the next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");

      const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase(),
      });

      let result:
        | Awaited<ReturnType<TestShowcasesContext["deleteShowcase"]>>
        | undefined;

      await act(async () => {
        result = await requireContext().deleteShowcase(1);
      });

      expect(result).toStrictEqual({ nextShowcaseId: 2 });
      expect(screen.getByTestId("names")).toHaveTextContent("Vienna");
      expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("deleting the last showcase hands back no next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");

      vi.mocked(deleteShowcase).mockResolvedValue({
        showcase: makeShowcase(),
      });

      let result:
        | Awaited<ReturnType<TestShowcasesContext["deleteShowcase"]>>
        | undefined;

      await act(async () => {
        result = await requireContext().deleteShowcase(2);
      });

      expect(result).toStrictEqual({ nextShowcaseId: undefined });
      expect(screen.getByTestId("names")).toHaveTextContent("Summer");
    });
  });

  test("reordering applies the server order without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");

      const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
      vi.mocked(reorderShowcases).mockResolvedValue({
        showcases: [
          makeShowcase({ id: 2, name: "Vienna" }),
          makeShowcase({ id: 1, name: "Summer" }),
        ],
      });

      await act(async () => {
        await requireContext().reorderShowcases([2, 1]);
      });

      expect(screen.getByTestId("names")).toHaveTextContent("Vienna,Summer");
      expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
      expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
    });
  });

  test("creating appends the server row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      renderProvider();
      await screen.findByText("Summer,Vienna");
      vi.mocked(createShowcase).mockResolvedValue({
        showcase: makeShowcase({ id: 3, name: "Showcase 3" }),
      });

      await act(async () => {
        await requireContext().createShowcase();
      });

      expect(screen.getByTestId("names")).toHaveTextContent(
        "Summer,Vienna,Showcase 3",
      );
    });
  });
});
