# BC Hydro

Follow your BC Hydro electricity usage in Gladys: consumption, cost, the two-step rate (Step 1 / Step 2) and, optionally, the Time-of-Use (TOU) rate. The integration is **cloud only** and works for **Canada** (British Columbia).

## Installation

1. In Gladys, open **Integrations**, then the external integrations store.
2. Search for **BC Hydro** and click **Install**.
3. Wait for the container to start: the integration shows up in the list.

## Configuration

- **E-mail** and **Password**: your BC Hydro customer portal sign-in. Smart-meter data must be available on your account. It is published with about a day of delay.
- **Two-step rate**: the Step 1 allowance (kWh per day: 1,350 kWh per 60 days = 22.5), and the Step 1 and Step 2 prices in $/kWh. The defaults are approximate, BC Hydro revises them every year: check your bill.
- **Time-of-Use rate (optional)**: turn it on if you are on the TOU rate, then set the peak hours and the peak and off-peak prices. Costs and rates then follow the hours instead of the two steps.
- **Refresh interval**: how often BC Hydro is read (one hour by default).

Use **Test the connection** to check your credentials.

> BC Hydro has no public API. The integration signs in to the customer portal like the Home Assistant integration does, so a change on the portal can break it. Report any problem on the GitHub repository.

## Usage

In **Discovery**, add the **BC Hydro** device. It provides:

- latest daily consumption (kWh) and cost ($);
- billing period consumption (kWh);
- current rate ($/kWh);
- the tier (`step1` / `step2`), or the TOU period (`peak` / `off_peak`) when TOU is on.

## Scenes and dashboards

**Triggers**

- _Tier changed_: the billing period moved to Step 1 or Step 2. Variables: `tier`, `previous_tier`, `period_kwh`.
- _TOU period changed_: the TOU rate entered or left the peak hours. Variables: `period`, `rate`.

**Action**

- _Refresh BC Hydro data_: reads BC Hydro now. Outputs: `refreshed`, `tier`, `daily_kwh`, `period_kwh`.

**Widget**

- _BC Hydro_: daily use and cost, tier, Step 1 usage, rate, TOU period, and a refresh button.

## Help

A question or a problem? Ask on the [Gladys community forum](https://community.gladysassistant.com) or open an issue on the [GitHub repository](https://github.com/gboulvin/gladys-bc-hydro/issues).
