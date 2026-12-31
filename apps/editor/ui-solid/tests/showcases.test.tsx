/* oxlint-disable eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements -- Showcase provider scenarios share fixtures and assertions. */
import { describe, expect, test, vi } from "vitest";
import { render, screen, waitFor } from "./support/solid-testing-library";
import type DomainTypes from "../src/types/domain";
import type { JSX } from "@solidjs/web";
import apiModule from "../src/lib/api";
import { createRoot } from "solid-js";
import fixturesModule from "./support/fixtures";
import noop from "./support/noop";
import runWithSetupModule from "./support/run-with-setup";
import showcasesModule from "../src/lib/showcases";
import solidHarness from "./support/solid-harness";

var { ShowcasesProvider, useShowcases } = showcasesModule,
  {
    createShowcase,
    deleteShowcase,
    getShowcases,
    renameShowcase,
    reorderShowcases,
  } = apiModule,
  { makeShowcase } = fixturesModule,
  { resolveStagedWrites } = solidHarness,
  setupTest = function setupTest(): void {
    vi.clearAllMocks();
    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [
        makeShowcase({ id: 1, name: "Summer" }),
        makeShowcase({ id: 2, name: "Vienna" }),
      ],
    });
  };

vi.mock("../src/lib/api", () => {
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

const contextState: { current: TestShowcasesContext | undefined } = {
    current: undefined,
  },
  Probe = function Probe(): JSX.Element {
    const value = useShowcases();
    contextState.current = value;
    return (
      <>
        <output data-testid="names">
          {value.showcases.map((showcase) => showcase.name).join(",")}
        </output>
        <output data-testid="loading">{String(value.loadingShowcases)}</output>
        <output data-testid="error">{value.showcasesError}</output>
      </>
    );
  },
  renderProvider = function renderProvider(): ReturnType<typeof render> {
    return render(() => {
      const provider = (
        <ShowcasesProvider>
          <Probe />
        </ShowcasesProvider>
      );
      return provider;
    });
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

    await requireContext().createShowcase();
    await resolveStagedWrites();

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

    await requireContext().renameShowcase(1, "Winter");
    await resolveStagedWrites();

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

    results.push(await requireContext().deleteShowcase(1));
    await resolveStagedWrites();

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

    results.push(await requireContext().deleteShowcase(2));
    await resolveStagedWrites();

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

    await requireContext().reorderShowcases([2, 1]);
    await resolveStagedWrites();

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

    await requireContext().createShowcase();
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent(
      "Summer,Vienna,Showcase 3",
    );
  },
  runLoadFailure = async function runLoadFailure(): Promise<void> {
    vi.mocked(getShowcases).mockRejectedValue(new Error("Load failed."));
    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId("error")).toHaveTextContent("Load failed.");
    });

    expect(screen.getByTestId("loading")).toHaveTextContent("false");
    expect(screen.getByTestId("names")).toHaveTextContent("");
  },
  runNonErrorFailure = async function runNonErrorFailure(): Promise<void> {
    vi.mocked(getShowcases).mockRejectedValue("plain failure");
    renderProvider();

    await waitFor(() => {
      expect(screen.getByTestId("error")).toHaveTextContent("plain failure");
    });
  },
  runRefresh = async function runRefresh(): Promise<void> {
    renderProvider();
    await screen.findByText("Summer,Vienna");
    vi.mocked(getShowcases).mockRejectedValueOnce(new Error("Broken."));
    await requireContext().refreshShowcases();
    await resolveStagedWrites();

    expect(screen.getByTestId("error")).toHaveTextContent("Broken.");

    vi.mocked(getShowcases).mockResolvedValue({
      showcases: [makeShowcase({ id: 2, name: "Reloaded" })],
    });
    await requireContext().refreshShowcases();
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Reloaded");
    expect(screen.getByTestId("error")).toHaveTextContent("");
  },
  runUnmountPending = async function runUnmountPending(): Promise<void> {
    const pending: {
        finish: (showcases: readonly DomainTypes.Showcase[]) => void;
      } = { finish: noop },
      promise = new Promise<{
        readonly showcases: readonly DomainTypes.Showcase[];
      }>((resolve) => {
        pending.finish = function finish(
          showcases: readonly DomainTypes.Showcase[],
        ): void {
          resolve({ showcases });
        };
      }),
      view = renderProvider();

    vi.mocked(getShowcases).mockReturnValue(promise);
    view.unmount();
    pending.finish([]);
    await resolveStagedWrites();

    expect(screen.queryByTestId("names")).toBeNull();
  },
  runMissingRenamedRow = async function runMissingRenamedRow(): Promise<void> {
    renderProvider();
    await screen.findByText("Summer,Vienna");
    // eslint-disable-next-line typescript/no-unsafe-type-assertion -- Exercises a missing runtime payload row.
    vi.mocked(renameShowcase).mockResolvedValue({
      showcase: undefined,
    } as never);
    await requireContext().renameShowcase(1, "Missing");
    await resolveStagedWrites();

    expect(screen.getByTestId("names")).toHaveTextContent("Summer,Vienna");
  };

// eslint-disable-next-line max-lines-per-function -- covers every showcase operation.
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

    await runWithSetupModule(setupTest, runCreates);
  });

  test("renaming updates the row and the sidebar without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRenames);
  });

  test("deleting removes the row and hands back the next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeletes);
  });

  test("deleting the last showcase hands back no next showcase", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDeletesLast);
  });

  test("reordering applies the server order without refetching", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runReorders);
  });

  test("creating appends the server row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCreatesServer);
  });

  test("reports a failed initial load", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runLoadFailure);
  });

  test("reports non-error load failures as text", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runNonErrorFailure);
  });

  test("refreshing clears and replaces the showcase list", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runRefresh);
  });

  test("ignores a load that settles after unmount", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runUnmountPending);
  });

  test("ignores a missing renamed showcase row", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runMissingRenamedRow);
  });

  test("throws a clear guard error outside its provider", () => {
    expect.hasAssertions();

    expect(() => createRoot(() => useShowcases())).toThrow(
      "useShowcases must be used inside ShowcasesProvider.",
    );
  });
});
