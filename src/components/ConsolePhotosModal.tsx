import React from 'react';
import {ArrowUpRight, X} from 'lucide-react';
import {CONSOLE_PHOTOS, ConsolePhotoReference} from '../data/machineSpecs';
import {MachineLogInput} from '../types/gym';

interface ConsolePhotosModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPrefillFromPhoto: (preset: Omit<MachineLogInput, 'sessionDate'>) => void;
}

export const ConsolePhotosModal: React.FC<ConsolePhotosModalProps> = ({
  isOpen,
  onClose,
  onPrefillFromPhoto,
}) => {
  if (!isOpen) return null;

  const handleUsePreset = (ref: ConsolePhotoReference) => {
    if (!ref.preset) return;
    onPrefillFromPhoto(ref.preset);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="console-photos-title"
    >
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-xl sm:rounded-3xl sm:p-6 dark:bg-slate-900">
        <div className="flex items-start justify-between gap-4 border-b border-slate-100 pb-4 dark:border-slate-800">
          <div>
            <h2
              id="console-photos-title"
              className="font-display text-lg font-bold text-slate-900 dark:text-white"
            >
              Machine Console Calibration Photos
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Reference photos from your Cross-Trainer and Turbuster Treadmill consoles
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close console photos"
            className="flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl text-slate-500 hover:bg-slate-100 dark:text-slate-400 dark:hover:bg-slate-800"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          {CONSOLE_PHOTOS.map((item) => (
            <div
              key={item.id}
              className="overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-50 dark:border-slate-800 dark:bg-slate-950"
            >
              <img
                src={item.imagePath}
                alt={item.title}
                className="h-56 w-full object-cover object-center"
              />
              <div className="p-4">
                <p className="font-display text-sm font-bold text-slate-900 dark:text-white">
                  {item.title}
                </p>
                <p className="mt-1 font-mono text-[11px] leading-relaxed tabular-nums text-slate-600 dark:text-slate-300">
                  {item.caption}
                </p>
                {item.preset && (
                  <button
                    type="button"
                    onClick={() => handleUsePreset(item)}
                    className="mt-3 inline-flex min-h-[44px] w-full items-center justify-center gap-1.5 rounded-xl bg-slate-900 px-4 text-xs font-semibold text-white transition hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200"
                  >
                    <span>Load Readings into Form</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
