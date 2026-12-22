# European Power Spot Prices & Grid Carbon Intensity Monitor

Automated pan-European electricity market & grid decarbonization feed combining official **Fraunhofer ISE Energy-Charts** day-ahead spot prices (EUR/MWh) and renewable share forecasts with **UK National Grid ESO** half-hourly carbon intensity (gCO2/kWh).

## Who Uses This Actor
- **Industrial & Manufacturing Energy Ops:** Automate daily load shifting to cheapest hours and trigger alerts on negative EUR/MWh spot prices.
- **BESS (Battery Storage) & EV Fleet Operators:** Feed day-ahead EPEX/ENTSO-E spot prices across `DE-LU`, `FR`, `NL`, `BE`, `AT`, `CH`, `ES`, `PL`, `DK1`, `SE3`, and `NO1` directly into n8n, Make, or optimization pipelines.
- **Data Center / AI Compute & ESG Scope 2 Teams:** Track hourly renewable generation share (%) and UK grid gCO2/kWh intensity for carbon-aware scheduling and CSRD reporting.

## Pricing (Pay-Per-Event)
- `run-start`: **$0.01** per Actor run
- `grid-interval`: **$0.005** per emitted power/carbon interval record

Built and maintained by **OrbitGuard Labs**.
