import {useCallback, useEffect, useState} from 'react';
import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
  getDoc,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CONSOLE_BOUNDS,
  CONSOLE_PHOTOS,
  DEFAULT_OWNER_TARGETS,
  formatLocalDateKey,
  parseTimeDisplayToSeconds,
} from '../data/machineSpecs';
import {
  db,
  handleFirestoreError,
  isAuthorizedOwnerUser,
  OperationType,
  OWNER_EMAIL,
} from '../firebase';
import {MachineLog, MachineLogInput, OwnerTargets} from '../types/gym';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as {seconds: number}).seconds) * 1000;
  }
  return Date.now();
}

function sanitizeLogPayload(input: MachineLogInput, user: User, isCreate: boolean) {
  const parsedTime = parseTimeDisplayToSeconds(input.timeDisplay);
  if (!parsedTime) {
    throw new Error('Enter a valid time in MM:SS format (e.g., 31:54 or 20:23).');
  }
  if (!CONSOLE_BOUNDS.sessionDatePattern.test(input.sessionDate)) {
    throw new Error('Invalid workout date.');
  }

  const distanceKm = Number(input.distanceKm);
  const caloriesKcal = Number(input.caloriesKcal);
  if (!Number.isFinite(distanceKm) || distanceKm < 0 || distanceKm > CONSOLE_BOUNDS.maxDistanceKm) {
    throw new Error(`Distance must be between 0 and ${CONSOLE_BOUNDS.maxDistanceKm} km.`);
  }
  if (
    !Number.isFinite(caloriesKcal) ||
    caloriesKcal < 0 ||
    caloriesKcal > CONSOLE_BOUNDS.maxCaloriesKcal
  ) {
    throw new Error(`Calories must be between 0 and ${CONSOLE_BOUNDS.maxCaloriesKcal} kcal.`);
  }

  const base: Record<string, unknown> = {
    ownerUid: user.uid,
    ownerEmail: OWNER_EMAIL,
    machineType: input.machineType,
    sessionDate: input.sessionDate,
    durationSeconds: parsedTime.seconds,
    timeDisplay: parsedTime.normalized,
    distanceKm: Math.round(distanceKm * 100) / 100,
    caloriesKcal: Math.round(caloriesKcal * 10) / 10,
    updatedAt: serverTimestamp(),
  };

  if (isCreate) {
    base.source = input.source || 'manual';
    base.createdAt = serverTimestamp();
  }

  if (input.machineType === 'elliptical') {
    if (input.rpm !== undefined && Number.isFinite(input.rpm)) {
      base.rpm = Math.min(CONSOLE_BOUNDS.maxRpm, Math.max(0, Math.round(input.rpm)));
    }
    if (input.resistanceMode !== undefined && input.resistanceMode.trim()) {
      base.resistanceMode = input.resistanceMode
        .trim()
        .slice(0, CONSOLE_BOUNDS.maxResistanceLength);
    }
    if (input.watt !== undefined && Number.isFinite(input.watt)) {
      base.watt = Math.min(CONSOLE_BOUNDS.maxWatt, Math.max(0, Math.round(input.watt)));
    }
    if (input.speedKmh !== undefined && Number.isFinite(input.speedKmh)) {
      base.speedKmh = Math.min(
        CONSOLE_BOUNDS.maxSpeedKmh,
        Math.max(0, Math.round(input.speedKmh * 10) / 10)
      );
    }
    if (input.pulseBpm !== undefined && Number.isFinite(input.pulseBpm)) {
      base.pulseBpm = Math.min(
        CONSOLE_BOUNDS.maxHeartRate,
        Math.max(0, Math.round(input.pulseBpm))
      );
    }
  } else {
    if (input.inclinePct !== undefined && Number.isFinite(input.inclinePct)) {
      base.inclinePct = Math.min(
        CONSOLE_BOUNDS.maxInclinePct,
        Math.max(0, Math.round(input.inclinePct * 10) / 10)
      );
    }
    if (input.speedKmh !== undefined && Number.isFinite(input.speedKmh)) {
      base.speedKmh = Math.min(
        CONSOLE_BOUNDS.maxSpeedKmh,
        Math.max(0, Math.round(input.speedKmh * 10) / 10)
      );
    }
    if (input.heartRateBpm !== undefined && Number.isFinite(input.heartRateBpm)) {
      base.heartRateBpm = Math.min(
        CONSOLE_BOUNDS.maxHeartRate,
        Math.max(0, Math.round(input.heartRateBpm))
      );
    }
  }

  if (input.notes && input.notes.trim()) {
    base.notes = input.notes.trim().slice(0, CONSOLE_BOUNDS.maxNotesLength);
  }

  return base;
}

export function useMachineLogs(user: User | null, authReady: boolean) {
  const [logs, setLogs] = useState<MachineLog[]>([]);
  const [targets, setTargets] = useState<OwnerTargets>(DEFAULT_OWNER_TARGETS);
  const [loadingLogs, setLoadingLogs] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const authorized = authReady && isAuthorizedOwnerUser(user);
  const uid = authorized && user ? user.uid : null;

  // Live subscription to owner's machine logs
  useEffect(() => {
    if (!uid) {
      setLogs([]);
      setLoadingLogs(false);
      return;
    }

    setLoadingLogs(true);
    const logsPath = 'machineLogs';
    const q = query(collection(db, logsPath), where('ownerUid', '==', uid), limit(300));

    const unsubscribe = onSnapshot(
      q,
      (snapshot) => {
        const items: MachineLog[] = snapshot.docs.map((docSnap) => {
          const d = docSnap.data();
          return {
            id: docSnap.id,
            ownerUid: String(d.ownerUid || uid),
            ownerEmail: String(d.ownerEmail || OWNER_EMAIL),
            machineType: d.machineType === 'treadmill' ? 'treadmill' : 'elliptical',
            sessionDate: String(d.sessionDate || ''),
            durationSeconds: Number(d.durationSeconds || 0),
            timeDisplay: String(d.timeDisplay || '00:00'),
            distanceKm: Number(d.distanceKm || 0),
            caloriesKcal: Number(d.caloriesKcal || 0),
            rpm: typeof d.rpm === 'number' ? d.rpm : undefined,
            resistanceMode: typeof d.resistanceMode === 'string' ? d.resistanceMode : undefined,
            watt: typeof d.watt === 'number' ? d.watt : undefined,
            speedKmh: typeof d.speedKmh === 'number' ? d.speedKmh : undefined,
            pulseBpm: typeof d.pulseBpm === 'number' ? d.pulseBpm : undefined,
            inclinePct: typeof d.inclinePct === 'number' ? d.inclinePct : undefined,
            heartRateBpm: typeof d.heartRateBpm === 'number' ? d.heartRateBpm : undefined,
            notes: typeof d.notes === 'string' ? d.notes : undefined,
            source: d.source === 'photo-import' ? 'photo-import' : 'manual',
            createdAtMs: tsToMs(d.createdAt),
            updatedAtMs: tsToMs(d.updatedAt),
          };
        });

        items.sort((a, b) => {
          if (a.sessionDate !== b.sessionDate) {
            return b.sessionDate.localeCompare(a.sessionDate);
          }
          return b.createdAtMs - a.createdAtMs;
        });

        setLogs(items);
        setLoadingLogs(false);
      },
      (error) => {
        setLoadingLogs(false);
        try {
          handleFirestoreError(error, OperationType.LIST, logsPath);
        } catch (err) {
          setAsyncError(err instanceof Error ? err : new Error(String(err)));
        }
      }
    );

    return unsubscribe;
  }, [uid]);

  // One-time read of ownerSettings/{uid}
  useEffect(() => {
    if (!uid) {
      setTargets(DEFAULT_OWNER_TARGETS);
      return;
    }

    let cancelled = false;
    const settingsPath = `ownerSettings/${uid}`;
    void (async () => {
      try {
        const snap = await getDoc(doc(db, 'ownerSettings', uid));
        if (!cancelled && snap.exists()) {
          const d = snap.data();
          setTargets({
            dailyDistanceTargetKm: Number(
              d.dailyDistanceTargetKm ?? DEFAULT_OWNER_TARGETS.dailyDistanceTargetKm
            ),
            dailyMinutesTarget: Number(
              d.dailyMinutesTarget ?? DEFAULT_OWNER_TARGETS.dailyMinutesTarget
            ),
            dailyCaloriesTarget: Number(
              d.dailyCaloriesTarget ?? DEFAULT_OWNER_TARGETS.dailyCaloriesTarget
            ),
            weeklyGymDaysTarget: Number(
              d.weeklyGymDaysTarget ?? DEFAULT_OWNER_TARGETS.weeklyGymDaysTarget
            ),
            habitGoalDays: Number(
              d.habitGoalDays ?? DEFAULT_OWNER_TARGETS.habitGoalDays
            ),
          });
        }
      } catch (error) {
        if (!cancelled) {
          try {
            handleFirestoreError(error, OperationType.GET, settingsPath);
          } catch (err) {
            setAsyncError(err instanceof Error ? err : new Error(String(err)));
          }
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [uid]);

  const createLog = useCallback(
    async (input: MachineLogInput) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can add workout logs.');
      }
      const docId = `log_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const payload = sanitizeLogPayload(input, user, true);
      const path = `machineLogs/${docId}`;
      try {
        await setDoc(doc(db, 'machineLogs', docId), payload);
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    },
    [user]
  );

  const updateLog = useCallback(
    async (logId: string, input: MachineLogInput) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can update workout logs.');
      }
      const existing = logs.find((l) => l.id === logId);
      if (!existing) {
        throw new Error('Workout entry not found.');
      }
      const sanitized = sanitizeLogPayload(input, user, false);
      const path = `machineLogs/${logId}`;
      // Build full replacement object matching existing doc + updated fields without immutable keys
      const patch: Record<string, unknown> = {
        machineType: sanitized.machineType,
        sessionDate: sanitized.sessionDate,
        durationSeconds: sanitized.durationSeconds,
        timeDisplay: sanitized.timeDisplay,
        distanceKm: sanitized.distanceKm,
        caloriesKcal: sanitized.caloriesKcal,
        updatedAt: serverTimestamp(),
      };

      const optionalFields = [
        'rpm',
        'resistanceMode',
        'watt',
        'speedKmh',
        'pulseBpm',
        'inclinePct',
        'heartRateBpm',
        'notes',
      ] as const;

      for (const key of optionalFields) {
        if (sanitized[key] !== undefined) {
          patch[key] = sanitized[key];
        } else if (existing[key] !== undefined) {
          patch[key] = deleteField();
        }
      }

      try {
        await updateDoc(doc(db, 'machineLogs', logId), patch);
      } catch (error) {
        handleFirestoreError(error, OperationType.UPDATE, path);
      }
    },
    [user, logs]
  );

  const deleteLog = useCallback(
    async (logId: string) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can delete workout logs.');
      }
      const path = `machineLogs/${logId}`;
      try {
        await deleteDoc(doc(db, 'machineLogs', logId));
      } catch (error) {
        handleFirestoreError(error, OperationType.DELETE, path);
      }
    },
    [user]
  );

  const importPhotoSessions = useCallback(async () => {
    if (!user || !isAuthorizedOwnerUser(user)) {
      throw new Error('Only the verified owner account can import sessions.');
    }
    const todayKey = formatLocalDateKey(new Date());
    const presets = CONSOLE_PHOTOS.filter((p) => Boolean(p.preset));
    let importedCount = 0;

    for (const ref of presets) {
      if (!ref.preset) continue;
      // Avoid duplicate import if an identical photo-import entry already exists
      const duplicate = logs.some(
        (l) =>
          l.source === 'photo-import' &&
          l.machineType === ref.preset!.machineType &&
          l.timeDisplay === ref.preset!.timeDisplay &&
          l.distanceKm === ref.preset!.distanceKm &&
          l.caloriesKcal === ref.preset!.caloriesKcal
      );
      if (duplicate) continue;

      const docId = `photo_${ref.id.replace(/[^a-zA-Z0-9_-]/g, '_')}`;
      const payload = sanitizeLogPayload(
        {
          ...ref.preset,
          sessionDate: todayKey,
        },
        user,
        true
      );
      const path = `machineLogs/${docId}`;
      try {
        await setDoc(doc(db, 'machineLogs', docId), payload);
        importedCount += 1;
      } catch (error) {
        handleFirestoreError(error, OperationType.CREATE, path);
      }
    }

    return importedCount;
  }, [user, logs]);

  const saveTargets = useCallback(
    async (next: OwnerTargets) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can update targets.');
      }
      const cleanTargets: OwnerTargets = {
        dailyDistanceTargetKm: Math.min(
          100,
          Math.max(0.1, Math.round(Number(next.dailyDistanceTargetKm) * 10) / 10)
        ),
        dailyMinutesTarget: Math.min(
          600,
          Math.max(5, Math.round(Number(next.dailyMinutesTarget)))
        ),
        dailyCaloriesTarget: Math.min(
          10000,
          Math.max(10, Math.round(Number(next.dailyCaloriesTarget)))
        ),
        weeklyGymDaysTarget: Math.min(
          7,
          Math.max(1, Math.round(Number(next.weeklyGymDaysTarget || DEFAULT_OWNER_TARGETS.weeklyGymDaysTarget)))
        ),
        habitGoalDays: Math.min(
          365,
          Math.max(7, Math.round(Number(next.habitGoalDays || DEFAULT_OWNER_TARGETS.habitGoalDays)))
        ),
      };
      const path = `ownerSettings/${user.uid}`;
      try {
        await setDoc(doc(db, 'ownerSettings', user.uid), {
          ownerUid: user.uid,
          ownerEmail: OWNER_EMAIL,
          ...cleanTargets,
          updatedAt: serverTimestamp(),
        });
        setTargets(cleanTargets);
      } catch (error) {
        handleFirestoreError(error, OperationType.WRITE, path);
      }
    },
    [user]
  );

  if (asyncError) {
    throw asyncError;
  }

  return {
    logs,
    targets,
    loadingLogs,
    createLog,
    updateLog,
    deleteLog,
    importPhotoSessions,
    saveTargets,
  };
}
