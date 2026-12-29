/* oxlint-disable eslint/arrow-body-style, eslint/max-lines, eslint/max-lines-per-function, eslint/max-statements, eslint/no-magic-numbers, eslint/no-unused-vars, eslint/one-var, eslint/sort-keys, typescript/no-unsafe-type-assertion, typescript/prefer-readonly-parameter-types, typescript/strict-void-return, unicorn/consistent-function-scoping, unicorn/no-null, unicorn/no-useless-undefined, vitest/max-expects, vitest/no-conditional-in-test -- Archive API tests cover import, export, headers, download cleanup, and operation endpoints. */
import { describe, expect, test, vi } from "vitest";
import apiArchiveModule from "../src/lib/api-archive";

const jsonResponse = function jsonResponse(
  body: unknown,
  options: { readonly ok?: boolean; readonly status?: number } = {},
): LockedResponse {
  return {
    json: async (): Promise<unknown> => {
      await Promise.resolve();
      return body;
    },
    ok: options.ok ?? true,
    status: options.status ?? 200,
  } as unknown as LockedResponse;
};

describe("archive import", () => {
  test("rejects non-files and uploads files with mode and progress", async () => {
    expect.hasAssertions();

    await expect(
      apiArchiveModule.importArchive("not-a-file" as unknown as File),
    ).rejects.toThrow("Choose a .zip archive before importing.");

    const listeners: Record<string, () => void> = {},
      uploadListeners: Record<string, (event: unknown) => void> = {},
      opens: [string, string][] = [],
      sends: FormData[] = [],
      xhr = {
        addEventListener: (type: string, listener: () => void): void => {
          listeners[type] = listener;
        },
        open: (method: string, url: string): void => {
          opens.push([method, url]);
        },
        responseText: JSON.stringify({ ok: true }),
        send: (body: FormData): void => {
          sends.push(body);
        },
        status: 200,
        upload: {
          addEventListener: (
            type: string,
            listener: (event: unknown) => void,
          ): void => {
            uploadListeners[type] = listener;
          },
        },
      };
    const FakeXmlHttpRequest = function FakeXmlHttpRequest(): object {
      return xhr;
    };
    vi.stubGlobal("XMLHttpRequest", FakeXmlHttpRequest);
    const progress = vi.fn(),
      file = new File(["archive"], "archive.zip", {
        type: "application/zip",
      }),
      pending = apiArchiveModule.importArchive(file, progress, "merge");

    expect(opens).toStrictEqual([["POST", "/api/archive/import?mode=merge"]]);
    expect(sends[0]?.get("file")).toBe(file);

    uploadListeners.progress({
      lengthComputable: true,
      loaded: 5,
      total: 10,
    });
    uploadListeners.load({
      lengthComputable: false,
      loaded: 10,
      total: 10,
    });
    listeners.load();

    await expect(pending).resolves.toStrictEqual({ ok: true });
    expect(progress).toHaveBeenCalledWith({
      loaded: 5,
      percent: 50,
      phase: "uploading",
      total: 10,
    });
    expect(progress).toHaveBeenCalledWith({
      loaded: undefined,
      percent: 100,
      phase: "processing",
      total: undefined,
    });

    const blob = new Blob(["zip"]),
      blobPromise = apiArchiveModule.importArchive(blob, undefined, "");

    expect(opens.at(-1)).toStrictEqual(["POST", "/api/archive/import"]);

    listeners.load();

    await expect(blobPromise).resolves.toStrictEqual({ ok: true });
  });
});

describe("archive export", () => {
  test("builds search parameters and download filenames", async () => {
    expect.hasAssertions();

    vi.useFakeTimers();
    vi.setSystemTime(1234);
    const createObjectURL = vi.fn(() => "blob:archive"),
      revokeObjectURL = vi.fn();
    vi.stubGlobal("URL", {
      ...URL,
      createObjectURL,
      revokeObjectURL,
    });
    const click = vi
        .spyOn(HTMLAnchorElement.prototype, "click")
        .mockReturnValue(undefined),
      response = (
        disposition: string | null,
        omitted: string | null,
      ): LockedResponse => {
        return {
          blob: () => new Blob(["zip"]),
          ok: true,
          status: 200,
          headers: {
            get: (name: string): string | null => {
              if (name === "content-disposition") {
                return disposition;
              }
              if (name === "x-noteharbor-omitted-showcases") {
                return omitted;
              }
              return null;
            },
          },
        } as unknown as LockedResponse;
      };
    const fetchMock = vi.fn(() =>
      response('attachment; filename="archive.zip"', "%5B%22Show%22%5D"),
    );
    vi.stubGlobal("fetch", fetchMock);

    await expect(
      apiArchiveModule.exportArchive([1, 2], []),
    ).resolves.toStrictEqual({
      filename: "archive.zip",
      omittedShowcases: ["Show"],
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/archive/export?collectionIds=1%2C2&showcaseIds=&_ts=1234",
      { cache: "no-store" },
    );
    expect(createObjectURL).toHaveBeenCalled();
    expect(click).toHaveBeenCalled();

    vi.advanceTimersByTime(1000);

    expect(revokeObjectURL).toHaveBeenCalledWith("blob:archive");

    vi.setSystemTime(1234);
    await apiArchiveModule.exportArchive(undefined, [3]);

    expect(fetchMock).toHaveBeenLastCalledWith(
      "/api/archive/export?showcaseIds=3&_ts=1234",
      { cache: "no-store" },
    );

    vi.setSystemTime(1234);
    await apiArchiveModule.exportArchive();

    expect(fetchMock).toHaveBeenLastCalledWith("/api/archive/export?_ts=1234", {
      cache: "no-store",
    });

    vi.useRealTimers();

    vi.stubGlobal(
      "fetch",
      vi.fn(() => response(null, "not-json")),
    );

    await expect(apiArchiveModule.exportArchive()).resolves.toStrictEqual({
      filename: "noteharbor-archive.zip",
      omittedShowcases: [],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(() => response('attachment; filename="archive.zip"', null)),
    );

    await expect(apiArchiveModule.exportArchive()).resolves.toStrictEqual({
      filename: "archive.zip",
      omittedShowcases: [],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(() => response("attachment", "%7B%7D")),
    );

    await expect(apiArchiveModule.exportArchive()).resolves.toStrictEqual({
      filename: "noteharbor-archive.zip",
      omittedShowcases: [],
    });

    vi.stubGlobal(
      "fetch",
      vi.fn(() =>
        jsonResponse({ error: "export failed" }, { ok: false, status: 500 }),
      ),
    );

    await expect(apiArchiveModule.exportArchive()).rejects.toThrow(
      "export failed",
    );
  });

  test("uses the desktop bridge when available and reads operation endpoints", async () => {
    expect.hasAssertions();

    const exportArchive = vi.fn(() => {
        return {
          filename: "desktop.zip",
          omittedShowcases: [],
        };
      }),
      fetchMock = vi.fn((url: string, options?: RequestInit) => {
        if (url === "/api/operations/status") {
          return jsonResponse({
            currentOperation: "idle",
            isBusy: false,
          });
        }
        if (url === "/api/archive/data") {
          return jsonResponse({ cleared: true });
        }
        return jsonResponse(
          { error: "unexpected" },
          { ok: false, status: 500 },
        );
      });
    vi.stubGlobal("fetch", fetchMock);
    vi.stubGlobal("noteHarborDesktop", { exportArchive });

    await expect(
      apiArchiveModule.exportArchive([1], []),
    ).resolves.toStrictEqual({
      filename: "desktop.zip",
      omittedShowcases: [],
    });
    expect(exportArchive).toHaveBeenCalledWith([1], []);

    exportArchive.mockResolvedValueOnce(null as never);

    await expect(
      apiArchiveModule.exportArchive(undefined, undefined),
    ).resolves.toBeUndefined();
    expect(exportArchive).toHaveBeenCalledWith(null, undefined);

    await expect(apiArchiveModule.getOperationStatus()).resolves.toMatchObject({
      currentOperation: "idle",
      isBusy: false,
    });
    await expect(apiArchiveModule.clearAppData()).resolves.toStrictEqual({
      cleared: true,
    });
    expect(fetchMock).toHaveBeenCalledWith("/api/archive/data", {
      method: "DELETE",
    });
  });
});
