import { type JSX, useEffect } from "react";
import { act, render, screen } from "@testing-library/react";
import { describe, expect, test, vi } from "vitest";
import type DomainTypes from "../../src/types/domain";
import apiModule from "../../src/lib/api";
import fixturesModule from "../support/fixtures";
import runWithSetupModule from "../support/run-with-setup";
import showcasesModule from "../../src/lib/showcases";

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
  readonly createShowcase: (name?: string) => Promise<DomainTypes.Showcase>;
};

type DeleteResults = (
  | Awaited<ReturnType<TestShowcasesContext["deleteShowcase"]>>
  | undefined
)[];

// A tiny consumer that surfaces the context controls so tests can drive them
// And read back the state the provider hands out.
const contextState: { current: TestShowcasesContext | undefined } = {
    current: undefined,
  },
  Probe = function Probe(): JSX.Element {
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
  renderProvider = function renderProvider(): ReturnType<typeof render> {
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
  },
  runCreates = async function runCreates(): Promise<void> {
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
  },
  runRenames = async function runRenames(): Promise<void> {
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
  },
  runDeletes = async function runDeletes(): Promise<void> {
    renderProvider();
    await screen.findByText("Summer,Vienna");

    const loadsBefore = vi.mocked(getShowcases).mock.calls.length,
      results: DeleteResults = [];
    vi.mocked(deleteShowcase).mockResolvedValue({
      showcase: makeShowcase(),
    });

    await act(async () => {
      results.push(await requireContext().deleteShowcase(1));
    });

    expect(results[0]).toStrictEqual({ nextShowcaseId: 2 });
    expect(screen.getByTestId("names")).toHaveTextContent("Vienna");
    expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
  },
  runDeletesLast = async function runDeletesLast(): Promise<void> {
    renderProvider();
    await screen.findByText("Summer,Vienna");

    const results: DeleteResults = [];
    vi.mocked(deleteShowcase).mockResolvedValue({
      showcase: makeShowcase(),
    });

    await act(async () => {
      results.push(await requireContext().deleteShowcase(2));
    });

    expect(results[0]).toStrictEqual({ nextShowcaseId: undefined });
    expect(screen.getByTestId("names")).toHaveTextContent("Summer");
  },
  stubReorderedShowcases = function stubReorderedShowcases(): void {
    vi.mocked(reorderShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 2, name: "Vienna" }),
        makeShowcase({ id: 1, name: "Summer" }),
      ],
    });
  },
  runReorders = async function runReorders(): Promise<void> {
    renderProvider();
    await screen.findByText("Summer,Vienna");

    const loadsBefore = vi.mocked(getShowcases).mock.calls.length;
    stubReorderedShowcases();

    await act(async () => {
      await requireContext().reorderShowcases([2, 1]);
    });

    expect(screen.getByTestId("names")).toHaveTextContent("Vienna,Summer");
    expect(reorderShowcases).toHaveBeenCalledWith([2, 1]);
    expect(vi.mocked(getShowcases)).toHaveBeenCalledTimes(loadsBefore);
  },
  runCreatesServer = async function runCreatesServer(): Promise<void> {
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
});

describe("showcases provider part 2", () => {
  test("creating a showcase appends it without refetching the whole list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCreates);
  });
});

describe("showcases provider part 3", () => {
  test("renaming updates the row and the sidebar without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRenames);
  });
});

describe("showcases provider part 4", () => {
  test("deleting removes the row and hands back the next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeletes);
  });
});

describe("showcases provider part 5", () => {
  test("deleting the last showcase hands back no next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeletesLast);
  });
});

describe("showcases provider part 6", () => {
  test("reordering applies the server order without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runReorders);
  });
});

describe("showcases provider part 7", () => {
  test("creating appends the server row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCreatesServer);
  });
});
