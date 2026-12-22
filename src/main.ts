import { Actor, log } from "apify";
import {
  fetchEnergyChartsRenewableForecast,
  fetchEnergyChartsSpotPrices,
} from "./sources/energyCharts.js";
import { fetchUkGridCarbonIntensity } from "./sources/ukCarbon.js";
import { ALL_SOURCES, type ActorInput, type PowerCarbonRecord, type SourceId } from "./types.js";
import { safeCharge } from "./utils.js";

const PUSH_BATCH_SIZE = 25;

await Actor.init();

try {
  const input = (await Actor.getInput<ActorInput>()) ?? {};
  const requestedSources: SourceId[] =
    Array.isArray(input.sources) && input.sources.length > 0
      ? input.sources.filter((s): s is SourceId => ALL_SOURCES.includes(s))
      : ALL_SOURCES;

  const biddingZones = Array.isArray(input.biddingZones) && input.biddingZones.length > 0
    ? input.biddingZones
    : ["DE-LU", "FR", "NL", "AT"];
  const renewableCountries = Array.isArray(input.renewableCountries) && input.renewableCountries.length > 0
    ? input.renewableCountries
    : ["de", "fr"];
  const onlyNegativePrices = input.onlyNegativePrices ?? false;
  const maxItems = Math.max(1, Math.min(1000, input.maxItems ?? 60));
  const maxItemsPerSource = Math.max(1, Math.min(300, input.maxItemsPerSource ?? 25));
  const scrapedAt = new Date().toISOString();

  log.info("Starting European Power Spot Prices & Grid Carbon Intensity Monitor", {
    sources: requestedSources,
    biddingZones,
    renewableCountries,
    onlyNegativePrices,
    maxItems,
    maxItemsPerSource,
  });

  await safeCharge("run-start", 1);

  const seenIds = new Set<string>();
  const collected: PowerCarbonRecord[] = [];
  const sourceStats: Record<string, { fetched: number; emitted: number; error?: string }> = {};

  for (const source of requestedSources) {
    if (collected.length >= maxItems) break;

    try {
      let rawRecords: PowerCarbonRecord[] = [];
      if (source === "energy-charts-spot-prices") {
        rawRecords = await fetchEnergyChartsSpotPrices(biddingZones, maxItemsPerSource, scrapedAt, onlyNegativePrices);
      } else if (source === "energy-charts-renewable-forecast") {
        rawRecords = await fetchEnergyChartsRenewableForecast(renewableCountries, maxItemsPerSource, scrapedAt);
      } else if (source === "uk-grid-carbon-intensity") {
        rawRecords = await fetchUkGridCarbonIntensity(maxItemsPerSource, scrapedAt);
      }

      let emittedForSource = 0;
      for (const rec of rawRecords) {
        if (collected.length >= maxItems || emittedForSource >= maxItemsPerSource) break;
        if (seenIds.has(rec.recordId)) continue;
        seenIds.add(rec.recordId);
        collected.push(rec);
        emittedForSource++;
      }

      sourceStats[source] = { fetched: rawRecords.length, emitted: emittedForSource };
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      sourceStats[source] = { fetched: 0, emitted: 0, error: message };
      log.error(`Source "${source}" failed: ${message}`);
    }
  }

  collected.sort((a, b) => b.intervalStart.localeCompare(a.intervalStart));

  for (let i = 0; i < collected.length; i += PUSH_BATCH_SIZE) {
    const batch = collected.slice(i, i + PUSH_BATCH_SIZE);
    await Actor.pushData(batch);
    await safeCharge("grid-interval", batch.length);
  }

  const spotPrices = collected.map((r) => r.priceEurMwh).filter((v): v is number => v !== null);
  const summary = {
    scrapedAt,
    totalEmitted: collected.length,
    spotPriceStats: spotPrices.length > 0
      ? {
          count: spotPrices.length,
          minEurMwh: Math.min(...spotPrices),
          maxEurMwh: Math.max(...spotPrices),
          negativeIntervals: spotPrices.filter((p) => p < 0).length,
        }
      : null,
    sources: sourceStats,
  };

  await Actor.setValue("RUN_SUMMARY", summary);
  log.info("European Power Spot Prices & Grid Carbon Intensity Monitor finished", summary);
  await Actor.exit();
} catch (err) {
  const message = err instanceof Error ? err.message : String(err);
  log.error(`Actor failed: ${message}`);
  await Actor.fail(message);
}
