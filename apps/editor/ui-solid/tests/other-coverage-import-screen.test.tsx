/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/one-var, eslint/sort-imports, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/promise-function-async, unicorn-js/consistent-arrow-return-style, vitest/max-expects, vitest/padding-around-all -- Import result fallback test mocks the export runner to omit selectedCount. */
import { describe, expect, test, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@solidjs/testing-library";
import ImportScreen from "../src/components/import-screen";
import apiModule from "../src/lib/api";
import fixturesModule from "./support/fixtures";
import solidHarness from "./support/solid-harness";

vi.mock("../src/lib/api", async () => {
  const { default: apiMock } = await import("./app.routing.api-mock");
  return { default: apiMock };
});

vi.mock("../src/lib/archive-export-run", () => {
  return {
    default: {
      runArchiveExport: vi.fn(
        (run: {
          readonly onExported: (
            result: Readonly<{ readonly exported: string }>,
          ) => void;
        }): Promise<void> => {
          run.onExported({ exported: "legacy.zip" });
          return Promise.resolve();
        },
      ),
    },
  };
});

const { exportArchive, getOperationStatus } = apiModule,
  { makeCollection } = fixturesModule,
  { flushStagedWrites } = solidHarness,
  settle = async function settle(): Promise<void> {
    await Promise.resolve();
    flushStagedWrites();
    await Promise.resolve();
    flushStagedWrites();
  };

describe("import screen result fallbacks", () => {
  test("uses the collection count when an export result omits selectedCount", async () => {
    expect.hasAssertions();
    vi.clearAllMocks();
    localStorage.clear();
    vi.mocked(getOperationStatus).mockResolvedValue({
      currentOperation: "idle",
      details: undefined,
      isBusy: false,
      startedAt: undefined,
    });
    const rendered = render(() => (
      <ImportScreen
        collections={[makeCollection({ id: 1, name: "Default" })]}
        collectionsError=""
        loadingCollections={false}
        loadingShowcases={false}
        showcases={[]}
        showcasesError=""
      />
    ));
    await screen.findByText("Archive Import and Export");
    await settle();

    fireEvent.click(screen.getByRole("button", { name: "Download archive" }));
    await settle();

    await waitFor(() => {
      expect(screen.getByText(/Collections included:\s*1/)).toBeInTheDocument();
    });
    expect(exportArchive).not.toHaveBeenCalled();
    rendered.unmount();
  });
});
