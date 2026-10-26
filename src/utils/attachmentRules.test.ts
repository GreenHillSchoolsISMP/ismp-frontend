import { describe, expect, it } from "vitest";
import {
  FALLBACK_ATTACHMENT_RULES as rules,
  checkNewAttachments,
} from "./attachmentRules";

/** A File with a chosen size, without allocating the bytes. */
function file(name: string, size = 10) {
  const f = new File(["x"], name);
  Object.defineProperty(f, "size", { value: size });
  return f;
}

const MB = 1024 * 1024;

describe("checkNewAttachments", () => {
  it("accepts every allowed file type", () => {
    const incoming = rules.extensions.map((ext) => file(`evidence${ext}`));
    const result = checkNewAttachments([], incoming.slice(0, 5), rules);

    expect(result.error).toBeNull();
    expect(result.files).toHaveLength(5);
  });

  it("rejects unaccepted types and lists the accepted ones", () => {
    const result = checkNewAttachments([], [file("setup.exe")], rules);

    expect(result.files).toHaveLength(0);
    expect(result.error).toContain('"setup.exe" is not accepted');
    expect(result.error).toContain("Accepted files: JPG, JPEG, PNG, PDF");
  });

  it("keeps valid files when others in the same pick are rejected", () => {
    const result = checkNewAttachments(
      [],
      [file("photo.png"), file("setup.exe")],
      rules
    );

    expect(result.files.map((f) => f.name)).toEqual(["photo.png"]);
    expect(result.error).toContain("setup.exe");
  });

  it("rejects empty files", () => {
    const result = checkNewAttachments([], [file("empty.pdf", 0)], rules);

    expect(result.files).toHaveLength(0);
    expect(result.error).toContain("Empty files are not allowed");
  });

  it("stops at the maximum number of attachments", () => {
    const existing = [file("a.png"), file("b.png"), file("c.png"), file("d.png")];
    const result = checkNewAttachments(
      existing,
      [file("e.png"), file("f.png")],
      rules
    );

    expect(result.files).toHaveLength(1);
    expect(result.error).toContain("maximum of 5 files");
  });

  it("allows a single file larger than the old 10 MB limit", () => {
    const result = checkNewAttachments([], [file("big.pdf", 40 * MB)], rules);

    expect(result.error).toBeNull();
    expect(result.files).toHaveLength(1);
  });

  it("rejects files that push the combined size over the limit", () => {
    const result = checkNewAttachments(
      [file("a.pdf", 60 * MB)],
      [file("b.pdf", 41 * MB)],
      rules
    );

    expect(result.files).toHaveLength(0);
    expect(result.error).toContain("combined size");
  });
});