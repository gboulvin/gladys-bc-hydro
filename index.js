// -----------------------------------------------------------------------------
// Entry point of the Gladys external integration: SDK wiring only. The logic
// lives in src/. Handlers are registered BEFORE connect().
//
// The Gladys supervisor provides GLADYS_HOST_API_URL, GLADYS_INTEGRATION_TOKEN
// and GLADYS_INTEGRATION_SELECTOR: `new GladysIntegration()` reads them.
// -----------------------------------------------------------------------------

import { GladysIntegration, logger } from '@gladysassistant/integration-sdk';
import { normalizeConfig, hasCredentials } from './src/config.js';
import { buildDiscoveredDevices, findBlueprintByDevice } from './src/devices/index.js';
import { ACTIONS } from './src/actions.js';
import { SCENE_ACTIONS } from './src/scenes.js';
import { WIDGETS, refreshWidgets } from './src/widgets.js';
import { connectionMessage, resetUsage } from './src/usage.js';

const gladys = new GladysIntegration();

// Current configuration (hot-reloaded via onConfigUpdated).
let config = normalizeConfig();

// --- Discovery ---------------------------------------------------------------
gladys.onScanRequest(async () => {
  logger.info('onScanRequest -> publishing discovered devices');
  await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
});

// --- Polling: Gladys polls once a minute; src/usage.js decides what is due ---
gladys.onPoll(async (device) => {
  const blueprint = findBlueprintByDevice(gladys, device);
  if (typeof blueprint?.onPoll !== 'function') return;
  try {
    await blueprint.onPoll(gladys, config);
    refreshWidgets(gladys);
  } catch (err) {
    // Log the code only: never the credentials nor a response.
    logger.warn(`Poll failed: ${err.code ?? err.message}`);
    throw err;
  }
});

// The devices are read-only: nothing to do on a command.
gladys.onSetValue(async (device) => {
  throw new Error(`${device.external_id} is read-only`);
});

// --- Manifest actions, scene actions, widgets --------------------------------
for (const [key, handler] of Object.entries(ACTIONS)) {
  gladys.onAction(key, () => handler(gladys, { config }));
}
for (const [key, handler] of Object.entries(SCENE_ACTIONS)) {
  gladys.onSceneAction(key, (fields) => handler(gladys, { fields, config }));
}
for (const [key, widget] of Object.entries(WIDGETS)) {
  gladys.onWidgetGet(key, (request) => widget.get(gladys, { ...request, config }));
  if (typeof widget.action === 'function') {
    gladys.onWidgetAction(key, (actionKey, params, { settings }) =>
      widget.action(gladys, { actionKey, params, settings, config }),
    );
  }
}

// --- Configuration updated by the user ---------------------------------------
gladys.onConfigUpdated(async (newConfig) => {
  logger.info('onConfigUpdated -> new configuration received');
  config = normalizeConfig(newConfig);
  resetUsage();
  await reportStatus();
  refreshWidgets(gladys);
});

async function reportStatus() {
  // Without credentials there is nothing to connect to; with them, the first
  // read (the next poll) reports the real status.
  if (!hasCredentials(config)) {
    await gladys.setConnectionStatus(false, connectionMessage('config'));
  }
}

// --- Connection lifecycle ----------------------------------------------------
gladys.on('connected', async () => {
  try {
    config = normalizeConfig(await gladys.getConfig());
    await gladys.publishDiscoveredDevices(buildDiscoveredDevices(gladys, config));
    await reportStatus();
    refreshWidgets(gladys);
  } catch (err) {
    logger.error('Post-connection initialization failed', err);
    await gladys
      .setConnectionStatus(false, {
        en: 'Initialization failed, check the integration logs.',
        fr: "L'initialisation a échoué, consultez les logs de l'intégration.",
        de: 'Initialisierung fehlgeschlagen, siehe Integrationslogs.',
        es: 'La inicialización falló, revise los registros de la integración.',
      })
      .catch(() => {});
  }
});

gladys.handleShutdown((signal) => {
  logger.info(`Received ${signal} -> graceful shutdown`);
});

logger.info('Starting the BC Hydro integration...');
gladys.connect().catch((err) => {
  logger.error('Initial connection failed', err);
  process.exit(1);
});
