import { describe, expect, it } from "vitest";
import { collectWindowErrors } from "./serviceFields";

const fields = ["needed_from", "return_by"].map((key) => ({
  key, label: key, type: "datetime", required: true, options: [],
}));

describe("collectWindowErrors", () => {
  it("refuses a return before the start", () => {
    const found = collectWindowErrors(fields, {
      needed_from: "2026-12-05T11:00", return_by: "2026-12-05T01:00",
    });
    expect(found.return_by).toMatch(/after the start/);
  });

  it("accepts a return after the start", () => {
    expect(collectWindowErrors(fields, {
      needed_from: "2026-12-05T11:00", return_by: "2026-12-05T13:00",
    })).toEqual({});
  });
});
