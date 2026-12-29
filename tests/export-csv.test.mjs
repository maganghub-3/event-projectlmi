import test from "node:test";
import assert from "node:assert/strict";
import { buildCsvContent, sanitizeCsvCell } from "../src/lib/export-csv.js";

test("sanitizeCsvCell escapes quotes, strips newlines, and blocks CSV formula injection", () => {
  assert.equal(sanitizeCsvCell('Budi "Santoso"\nSurabaya'), '"Budi ""Santoso"" Surabaya"');
  assert.equal(sanitizeCsvCell("=CMD|' /C calc'!A0"), `"'=CMD|' /C calc'!A0"`);
  assert.equal(sanitizeCsvCell(125000), "125000");
  assert.equal(sanitizeCsvCell(null), "");
});

test("buildCsvContent prepends UTF-8 BOM and Excel sep=, directive", () => {
  const csv = buildCsvContent({
    headers: ["No", "Pembeli", "Total"],
    rows: [[1, "Arno", 125000]],
  });

  assert.equal(csv.startsWith("\uFEFFsep=,\r\n"), true);
  assert.equal(csv.includes('"No","Pembeli","Total"\r\n1,"Arno",125000'), true);
});
