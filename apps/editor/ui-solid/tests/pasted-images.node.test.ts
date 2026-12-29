// @vitest-environment node
/* oxlint-disable typescript/no-unsafe-type-assertion, typescript/require-await, typescript/unbound-method, vitest/require-top-level-describe -- Ported catalog code preserves the existing app style and co-located scenario tests; these rules record the port baseline. */
import { expect, test, vi } from "vitest";
import pastedImagesModule from "../src/lib/pasted-images";

test("returns the original pasted image when no canvas can be created", async () => {
  expect.hasAssertions();

  const png = new File(["x"], "photo.png", { type: "image/png" }),
    bitmap = {
      close: vi.fn(),
      height: 2,
      width: 2,
    } as unknown as ImageBitmap;

  await expect(
    pastedImagesModule.normalizePastedImageFile(png, {
      createImageBitmap: vi.fn(async () => bitmap),
    }),
  ).resolves.toBe(png);
  expect(bitmap.close).toHaveBeenCalled();
});
