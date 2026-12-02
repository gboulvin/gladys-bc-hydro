// Manifest actions (buttons of the Configuration screen), keyed by the
// manifest `actions` key. The resolved message is shown under the button.

import { refreshUsage, connectionMessage } from './usage.js';
import { hasCredentials } from './config.js';

export const ACTIONS = {
  async test_connection(gladys, { config }) {
    if (!hasCredentials(config)) return connectionMessage('config');
    try {
      const summary = await refreshUsage(gladys, config);
      return {
        en: `Connected. ${summary.periodKwh} kWh used in the billing period.`,
        fr: `Connecté. ${summary.periodKwh} kWh consommés sur la période de facturation.`,
        de: `Verbunden. ${summary.periodKwh} kWh im Abrechnungszeitraum verbraucht.`,
        es: `Conectado. ${summary.periodKwh} kWh consumidos en el periodo de facturación.`,
      };
    } catch (err) {
      return connectionMessage(err.code ?? 'network');
    }
  },
};
