// -----------------------------------------------------------------------------
// Dashboard widget: the BC Hydro status. Declarative content (no HTML): the
// core renders it with its theme and translations. See the SDK README.
// -----------------------------------------------------------------------------

import { createLogger, WIDGET_COLORS } from '@gladysassistant/integration-sdk';
import { FEATURE, idsOf } from './ids.js';
import { getLastSummary, refreshUsage, connectionMessage } from './usage.js';
import { hasCredentials } from './config.js';
import { RATE_PERIODS, TIERS } from './tariff.js';

const logger = createLogger({ name: 'widgets' });

export const STATUS_WIDGET = 'bc_hydro_status';
const ACTIONS = { REFRESH: 'refresh' };

const TIER_STATUS = {
  [TIERS.STEP_1]: {
    value: { en: 'Step 1', fr: 'Palier 1', de: 'Stufe 1', es: 'Nivel 1' },
    color: WIDGET_COLORS.SUCCESS,
  },
  [TIERS.STEP_2]: {
    value: { en: 'Step 2', fr: 'Palier 2', de: 'Stufe 2', es: 'Nivel 2' },
    color: WIDGET_COLORS.WARNING,
  },
};

const PERIOD_STATUS = {
  [RATE_PERIODS.PEAK]: {
    value: { en: 'Peak', fr: 'Pointe', de: 'Spitze', es: 'Punta' },
    color: WIDGET_COLORS.DANGER,
  },
  [RATE_PERIODS.OFF_PEAK]: {
    value: { en: 'Off-peak', fr: 'Creuses', de: 'Nebenzeit', es: 'Valle' },
    color: WIDGET_COLORS.SUCCESS,
  },
};

export const WIDGETS = {
  [STATUS_WIDGET]: {
    async get(gladys, { config }) {
      logger.debug(`onWidgetGet <- ${STATUS_WIDGET}`);
      const ids = idsOf(gladys);
      if (!hasCredentials(config)) {
        return {
          ttl_seconds: 300,
          components: [
            {
              type: 'text',
              text: connectionMessage('config'),
            },
          ],
        };
      }
      const summary = getLastSummary();
      const components = [
        // Live tiles: they follow the published states, no TTL involved.
        {
          type: 'value',
          label: { en: 'Daily use', fr: 'Conso. jour', de: 'Tagesverbr.', es: 'Uso diario' },
          icon: 'zap',
          device_feature: ids.feature(FEATURE.DAILY_CONSUMPTION),
        },
        {
          type: 'value',
          label: { en: 'Daily cost', fr: 'Coût du jour', de: 'Tageskosten', es: 'Coste diario' },
          icon: 'dollar-sign',
          device_feature: ids.feature(FEATURE.DAILY_COST),
        },
      ];
      if (summary) {
        const tier = TIER_STATUS[summary.tier];
        const items = [
          {
            label: { en: 'Tier', fr: 'Palier', de: 'Stufe', es: 'Nivel' },
            icon: 'layers',
            ...tier,
          },
          {
            label: {
              en: 'Step 1 used',
              fr: 'Palier 1 utilisé',
              de: 'Stufe 1 genutzt',
              es: 'Nivel 1 usado',
            },
            icon: 'percent',
            value: `${summary.step1Percent} %`,
            color: tier.color,
          },
          {
            label: {
              en: 'Rate (CAD/kWh)',
              fr: 'Tarif ($/kWh)',
              de: 'Tarif ($/kWh)',
              es: 'Tarifa ($/kWh)',
            },
            icon: 'tag',
            value: summary.rate.toFixed(4),
            color: WIDGET_COLORS.NEUTRAL,
          },
        ];
        if (summary.ratePeriod !== RATE_PERIODS.STEPPED) {
          items.push({
            label: { en: 'TOU period', fr: 'Période TOU', de: 'TOU-Zeit', es: 'Periodo TOU' },
            icon: 'clock',
            ...PERIOD_STATUS[summary.ratePeriod],
          });
        }
        components.push({ type: 'status', items });
      } else {
        components.push({
          type: 'text',
          text: {
            en: 'Waiting for the first read...',
            fr: 'En attente de la première lecture...',
            de: 'Warten auf die erste Abfrage...',
            es: 'Esperando la primera lectura...',
          },
          variant: 'caption',
        });
      }
      components.push({
        type: 'button',
        label: { en: 'Refresh', fr: 'Actualiser', de: 'Aktualisieren', es: 'Actualizar' },
        icon: 'refresh-cw',
        style: 'secondary',
        action: { key: ACTIONS.REFRESH },
      });
      return { ttl_seconds: 300, components };
    },

    async action(gladys, { actionKey, config }) {
      logger.info(`onWidgetAction <- ${STATUS_WIDGET}.${actionKey}`);
      if (actionKey === ACTIONS.REFRESH) {
        await refreshUsage(gladys, config);
        return {
          en: 'BC Hydro data refreshed.',
          fr: 'Données BC Hydro actualisées.',
          de: 'BC-Hydro-Daten aktualisiert.',
          es: 'Datos de BC Hydro actualizados.',
        };
      }
      throw new Error(`Unknown widget action: ${actionKey}`);
    },
  },
};

/** Ask the core to re-pull every widget now, instead of waiting for the TTL. */
export function refreshWidgets(gladys) {
  for (const key of Object.keys(WIDGETS)) {
    gladys.requestWidgetRefresh(key);
  }
}
