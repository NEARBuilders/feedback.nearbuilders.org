import { describe, expect, it } from "vitest";

import { MAX_UPLOAD_BYTES, uploadProblem } from "./use-file-upload";

describe("uploadProblem", () => {
  it("accepts a small png", () => {
    expect(uploadProblem({ name: "a.png", type: "image/png", size: 1000 })).toBeNull();
  });
  it("rejects files over the limit with the size in the message", () => {
    expect(uploadProblem({ name: "a.png", type: "image/png", size: MAX_UPLOAD_BYTES + 1 })).toMatch(
      /limit is 5 MB/,
    );
  });
  it("rejects unsupported types", () => {
    expect(uploadProblem({ name: "a.heic", type: "image/heic", size: 1000 })).toMatch(/PNG, JPEG/);
  });
});
