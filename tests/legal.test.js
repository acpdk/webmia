import assert from "node:assert/strict";
import { test } from "node:test";
import { countryRules } from "../src/legal/countries.js";
import { legalReport } from "../src/legal/index.js";
import { exampleSite } from "./support/site.js";

const CODES = [..."ABCDEFGHIJKLMNOPQRSTUVWXYZ"].flatMap((first, _index, letters) =>
  letters.map((second) => first + second),
);

test("every country says its law, its authority and where that was read", () => {
  const known = CODES.map((code) => [code, countryRules(code)]).filter(([, rules]) => rules);
  assert.equal(known.length, 68);
  for (const [code, { law, names, notes, sources, sites }] of known) {
    assert.ok(law, code);
    // The United States have one authority in each state.
    assert.ok(names.length > 0 || code === "US", code);
    assert.ok(
      sources.length > 0 && sources.every((source) => URL.parse(source)?.protocol === "https:"),
      code,
    );
    assert.ok(Array.isArray(notes), code);
    assert.ok(
      sites.every((site) => URL.parse(`https://${site}`)?.hostname === site),
      code,
    );
  }
});

test("webmia legal lists each country once and says which ones nobody has looked up", async () => {
  const site = await exampleSite((data) => {
    Object.assign(data.legal, { operator_country: "ES", audience: ["ES", "US", "BO"] });
  });
  const { data, warnings } = legalReport(site);
  assert.deepEqual(
    data.countries.map(({ country }) => country),
    ["ES", "US"],
  );
  assert.deepEqual(data.unknown, ["BO"]);
  assert.match(warnings.join(), /no rules for BO/);
});
