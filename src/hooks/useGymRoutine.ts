import {useCallback, useEffect, useState} from 'react';
import {User} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  deleteField,
  doc,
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
  db,
  handleFirestoreError,
  isAuthorizedOwnerUser,
  OperationType,
  OWNER_EMAIL,
} from '../firebase';
import {
  CustomRoutineItem,
  CustomRoutineItemInput,
  RoutineCheckin,
  RoutinePhase,
  StrengthLog,
  StrengthLogInput,
  WorkoutSplitId,
} from '../types/gym';

function tsToMs(val: unknown): number {
  if (val instanceof Timestamp) return val.toMillis();
  if (typeof val === 'object' && val !== null && 'seconds' in val) {
    return Number((val as {seconds: number}).seconds) * 1000;
  }
  return Date.now();
}

const VALID_SPLITS: WorkoutSplitId[] = ['full-body', 'push', 'pull', 'legs-core', 'cardio-mix'];
const VALID_PHASES: RoutinePhase[] = ['warmup', 'weightlifting', 'cardio', 'ending'];

function normalizeSplitId(val: unknown): WorkoutSplitId {
  return VALID_SPLITS.includes(val as WorkoutSplitId) ? (val as WorkoutSplitId) : 'full-body';
}

function normalizePhase(val: unknown): RoutinePhase {
  return VALID_PHASES.includes(val as RoutinePhase) ? (val as RoutinePhase) : 'weightlifting';
}

export function useGymRoutine(user: User | null, authReady: boolean) {
  const [checkins, setCheckins] = useState<RoutineCheckin[]>([]);
  const [strengthLogs, setStrengthLogs] = useState<StrengthLog[]>([]);
  const [customItems, setCustomItems] = useState<CustomRoutineItem[]>([]);
  const [loadingRoutine, setLoadingRoutine] = useState(true);
  const [asyncError, setAsyncError] = useState<Error | null>(null);

  const authorized = authReady && isAuthorizedOwnerUser(user);
  const uid = authorized && user ? user.uid : null;

  useEffect(() => {
    if (!uid) {
      setCheckins([]);
      setStrengthLogs([]);
      setCustomItems([]);
      setLoadingRoutine(false);
      return;
    }

    setLoadingRoutine(true);

    const checkinsQuery = query(
      collection(db, 'routineCheckins'),
      where('ownerUid', '==', uid),
      limit(180)
    );
    const strengthQuery = query(
      collection(db, 'strengthLogs'),
      where('ownerUid', '==', uid),
      limit(300)
    );
    const customQuery = query(
      collection(db, 'customRoutineItems'),
      where('ownerUid', '==', uid),
      limit(100)
    );

    const unsubCheckins = onSnapshot(
      checkinsQuery,
      (snap) => {
        const items: RoutineCheckin[] = snap.docs.map((d) => {
          const data = d.data();
          const rawIds = Array.isArray(data.completedIds)
            ? data.completedIds.filter((x): x is string => typeof x === 'string')
            : [];
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
            ownerEmail: String(data.ownerEmail || OWNER_EMAIL),
            sessionDate: String(data.sessionDate || ''),
            splitId: normalizeSplitId(data.splitId),
            completedIds: rawIds,
            totalCount: Number(data.totalCount || 1),
            completedCount: Number(data.completedCount || rawIds.length),
            notes: typeof data.notes === 'string' ? data.notes : undefined,
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
          };
        });
        items.sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
        setCheckins(items);
        setLoadingRoutine(false);
      },
      (err) => {
        setLoadingRoutine(false);
        try {
          handleFirestoreError(err, OperationType.LIST, 'routineCheckins');
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const unsubStrength = onSnapshot(
      strengthQuery,
      (snap) => {
        const items: StrengthLog[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
            ownerEmail: String(data.ownerEmail || OWNER_EMAIL),
            sessionDate: String(data.sessionDate || ''),
            phase: normalizePhase(data.phase),
            exerciseId: String(data.exerciseId || ''),
            exerciseName: String(data.exerciseName || ''),
            sets: typeof data.sets === 'number' ? data.sets : undefined,
            reps: typeof data.reps === 'number' ? data.reps : undefined,
            weightKg: typeof data.weightKg === 'number' ? data.weightKg : undefined,
            durationMin: typeof data.durationMin === 'number' ? data.durationMin : undefined,
            notes: typeof data.notes === 'string' ? data.notes : undefined,
            createdAtMs: tsToMs(data.createdAt),
            updatedAtMs: tsToMs(data.updatedAt),
          };
        });
        items.sort((a, b) => {
          if (a.sessionDate !== b.sessionDate) {
            return b.sessionDate.localeCompare(a.sessionDate);
          }
          return b.updatedAtMs - a.updatedAtMs;
        });
        setStrengthLogs(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'strengthLogs');
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    const unsubCustom = onSnapshot(
      customQuery,
      (snap) => {
        const items: CustomRoutineItem[] = snap.docs.map((d) => {
          const data = d.data();
          return {
            id: d.id,
            ownerUid: String(data.ownerUid || uid),
            ownerEmail: String(data.ownerEmail || OWNER_EMAIL),
            splitId: normalizeSplitId(data.splitId),
            phase: normalizePhase(data.phase),
            title: String(data.title || ''),
            prescription: String(data.prescription || ''),
            defaultSets: typeof data.defaultSets === 'number' ? data.defaultSets : undefined,
            defaultReps: typeof data.defaultReps === 'number' ? data.defaultReps : undefined,
            defaultWeightKg:
              typeof data.defaultWeightKg === 'number' ? data.defaultWeightKg : undefined,
            defaultMinutes:
              typeof data.defaultMinutes === 'number' ? data.defaultMinutes : undefined,
            createdAtMs: tsToMs(data.createdAt),
          };
        });
        items.sort((a, b) => a.createdAtMs - b.createdAtMs);
        setCustomItems(items);
      },
      (err) => {
        try {
          handleFirestoreError(err, OperationType.LIST, 'customRoutineItems');
        } catch (wrapped) {
          setAsyncError(wrapped instanceof Error ? wrapped : new Error(String(wrapped)));
        }
      }
    );

    return () => {
      unsubCheckins();
      unsubStrength();
      unsubCustom();
    };
  }, [uid]);

  const saveDayCheckin = useCallback(
    async (
      sessionDate: string,
      splitId: WorkoutSplitId,
      completedIds: string[],
      totalCount: number
    ) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can update the gym routine.');
      }
      const docId = `${user.uid}_${sessionDate}`;
      const path = `routineCheckins/${docId}`;
      const boundedIds = Array.from(new Set(completedIds))
        .map((s) => s.slice(0, 80))
        .slice(0, 80);
      const boundedTotal = Math.min(80, Math.max(1, Math.round(totalCount)));
      const boundedCompleted = Math.min(80, Math.max(0, boundedIds.length));

      const existing = checkins.find((c) => c.id === docId || c.sessionDate === sessionDate);
      try {
        if (existing) {
          await updateDoc(doc(db, 'routineCheckins', existing.id), {
            sessionDate,
            splitId,
            completedIds: boundedIds,
            totalCount: boundedTotal,
            completedCount: boundedCompleted,
            updatedAt: serverTimestamp(),
          });
        } else {
          await setDoc(doc(db, 'routineCheckins', docId), {
            ownerUid: user.uid,
            ownerEmail: OWNER_EMAIL,
            sessionDate,
            splitId,
            completedIds: boundedIds,
            totalCount: boundedTotal,
            completedCount: boundedCompleted,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, checkins]
  );

  const toggleRoutineItem = useCallback(
    async (
      sessionDate: string,
      splitId: WorkoutSplitId,
      itemId: string,
      totalCount: number
    ) => {
      const existing = checkins.find((c) => c.sessionDate === sessionDate);
      const prevIds = existing?.completedIds || [];
      const exists = prevIds.includes(itemId);
      const nextIds = exists ? prevIds.filter((id) => id !== itemId) : [...prevIds, itemId];
      await saveDayCheckin(sessionDate, splitId, nextIds, totalCount);
      return !exists;
    },
    [checkins, saveDayCheckin]
  );

  const changeDaySplit = useCallback(
    async (sessionDate: string, splitId: WorkoutSplitId, totalCount: number) => {
      const existing = checkins.find((c) => c.sessionDate === sessionDate);
      await saveDayCheckin(sessionDate, splitId, existing?.completedIds || [], totalCount);
    },
    [checkins, saveDayCheckin]
  );

  const saveStrengthLog = useCallback(
    async (input: StrengthLogInput) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can log strength exercises.');
      }
      const cleanName = input.exerciseName.trim().slice(0, 80);
      const cleanExId = input.exerciseId.trim().slice(0, 64);
      if (!cleanName || !cleanExId) {
        throw new Error('Exercise name is required.');
      }

      const existing = strengthLogs.find(
        (s) => s.sessionDate === input.sessionDate && s.exerciseId === cleanExId
      );
      const docId =
        existing?.id || `str_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const path = `strengthLogs/${docId}`;

      const optionalNums: Record<string, number | undefined> = {
        sets:
          input.sets !== undefined && Number.isFinite(input.sets) && input.sets >= 1
            ? Math.min(30, Math.round(input.sets))
            : undefined,
        reps:
          input.reps !== undefined && Number.isFinite(input.reps) && input.reps >= 1
            ? Math.min(200, Math.round(input.reps))
            : undefined,
        weightKg:
          input.weightKg !== undefined && Number.isFinite(input.weightKg) && input.weightKg >= 0
            ? Math.min(500, Math.round(input.weightKg * 10) / 10)
            : undefined,
        durationMin:
          input.durationMin !== undefined &&
          Number.isFinite(input.durationMin) &&
          input.durationMin >= 1
            ? Math.min(300, Math.round(input.durationMin))
            : undefined,
      };

      const cleanNotes =
        input.notes && input.notes.trim() ? input.notes.trim().slice(0, 200) : undefined;

      try {
        if (existing) {
          const patch: Record<string, unknown> = {
            sessionDate: input.sessionDate,
            phase: input.phase,
            exerciseId: cleanExId,
            exerciseName: cleanName,
            updatedAt: serverTimestamp(),
          };
          for (const key of ['sets', 'reps', 'weightKg', 'durationMin'] as const) {
            if (optionalNums[key] !== undefined) {
              patch[key] = optionalNums[key];
            } else if (existing[key] !== undefined) {
              patch[key] = deleteField();
            }
          }
          if (cleanNotes !== undefined) {
            patch.notes = cleanNotes;
          } else if (existing.notes !== undefined) {
            patch.notes = deleteField();
          }
          await updateDoc(doc(db, 'strengthLogs', existing.id), patch);
        } else {
          const payload: Record<string, unknown> = {
            ownerUid: user.uid,
            ownerEmail: OWNER_EMAIL,
            sessionDate: input.sessionDate,
            phase: input.phase,
            exerciseId: cleanExId,
            exerciseName: cleanName,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          };
          for (const key of ['sets', 'reps', 'weightKg', 'durationMin'] as const) {
            if (optionalNums[key] !== undefined) {
              payload[key] = optionalNums[key];
            }
          }
          if (cleanNotes !== undefined) {
            payload.notes = cleanNotes;
          }
          await setDoc(doc(db, 'strengthLogs', docId), payload);
        }
      } catch (err) {
        handleFirestoreError(err, existing ? OperationType.UPDATE : OperationType.CREATE, path);
      }
    },
    [user, strengthLogs]
  );

  const deleteStrengthLog = useCallback(
    async (logId: string) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can delete strength logs.');
      }
      try {
        await deleteDoc(doc(db, 'strengthLogs', logId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `strengthLogs/${logId}`);
      }
    },
    [user]
  );

  const addCustomRoutineItem = useCallback(
    async (input: CustomRoutineItemInput) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can add custom items.');
      }
      const title = input.title.trim().slice(0, 80);
      const prescription = input.prescription.trim().slice(0, 60) || '3 × 12 reps';
      if (!title) {
        throw new Error('Enter an exercise or routine item name.');
      }

      const docId = `citem_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
      const payload: Record<string, unknown> = {
        ownerUid: user.uid,
        ownerEmail: OWNER_EMAIL,
        splitId: input.splitId,
        phase: input.phase,
        title,
        prescription,
        createdAt: serverTimestamp(),
      };
      if (input.defaultSets !== undefined && Number.isFinite(input.defaultSets) && input.defaultSets >= 1) {
        payload.defaultSets = Math.min(30, Math.round(input.defaultSets));
      }
      if (input.defaultReps !== undefined && Number.isFinite(input.defaultReps) && input.defaultReps >= 1) {
        payload.defaultReps = Math.min(200, Math.round(input.defaultReps));
      }
      if (
        input.defaultWeightKg !== undefined &&
        Number.isFinite(input.defaultWeightKg) &&
        input.defaultWeightKg >= 0
      ) {
        payload.defaultWeightKg = Math.min(500, Math.round(input.defaultWeightKg * 10) / 10);
      }
      if (
        input.defaultMinutes !== undefined &&
        Number.isFinite(input.defaultMinutes) &&
        input.defaultMinutes >= 1
      ) {
        payload.defaultMinutes = Math.min(300, Math.round(input.defaultMinutes));
      }

      try {
        await setDoc(doc(db, 'customRoutineItems', docId), payload);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `customRoutineItems/${docId}`);
      }
    },
    [user]
  );

  const deleteCustomRoutineItem = useCallback(
    async (itemId: string) => {
      if (!user || !isAuthorizedOwnerUser(user)) {
        throw new Error('Only the verified owner account can remove custom items.');
      }
      try {
        await deleteDoc(doc(db, 'customRoutineItems', itemId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `customRoutineItems/${itemId}`);
      }
    },
    [user]
  );

  if (asyncError) {
    throw asyncError;
  }

  return {
    checkins,
    strengthLogs,
    customItems,
    loadingRoutine,
    saveDayCheckin,
    toggleRoutineItem,
    changeDaySplit,
    saveStrengthLog,
    deleteStrengthLog,
    addCustomRoutineItem,
    deleteCustomRoutineItem,
  };
}
