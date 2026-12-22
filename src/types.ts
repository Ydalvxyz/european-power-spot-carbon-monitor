export type SourceId =
  | "energy-charts-spot-prices"
  | "energy-charts-renewable-forecast"
  | "uk-grid-carbon-intensity";

export const ALL_SOURCES: SourceId[] = [
  "energy-charts-spot-prices",
  "energy-charts-renewable-forecast",
  "uk-grid-carbon-intensity",
];

export interface ActorInput {
  sources?: SourceId[];
  biddingZones?: string[];
  renewableCountries?: string[];
  onlyNegativePrices?: boolean;
  maxItems?: number;
  maxItemsPerSource?: number;
}

export interface PowerCarbonRecord {
  recordId: string;
  source: SourceId;
  region: string;
  metricType: "day_ahead_spot_price" | "renewable_share_forecast" | "grid_carbon_intensity";
  intervalStart: string;
  intervalEnd: string | null;
  priceEurMwh: number | null;
  isNegativePrice: boolean | null;
  renewableSharePct: number | null;
  solarSharePct: number | null;
  windOnshoreSharePct: number | null;
  windOffshoreSharePct: number | null;
  carbonIntensityForecast: number | null;
  carbonIntensityActual: number | null;
  carbonIntensityIndex: string | null;
  unit: string;
  licenseInfo: string | null;
  url: string;
  scrapedAt: string;
}
