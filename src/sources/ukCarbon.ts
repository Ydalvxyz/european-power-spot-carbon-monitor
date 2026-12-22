import type { PowerCarbonRecord } from "../types.js";
import { fetchJson, roundNum } from "../utils.js";

export interface UkCarbonResponse {
  data?: Array<{
    from?: string;
    to?: string;
    intensity?: {
      forecast?: number | null;
      actual?: number | null;
      index?: string | null;
    };
  }>;
}

export function normalizeUkCarbonIntensity(
  data: UkCarbonResponse,
  scrapedAt: string
): PowerCarbonRecord[] {
  const items = Array.isArray(data.data) ? data.data : [];
  const records: PowerCarbonRecord[] = [];

  for (const item of items) {
    if (!item.from) continue;
    records.push({
      recordId: `uk-ci:${item.from}`,
      source: "uk-grid-carbon-intensity",
      region: "GB",
      metricType: "grid_carbon_intensity",
      intervalStart: item.from,
      intervalEnd: item.to ?? null,
      priceEurMwh: null,
      isNegativePrice: null,
      renewableSharePct: null,
      solarSharePct: null,
      windOnshoreSharePct: null,
      windOffshoreSharePct: null,
      carbonIntensityForecast: roundNum(item.intensity?.forecast),
      carbonIntensityActual: roundNum(item.intensity?.actual),
      carbonIntensityIndex: item.intensity?.index ?? null,
      unit: "gCO2/kWh",
      licenseInfo: "CC BY 4.0 National Grid ESO Carbon Intensity API",
      url: "https://api.carbonintensity.org.uk/intensity/date",
      scrapedAt,
    });
  }
  return records;
}

export async function fetchUkGridCarbonIntensity(
  maxItems: number,
  scrapedAt: string
): Promise<PowerCarbonRecord[]> {
  const data = await fetchJson<UkCarbonResponse>("https://api.carbonintensity.org.uk/intensity/date", 15000);
  const recs = normalizeUkCarbonIntensity(data, scrapedAt);
  return recs.slice(-maxItems);
}
