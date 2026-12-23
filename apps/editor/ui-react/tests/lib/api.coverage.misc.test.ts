import { describe, expect, test, vi } from "vitest";
import apiCoverageMutationsSupport from "./api.coverage.mutations.support";
import apiCoverageSupport from "./api.coverage.support";
import apiModule from "../../src/lib/api";
import runWithSetupModule from "../support/run-with-setup";
import textValue from "../../src/lib/text";

var { getNoteSiblings, getTags, scrapePreview } = apiModule;

interface FetchCallOptions {
  readonly body?: unknown;
  readonly headers?: unknown;
  readonly method?: string;
}

const {
    exerciseCategoryAndTreeCalls,
    exerciseShowcaseNodeMutations,
    expectShowcaseNodeBodies,
    expectShowcaseNodeRoutes,
  } = apiCoverageMutationsSupport,
  {
    DELETE_CATEGORY_CALL_INDEX,
    NOTE_ID,
    RENAME_CATEGORY_CALL_INDEX,
    SCOPED_TAGS_COLLECTION_ID,
    requestUrls,
    requireFetchOptions,
    setupTest,
    stubFailedScrapeFetch,
    stubJson,
  } = apiCoverageSupport;

describe("misc API calls", () => {
  test("siblings and tags default missing arrays to empty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = stubJson({});

      await expect(getNoteSiblings(NOTE_ID)).resolves.toStrictEqual([]);
      await expect(getTags()).resolves.toStrictEqual({});
      await expect(getTags(SCOPED_TAGS_COLLECTION_ID)).resolves.toStrictEqual(
        {},
      );

      expect(requestUrls(fetchMock)).toStrictEqual([
        "/api/notes/3/siblings",
        "/api/tags/suggestions",
        "/api/collections/5/tags/suggestions",
      ]);
    });
  });

  test("operation status, categories, and showcase tree routes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseCategoryAndTreeCalls();

      expect(requestUrls(fetchMock)).toStrictEqual([
        "/api/operations/status",
        "/api/categories",
        "/api/categories",
        "/api/categories/4",
        "/api/categories/4",
        "/api/showcases/6/tree",
      ]);
      expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "POST" });
      expect(fetchMock.mock.calls[DELETE_CATEGORY_CALL_INDEX][1]).toStrictEqual(
        {
          method: "DELETE",
        },
      );
      expect(fetchMock.mock.calls[RENAME_CATEGORY_CALL_INDEX][1]).toMatchObject(
        {
          method: "PUT",
        },
      );
    });
  });

  test("showcase nodes create, update, replace, delete, and reorder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      const fetchMock = await exerciseShowcaseNodeMutations();

      expectShowcaseNodeRoutes(fetchMock);
      expectShowcaseNodeBodies(fetchMock);
    });
  });
});

describe("scrapePreview", () => {
  test("clamps oversized timeouts and rethrows non-timeout failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, async () => {
      vi.useFakeTimers();
      const fetchMock = vi.fn<
        (
          url: string,
          options: FetchCallOptions,
        ) => Promise<{
          json: () => Promise<{
            images: never[];
            scraped_data: Record<string, never>;
          }>;
          ok: boolean;
        }>
      >(async () => {
        await Promise.resolve();
        const returnValue = {
          json: async (): Promise<{
            images: never[];
            scraped_data: Record<string, never>;
          }> => {
            await Promise.resolve();
            return { images: [], scraped_data: {} };
          },
          ok: true,
        };
        return returnValue;
      });
      vi.stubGlobal("fetch", fetchMock);

      await scrapePreview("https://example.invalid", { timeoutMs: 999_999 });
      {
        const options = requireFetchOptions(fetchMock, 0);

        expect(JSON.parse(textValue(options.body))).toStrictEqual({
          timeoutMs: 120_000,
          url: "https://example.invalid",
        });
      }

      stubFailedScrapeFetch();

      await expect(scrapePreview("https://example.invalid")).rejects.toThrow(
        "network down",
      );
    });
  });
});
