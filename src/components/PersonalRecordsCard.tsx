import React from 'react';
import {Award} from 'lucide-react';
import {MachineLog} from '../types/gym';
import {getMachinePersonalRecords} from '../utils/gymStats';

interface PersonalRecordsCardProps {
  logs: MachineLog[];
}

export const PersonalRecordsCard: React.FC<PersonalRecordsCardProps> = ({logs}) => {
  const ellipticalPr = getMachinePersonalRecords(logs, 'elliptical');
  const treadmillPr = getMachinePersonalRecords(logs, 'treadmill');

  if (!ellipticalPr && !treadmillPr) {
    return null;
  }

  return (
    <section className="rounded-3xl border border-slate-200/80 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-base font-bold text-slate-900 dark:text-white">
            Personal Bests
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Highest single-session console records on your 2 machines
          </p>
        </div>
        <Award className="h-5 w-5 text-[#F94C10]" />
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
        {ellipticalPr && (
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-xs font-bold text-[#F94C10]">Cross-Trainer (Elliptical)</p>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Longest Time</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {ellipticalPr.longestTimeDisplay}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Top Distance</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {ellipticalPr.farthestDistanceKm.toFixed(2)} km
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Max Calories</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {ellipticalPr.maxCaloriesKcal} kcal
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Best Burn Rate</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {ellipticalPr.bestBurnRateKcalPerMin} kcal/m
                </dd>
              </div>
            </dl>
          </div>
        )}

        {treadmillPr && (
          <div className="rounded-2xl border border-slate-100 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/60">
            <p className="text-xs font-bold text-teal-600 dark:text-teal-400">
              Turbuster Treadmill
            </p>
            <dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Longest Time</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {treadmillPr.longestTimeDisplay}
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Top Distance</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {treadmillPr.farthestDistanceKm.toFixed(2)} km
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Max Calories</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {treadmillPr.maxCaloriesKcal} kcal
                </dd>
              </div>
              <div>
                <dt className="text-[11px] text-slate-500 dark:text-slate-400">Peak Incline / Spd</dt>
                <dd className="font-mono font-bold tabular-nums text-slate-900 dark:text-white">
                  {treadmillPr.peakInclinePct ?? 0}% · {treadmillPr.peakSpeedKmh.toFixed(1)} km/h
                </dd>
              </div>
            </dl>
          </div>
        )}
      </div>
    </section>
  );
};
