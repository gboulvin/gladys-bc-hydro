// -----------------------------------------------------------------------------
// Scene actions (manifest `scene_actions`), keyed by the manifest key;
// index.js registers each with `gladys.onSceneAction`. Scene TRIGGERS are the
// other direction: they are fired by src/usage.js.
//
// `fields` arrive resolved; the handler resolves the declared `outputs`
// (scalars only). Throwing fails THIS action only: the scene goes on.
// -----------------------------------------------------------------------------

import { createLogger } from '@gladysassistant/integration-sdk';
import { refreshUsage } from './usage.js';
import { hasCredentials } from './config.js';

const logger = createLogger({ name: 'scenes' });

export const SCENE_ACTIONS = {
  // Read BC Hydro now instead of waiting for the next poll. A failure is
  // reported through the `refreshed` output (a scene action is never a
  // condition): the scene author gates the following actions on it.
  async refresh_usage(gladys, { config }) {
    logger.info('Scene action refresh_usage');
    if (!hasCredentials(config)) {
      return { refreshed: false, tier: '', daily_kwh: 0, period_kwh: 0 };
    }
    try {
      const summary = await refreshUsage(gladys, config);
      return {
        refreshed: true,
        tier: summary.tier,
        daily_kwh: summary.latestKwh,
        period_kwh: summary.periodKwh,
      };
    } catch (err) {
      logger.warn(`refresh_usage failed: ${err.code ?? err.message}`);
      return { refreshed: false, tier: '', daily_kwh: 0, period_kwh: 0 };
    }
  },
};
