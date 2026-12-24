import { describe, expect, it } from "vitest";
import { isoToIstInput, istInputToIso, paiseToRupees, rupeesToPaise, toCsv } from "./schema";

describe("rupeesToPaise (no floats)", () => {
  it.each([
    ["0", 0],
    ["999", 99900],
    ["999.5", 99950],
    ["1999.99", 199999],
    [" 49 ", 4900],
  ])("%s -> %i", (r, p) => expect(rupeesToPaise(r)).toBe(p));

  it.each(["", "-1", "1.234", "abc", "1e3", "12,000"])("rejects %s", (r) => expect(rupeesToPaise(r)).toBeNull());
});

describe("paiseToRupees", () => {
  it.each([
    [0, "0"],
    [99900, "999"],
    [99950, "999.50"],
  ])("%i -> %s", (p, r) => expect(paiseToRupees(p)).toBe(r));
});

describe("IST datetime-local conversion", () => {
  it("treats the input as IST", () => {
    expect(istInputToIso("2027-01-05T19:00")).toBe("2027-01-05T13:30:00.000Z");
  });
  it("round-trips", () => {
    expect(isoToIstInput("2027-01-05T13:30:00.000Z")).toBe("2027-01-05T19:00");
  });
  it("rejects garbage", () => {
    expect(istInputToIso("tomorrow")).toBeNull();
  });
});

describe("toCsv", () => {
  it("quotes, escapes and neutralises spreadsheet formulas", () => {
    const csv = toCsv(["name", "note"], [
      ["Ada, Lovelace", 'said "hi"'],
      ["=HYPERLINK(\"x\")", "+1"],
      ["plain", null],
    ]);
    expect(csv).toBe(
      'name,note\r\n"Ada, Lovelace","said ""hi"""\r\n"\'=HYPERLINK(""x"")",\'+1\r\nplain,\r\n',
    );
  });
});
