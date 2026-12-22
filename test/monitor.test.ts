import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import Ajv from "ajv";
import { normalizeRenewableShare, normalizeSpotPrices } from "../src/sources/energyCharts.js";
import { normalizeUkCarbonIntensity } from "../src/sources/ukCarbon.js";

const datasetSchemaFile = JSON.parse(
  readFileSync(new URL("../.actor/dataset_schema.json", import.meta.url), "utf8")
);
const ajv = new Ajv({ allErrors: true });
const validateRecord = ajv.compile(datasetSchemaFile.fields);

test("normalizeSpotPrices normalizes EUR/MWh intervals and passes AJV schema", () => {
  const recs = normalizeSpotPrices(
    "DE-LU",
    {
      license_info: "CC BY 4.0 SMARD.de",
      unix_seconds: [1797894000, 1797894900],
      price: [145.58, -12.4],
      unit: "EUR / MWh",
    },
    "2026-12-22T20:30:00.000Z"
  );

  assert.equal(recs.length, 2);
  assert.equal(recs[0].isNegativePrice, false);
  assert.equal(recs[1].isNegativePrice, true);
  for (const r of recs) {
    assert.equal(validateRecord(r), true, JSON.stringify(validateRecord.errors));
  }
});

test("normalizeRenewableShare normalizes renewable percentages and passes AJV schema", () => {
  const recs = normalizeRenewableShare(
    "de",
    {
      unix_seconds: [1797894000, 1797894900],
      ren_share: [42.5, 44.1],
      solar_share: [12.3, 13.0],
      wind_onshore_share: [21.1, 22.0],
      wind_offshore_share: [9.1, 9.1],
    },
    "2026-12-22T20:30:00.000Z"
  );

  assert.equal(recs.length, 2);
  assert.equal(recs[0].region, "DE");
  for (const r of recs) {
    assert.equal(validateRecord(r), true, JSON.stringify(validateRecord.errors));
  }
});

test("normalizeUkCarbonIntensity normalizes National Grid ESO intervals and passes AJV schema", () => {
  const recs = normalizeUkCarbonIntensity(
    {
      data: [
        {
          from: "2026-12-22T05:00Z",
          to: "2026-12-22T05:30Z",
          intensity: { forecast: 62, actual: 83, index: "low" },
        },
      ],
    },
    "2026-12-22T20:30:00.000Z"
  );

  assert.equal(recs.length, 1);
  assert.equal(recs[0].carbonIntensityActual, 83);
  assert.equal(validateRecord(recs[0]), true, JSON.stringify(validateRecord.errors));
});
