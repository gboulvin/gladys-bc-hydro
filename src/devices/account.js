// -----------------------------------------------------------------------------
// Device type: BC HYDRO ACCOUNT.
// One read-only device per integration: the consumption, the cost, the tier
// (Step 1 / Step 2) and the current price of the BC Hydro account. It is
// polled; the read itself lives in src/usage.js.
// -----------------------------------------------------------------------------

import {
  DEVICE_FEATURE_CATEGORIES,
  DEVICE_FEATURE_TYPES,
  DEVICE_FEATURE_UNITS,
  DEVICE_POLL_FREQUENCIES,
} from '@gladysassistant/integration-sdk';
import { pollUsage } from '../usage.js';
import { DEVICE_TYPE, FEATURE, idsOf } from '../ids.js';

export const account = {
  key: DEVICE_TYPE,

  deviceExternalId(gladys) {
    return idsOf(gladys).device;
  },

  buildDevice(gladys) {
    const ids = idsOf(gladys);
    return {
      name: 'BC Hydro',
      external_id: ids.device,
      should_poll: true,
      poll_frequency: DEVICE_POLL_FREQUENCIES.EVERY_MINUTES,
      features: [
        {
          name: 'Latest daily consumption',
          external_id: ids.feature(FEATURE.DAILY_CONSUMPTION),
          category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
          type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.DAILY_CONSUMPTION,
          unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
          min: 0,
          max: 1000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          name: 'Latest daily cost',
          external_id: ids.feature(FEATURE.DAILY_COST),
          category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
          type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.DAILY_CONSUMPTION_COST,
          unit: DEVICE_FEATURE_UNITS.DOLLAR,
          min: 0,
          max: 1000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          name: 'Billing period consumption',
          external_id: ids.feature(FEATURE.PERIOD_CONSUMPTION),
          category: DEVICE_FEATURE_CATEGORIES.ENERGY_SENSOR,
          type: DEVICE_FEATURE_TYPES.ENERGY_SENSOR.ENERGY,
          unit: DEVICE_FEATURE_UNITS.KILOWATT_HOUR,
          min: 0,
          max: 100000,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          name: 'Current rate',
          external_id: ids.feature(FEATURE.CURRENT_RATE),
          category: DEVICE_FEATURE_CATEGORIES.CURRENCY,
          type: DEVICE_FEATURE_TYPES.CURRENCY.DECIMAL,
          unit: DEVICE_FEATURE_UNITS.DOLLAR,
          min: 0,
          max: 10,
          read_only: true,
          has_feedback: false,
          keep_history: true,
        },
        {
          // 'step1' | 'step2'; the TOU period ('peak' | 'off_peak') when TOU is on.
          name: 'Tier',
          external_id: ids.feature(FEATURE.TIER),
          category: DEVICE_FEATURE_CATEGORIES.TEXT,
          type: DEVICE_FEATURE_TYPES.TEXT.TEXT,
          min: 0,
          max: 0,
          read_only: true,
          has_feedback: false,
        },
      ],
    };
  },

  async onPoll(gladys, config) {
    await pollUsage(gladys, config);
  },
};
