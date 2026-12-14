export {
  computeSessionEfficiency,
  formatMinutesLabel,
  getDailyTotals,
  getMachinePersonalRecords,
} from '../utils/gymStats';
import {parseTimeDisplayToSeconds} from '../data/machineSpecs';

export function parseTimeDisplayToSecondsSafe(val: string): number {
  return parseTimeDisplayToSeconds(val)?.seconds ?? 0;
}
