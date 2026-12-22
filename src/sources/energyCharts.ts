import { log } from "apify";
import type { PowerCarbonRecord } from "../types.js";
import { fetchJson, roundNum } from "../utils.js";

export interface EnergyChartsPriceResponse {
  license_info?: string;
  unix_seconds?: number[];
  price?: Array<number | null>;
  unit?: string;
}

export interface EnergyChartsRenShareResponse {
  unix_seconds?: number[];
  ren_share?: Array<number | null>;
  solar_share?: Array<number | null>;
  wind_onshore_share?: Array<number | null>;
  wind_offshore_share?: Array<number | null>;
}

export function normalizeSpotPrices(
  zone: string,
  data: EnergyChartsPriceResponse,
  scrapedAt: string,
  onlyNegativePrices = false
): PowerCarbonRecord[] {
  const timestamps = Array.isArray(data.unix_seconds) ? data.unix_seconds : [];
  const prices = Array.isArray(data.price) ? data.price : [];
  const unit = data.unit ?? "EUR / MWh";
  const licenseInfo = data.license_info ?? "CC BY 4.0 Fraunhofer ISE Energy-Charts";
  const records: PowerCarbonRecord[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const price = roundNum(prices[i]);
    if (typeof ts !== "number" || price === null) continue;
    if (onlyNegativePrices && price >= 0) continue;

    const intervalStart = new Date(ts * 1000).toISOString();
    const nextTs = timestamps[i + 1];
    const intervalEnd = typeof nextTs === "number" ? new Date(nextTs * 1000).toISOString() : null;

    records.push({
      recordId: `spot:${zone}:${ts}`,
      source: "energy-charts-spot-prices",
      region: zone,
      metricType: "day_ahead_spot_price",
      intervalStart,
      intervalEnd,
      priceEurMwh: price,
      isNegativePrice: price < 0,
      renewableSharePct: null,
      solarSharePct: null,
      windOnshoreSharePct: null,
      windOffshoreSharePct: null,
      carbonIntensityForecast: null,
      carbonIntensityActual: null,
      carbonIntensityIndex: null,
      unit,
      licenseInfo,
      url: `https://api.energy-charts.info/price?bzn=${encodeURIComponent(zone)}`,
      scrapedAt,
    });
  }
  return records;
}

export function normalizeRenewableShare(
  country: string,
  data: EnergyChartsRenShareResponse,
  scrapedAt: string
): PowerCarbonRecord[] {
  const timestamps = Array.isArray(data.unix_seconds) ? data.unix_seconds : [];
  const ren = Array.isArray(data.ren_share) ? data.ren_share : [];
  const solar = Array.isArray(data.solar_share) ? data.solar_share : [];
  const windOn = Array.isArray(data.wind_onshore_share) ? data.wind_onshore_share : [];
  const windOff = Array.isArray(data.wind_offshore_share) ? data.wind_offshore_share : [];
  const region = country.toUpperCase();
  const records: PowerCarbonRecord[] = [];

  for (let i = 0; i < timestamps.length; i++) {
    const ts = timestamps[i];
    const renPct = roundNum(ren[i]);
    if (typeof ts !== "number" || renPct === null) continue;

    const intervalStart = new Date(ts * 1000).toISOString();
    const nextTs = timestamps[i + 1];
    const intervalEnd = typeof nextTs === "number" ? new Date(nextTs * 1000).toISOString() : null;

    records.push({
      recordId: `ren:${region}:${ts}`,
      source: "energy-charts-renewable-forecast",
      region,
      metricType: "renewable_share_forecast",
      intervalStart,
      intervalEnd,
      priceEurMwh: null,
      isNegativePrice: null,
      renewableSharePct: renPct,
      solarSharePct: roundNum(solar[i]),
      windOnshoreSharePct: roundNum(windOn[i]),
      windOffshoreSharePct: roundNum(windOff[i]),
      carbonIntensityForecast: null,
      carbonIntensityActual: null,
      carbonIntensityIndex: null,
      unit: "%",
      licenseInfo: "CC BY 4.0 Fraunhofer ISE Energy-Charts",
      url: `https://api.energy-charts.info/ren_share_forecast?country=${encodeURIComponent(country.toLowerCase())}`,
      scrapedAt,
    });
  }
  return records;
}

export async function fetchEnergyChartsSpotPrices(
  biddingZones: string[],
  maxItems: number,
  scrapedAt: string,
  onlyNegativePrices: boolean
): Promise<PowerCarbonRecord[]> {
  const zones = biddingZones.length > 0 ? biddingZones : ["DE-LU", "FR", "NL", "AT"];
  const perZoneLimit = Math.max(1, Math.ceil(maxItems / zones.length));
  const out: PowerCarbonRecord[] = [];

  for (const zone of zones) {
    try {
      const url = `https://api.energy-charts.info/price?bzn=${encodeURIComponent(zone)}`;
      const data = await fetchJson<EnergyChartsPriceResponse>(url, 15000);
      const recs = normalizeSpotPrices(zone, data, scrapedAt, onlyNegativePrices);
      // Sample evenly or take the latest intervals so all zones are represented cleanly
      const selected = recs.slice(-perZoneLimit);
      out.push(...selected);
    } catch (err) {
      log.warning(`Spot price fetch failed for zone ${zone}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return out.slice(0, maxItems);
}

export async function fetchEnergyChartsRenewableForecast(
  countries: string[],
  maxItems: number,
  scrapedAt: string
): Promise<PowerCarbonRecord[]> {
  const list = countries.length > 0 ? countries : ["de", "fr"];
  const perCountryLimit = Math.max(1, Math.ceil(maxItems / list.length));
  const out: PowerCarbonRecord[] = [];

  for (const cc of list) {
    try {
      const url = `https://api.energy-charts.info/ren_share_forecast?country=${encodeURIComponent(cc.toLowerCase())}`;
      const data = await fetchJson<EnergyChartsRenShareResponse>(url, 15000);
      const recs = normalizeRenewableShare(cc, data, scrapedAt);
      // Take hourly snapshots (every 4th 15-min interval) for compact high-signal output
      const hourly = recs.filter((_, idx) => idx % 4 === 0);
      out.push(...hourly.slice(0, perCountryLimit));
    } catch (err) {
      log.warning(`Renewable share fetch failed for ${cc}: ${err instanceof Error ? err.message : String(err)}`);
    }
  }
  return out.slice(0, maxItems);
}
