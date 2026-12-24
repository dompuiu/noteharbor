import { type Mock, describe, expect, test, vi } from "vitest";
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

interface FetchMockView {
  readonly mock: {
    readonly calls: readonly (readonly [
      url: string,
      options: FetchCallOptions,
    ])[];
  };
}

interface ScrapeBody {
  readonly images: never[];
  readonly scraped_data: Record<string, never>;
}

interface ScrapeResponse {
  json: () => Promise<ScrapeBody>;
  ok: boolean;
}

type ScrapeFetch = (
  url: string,
  options: FetchCallOptions,
) => Promise<ScrapeResponse>;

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
  } = apiCoverageSupport,
  runDefaults = async function runDefaults(): Promise<void> {
    const fetchMock = stubJson({});

    await expect(getNoteSiblings(NOTE_ID)).resolves.toStrictEqual([]);
    await expect(getTags()).resolves.toStrictEqual({});
    await expect(getTags(SCOPED_TAGS_COLLECTION_ID)).resolves.toStrictEqual({});

    expect(requestUrls(fetchMock)).toStrictEqual([
      "/api/notes/3/siblings",
      "/api/tags/suggestions",
      "/api/collections/5/tags/suggestions",
    ]);
  },
  expectCategoryMethods = function expectCategoryMethods(
    fetchMock: FetchMockView,
  ): void {
    expect(fetchMock.mock.calls[2][1]).toMatchObject({ method: "POST" });
    expect(fetchMock.mock.calls[DELETE_CATEGORY_CALL_INDEX][1]).toStrictEqual({
      method: "DELETE",
    });
    expect(fetchMock.mock.calls[RENAME_CATEGORY_CALL_INDEX][1]).toMatchObject({
      method: "PUT",
    });
  },
  runCategoryTree = async function runCategoryTree(): Promise<void> {
    const fetchMock = await exerciseCategoryAndTreeCalls();

    expect(requestUrls(fetchMock)).toStrictEqual([
      "/api/operations/status",
      "/api/categories",
      "/api/categories",
      "/api/categories/4",
      "/api/categories/4",
      "/api/showcases/6/tree",
    ]);

    expectCategoryMethods(fetchMock);
  },
  runShowcaseNodes = async function runShowcaseNodes(): Promise<void> {
    const fetchMock = await exerciseShowcaseNodeMutations();

    expectShowcaseNodeRoutes(fetchMock);
    expectShowcaseNodeBodies(fetchMock);
  },
  stubScrapeFetch = function stubScrapeFetch(): Mock<ScrapeFetch> {
    const fetchMock = vi.fn<ScrapeFetch>(async () => {
      await Promise.resolve();
      return {
        json: async (): Promise<ScrapeBody> => {
          await Promise.resolve();
          return { images: [], scraped_data: {} };
        },
        ok: true,
      };
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  },
  expectScrapeClamped = function expectScrapeClamped(
    fetchMock: FetchMockView,
  ): void {
    const options = requireFetchOptions(fetchMock, 0);

    expect(JSON.parse(textValue(options.body))).toStrictEqual({
      timeoutMs: 120_000,
      url: "https://example.invalid",
    });
  },
  runClampsTimeout = async function runClampsTimeout(): Promise<void> {
    vi.useFakeTimers();
    const fetchMock = stubScrapeFetch();

    await scrapePreview("https://example.invalid", { timeoutMs: 999_999 });
    expectScrapeClamped(fetchMock);

    stubFailedScrapeFetch();

    await expect(scrapePreview("https://example.invalid")).rejects.toThrow(
      "network down",
    );
  };

describe("misc API calls", () => {
  test("siblings and tags default missing arrays to empty", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runDefaults);
  });

  test("operation status, categories, and showcase tree routes", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runCategoryTree);
  });

  test("showcase nodes create, update, replace, delete, and reorder", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runShowcaseNodes);
  });
});

describe("scrapePreview", () => {
  test("clamps oversized timeouts and rethrows non-timeout failures", async () => {
    expect.hasAssertions();

    await runWithSetupModule(setupTest, runClampsTimeout);
  });
});
