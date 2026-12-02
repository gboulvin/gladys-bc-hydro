// Identity of the BC Hydro account device, shared by the device, the usage
// refresh and the widget. External ids are forever: never change these.
export const DEVICE_TYPE = 'account';
// One BC Hydro account per installation: a fixed platform id, never a label
// or a credential.
export const PLATFORM_DEVICE_ID = 'main';

export const FEATURE = {
  DAILY_CONSUMPTION: 'daily-consumption',
  DAILY_COST: 'daily-cost',
  PERIOD_CONSUMPTION: 'period-consumption',
  CURRENT_RATE: 'current-rate',
  TIER: 'tier',
};

export const idsOf = (gladys) => gladys.externalIds(DEVICE_TYPE, PLATFORM_DEVICE_ID);
