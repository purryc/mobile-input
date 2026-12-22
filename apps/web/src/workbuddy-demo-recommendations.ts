import {useEffect, useRef, useState} from 'react';
import {
  pendingDemoRecommendations,
  recommendationIdentity,
  revealDemoRecommendations,
  type DemoDraft,
} from '../../../packages/core/workbuddy-demo-state';
import type {DemoControlBinding} from '../../../packages/core/workbuddy-demo-controls';

export function isAgentCapability(kind: DemoControlBinding["kind"]): kind is "expert" | "skills" | "connectors" {
  return kind === "expert" || kind === "skills" || kind === "connectors";
}

type ScheduledEntry = {
  capabilityText?: string;
  id: string;
  prepTimer: ReturnType<typeof setTimeout>;
  revealTimer: ReturnType<typeof setTimeout>;
};

/**
 * Progressive per-candidate recommendation scheduler.
 * Typed suggestions stabilize per phrase. Dictation settles per pause. Agent capabilities
 * wait for the whole dictation to end and the complete draft to settle.
 */
export function useDemoRecommendations(
  draft: DemoDraft | undefined,
  update: (owner: string, change: (draft: DemoDraft) => DemoDraft) => void,
  recording: boolean,
  unsettled: {owner: string; text: string; start: number; end: number; settleAt: number} | null,
  onSettled: () => void,
) {
  const latest = useRef({draft, update, recording, onSettled, unsettled});
  latest.current = {draft, update, recording, onSettled, unsettled};
  const scheduled = useRef<Map<string, ScheduledEntry>>(new Map());
  const scheduledOwner = useRef<string | undefined>(undefined);
  const generation = useRef(0);
  const pausedOwner = useRef<string | undefined>(undefined);
  const suppressed = useRef<string | undefined>(undefined);
  const [visibility, setVisibility] = useState(0);
  const [pending, setPending] = useState<{
    owner: string;
    controls: DemoControlBinding[];
  } | null>(null);
  const key = draft ? JSON.stringify([draft.id, draft.text]) : '';
  const signature = JSON.stringify(
    draft && [
      draft.controls
        ?.filter(c => c.origin !== 'recommended')
        .map(c => [c.id, c.origin, c.phrase, c.revision, c.value]),
      draft.dismissedControls,
    ],
  );

  /**
   * Cancels all scheduled candidate timers.
   */
  function clearAll() {
    generation.current++;
    for (const entry of scheduled.current.values()) {
      clearTimeout(entry.prepTimer);
      clearTimeout(entry.revealTimer);
    }
    scheduled.current.clear();
  }

  /**
   * Pauses pending recommendations for the active draft (e.g. during Send validation).
   */
  function pause() {
    pausedOwner.current = latest.current.draft?.id;
    clearAll();
    setPending(null);
  }

  /**
   * Resumes recommendation scheduling after a pause.
   */
  function resume() {
    pausedOwner.current = undefined;
    suppressed.current = undefined;
    setVisibility(n => n + 1);
  }

  /**
   * Cancels pending recommendations for the given draft snapshot.
   */
  function cancel(current = latest.current.draft) {
    clearAll();
    pausedOwner.current = undefined;
    suppressed.current = current
      ? JSON.stringify([current.id, current.text])
      : '';
    setPending(null);
  }

  // A repeated final callback or stopping the microphone doesn't restart the
  // one-second window. Explicit and inferred inline tokens appear together.
  useEffect(() => {
    if (!unsettled) return;
    const timer = setTimeout(() => {
      const current = latest.current;
      if (current.unsettled !== unsettled || !current.draft) return;
      current.onSettled();
      if (pausedOwner.current === unsettled.owner || suppressed.current === key || document.hidden) return;
      const ids = pendingDemoRecommendations(current.draft)
        .filter(c => !isAgentCapability(c.kind)).map(c => c.id);
      if (ids.length) current.update(unsettled.owner, d =>
        d.text === unsettled.text ? revealDemoRecommendations(d, ids) : d);
    }, Math.max(0, unsettled.settleAt - Date.now()));
    return () => clearTimeout(timer);
  }, [unsettled, key]);

  useEffect(() => {
    if (suppressed.current && suppressed.current !== key) {
      suppressed.current = undefined;
    }
    if (pausedOwner.current && pausedOwner.current !== draft?.id) {
      pausedOwner.current = undefined;
    }
    if (scheduledOwner.current !== draft?.id) {
      clearAll();
      setPending(null);
      scheduledOwner.current = draft?.id;
    }
    if (
      !draft ||
      pausedOwner.current === draft.id ||
      suppressed.current === key ||
      document.hidden
    ) {
      clearAll();
      setPending(null);
      return;
    }

    const candidates = pendingDemoRecommendations(draft).filter(c =>
      isAgentCapability(c.kind) ? !recording : !unsettled);
    const byIdentity = new Map(
      candidates.map(c => [recommendationIdentity(c), c]),
    );

    // Prune any previously scheduled candidate that is no longer valid in the current text
    const removedIds = new Set<string>();
    for (const [identity, entry] of scheduled.current.entries()) {
      if (!byIdentity.has(identity) || (entry.capabilityText !== undefined && entry.capabilityText !== draft.text)) {
        clearTimeout(entry.prepTimer);
        clearTimeout(entry.revealTimer);
        scheduled.current.delete(identity);
        removedIds.add(entry.id);
      }
    }
    if (removedIds.size > 0 || candidates.length === 0) {
      setPending(previous =>
        previous && previous.owner === draft.id
          ? {
              owner: draft.id,
              controls: previous.controls
                .filter(c => !removedIds.has(c.id) && byIdentity.has(recommendationIdentity(c)))
                .map(c => byIdentity.get(recommendationIdentity(c)) || c),
            }
          : null,
      );
    } else {
      setPending(previous =>
        previous && previous.owner === draft.id && previous.controls.length
          ? {
              owner: draft.id,
              controls: previous.controls.map(
                c => byIdentity.get(recommendationIdentity(c)) || c,
              ),
            }
          : previous,
      );
    }

    if (!candidates.length) return;

    const ownerId = draft.id;
    const version = generation.current;
    let newIndex = 0;
    let capabilityIndex = 0;

    for (const candidate of candidates) {
      const identity = recommendationIdentity(candidate);
      if (scheduled.current.has(identity)) continue;

      const capability = isAgentCapability(candidate.kind);
      const slot = capability ? capabilityIndex++ : newIndex++;
      const isStillValid = () =>
        version === generation.current &&
        (!capability || (!latest.current.recording && latest.current.draft?.text === draft.text)) &&
        !document.hidden &&
        latest.current.draft?.id === ownerId &&
        pendingDemoRecommendations(latest.current.draft).some(
          c => recommendationIdentity(c) === identity,
        );

      const prepTimer = setTimeout(() => {
        if (capability || !isStillValid()) return;
        const fresh =
          pendingDemoRecommendations(latest.current.draft!).find(
            c => recommendationIdentity(c) === identity,
          ) || candidate;
        setPending(previous => ({
          owner: ownerId,
          controls: [
            ...(previous?.owner === ownerId
              ? previous.controls.filter(c => c.id !== fresh.id)
              : []),
            fresh,
          ],
        }));
      }, 1000 + slot * 220);

      const revealTimer = setTimeout(() => {
        scheduled.current.delete(identity);
        if (!isStillValid()) return;
        latest.current.update(ownerId, current =>
          pendingDemoRecommendations(current).some(
            c => recommendationIdentity(c) === identity,
          )
            ? revealDemoRecommendations(current, [candidate.id])
            : current,
        );
        setPending(previous =>
          previous?.owner === ownerId
            ? {
                owner: ownerId,
                controls: previous.controls.filter(c => c.id !== candidate.id),
              }
            : null,
        );
      }, (capability ? 1000 : 1400) + slot * 220);

      scheduled.current.set(identity, {
        id: candidate.id,
        capabilityText: capability ? draft.text : undefined,
        prepTimer,
        revealTimer,
      });
    }
  }, [key, signature, visibility, recording, unsettled]);

  useEffect(() => {
    const hide = () => {
      if (document.hidden) {
        clearAll();
        setPending(null);
      } else {
        setVisibility(n => n + 1);
      }
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      clearAll();
      document.removeEventListener('visibilitychange', hide);
    };
  }, []);

  return {
    inlineVisible: ({start, end}: {start: number; end: number}) =>
      !unsettled || end <= unsettled.start || start > unsettled.end ||
      (start === unsettled.end && end > start),
    loading:
      !unsettled && draft && pending?.owner === draft.id ? pending.controls : [],
    cancel,
    pause,
    resume,
  };
}
