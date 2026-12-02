// -----------------------------------------------------------------------------
// Device registry. Each device lives in its own file and exposes:
//   - key                        : short identifier (used in logs)
//   - deviceExternalId(gladys)   : the device external_id (for dispatch)
//   - buildDevice(gladys, config): the discovery payload sent to Gladys. Every
//     feature carries `name`, `min`, `max`, `read_only` and `has_feedback`,
//     even a text one (min: 0, max: 0)
//   - onPoll(gladys, config)     (optional): periodic read, for a device
//     published with a `poll_frequency`
// -----------------------------------------------------------------------------

import { account } from './account.js';

export const DEVICE_BLUEPRINTS = [account];

// Every scene trigger key the code fires: each one must be declared in the
// manifest `scene_triggers` field, or the core answers 404 (see the tests).
export { TRIGGERS } from '../usage.js';

/** Build the discovery payload for Gladys (all devices). */
export function buildDiscoveredDevices(gladys, config) {
  return DEVICE_BLUEPRINTS.map((bp) => bp.buildDevice(gladys, config));
}

/** Find the blueprint that owns a device, from its external_id. */
export function findBlueprintByDevice(gladys, device) {
  return DEVICE_BLUEPRINTS.find((bp) => bp.deviceExternalId(gladys) === device.external_id);
}
