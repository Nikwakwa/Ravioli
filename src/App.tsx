import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { RefreshCw } from 'lucide-react';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActionDock } from './components/ActionDock';
import { ClosetDrawer, HangerIcon, useCloset } from './components/ClosetDrawer';
import { DailyQuestsModal } from './components/DailyQuestsModal';
import { DreamBubble } from './components/DreamBubble';
import { EmergencyRevivalModal } from './components/EmergencyRevivalModal';
import { FloatingEffects } from './components/FloatingEffects';
import { FortuneModal, useFortune } from './components/FortuneModal';
import { MenuPage, type MenuTab } from './components/MenuPage';
import { PlayMinigameModal } from './components/PlayMinigameModal';
import { RoomDecorDrawer, useRoomDecor } from './components/RoomDecorDrawer';
import { RoomMesses } from './components/RoomMesses';
import { Balcony } from './components/scenes/Balcony';
import { LivingRoom } from './components/scenes/LivingRoom';
import { StatusHUD } from './components/StatusHUD';
import { WhimBubble } from './components/WhimBubble';
import { actionById } from './data/actions';
import { useCatGame, type Notice } from './hooks/useCatGame';
import { useVersionCheck } from './hooks/useVersionCheck';
import {
  nextVisitorDelayMs,
  pickBalconyVisitor,
  VISITOR_STAY_MAX_MS,
  VISITOR_STAY_MIN_MS,
  type BalconyVisitor,
} from './utils/balconyVisitors';
import { hasAffordableItem, setClosetPreview } from './utils/closet';
import { doesDreamMatchMood } from './utils/dailyMood';
import {
  canPreviewDecor,
  decorById,
  getRoomDecorWithPreview,
  hasAffordableDecor,
  resolveDecorPreviewScene,
  type DecorId,
} from './utils/roomDecor';
import {
  countCompletedQuests,
  getVisibleStreak,
  isDailyRewardReady,
  useDailyQuests,
} from './utils/dailyQuests';
import { canAffordFortune, getTodayDateString, isFortuneReady, isFortuneUnlocked } from './utils/fortune';
import {
  BADGE_VISIT_MIN_GAP_MS,
  markBadgeSeen,
  trackBalconyVisit,
  trackBoxNap,
  trackDayVisit,
  trackRainWatch,
  useBadges,
} from './utils/badges';
import { OnboardingModal } from './components/OnboardingModal';
import { BadgeCelebrationModal } from './components/BadgeCelebrationModal';
import { GrowthCelebrationModal } from './components/GrowthCelebrationModal';
import { createNapDream, nextDreamDelayMs, type ActiveNapDream } from './utils/napDreams';
import { hasSeenOnboarding, loadPlayer, markOnboardingSeen, savePlayer } from './utils/player';
import type { CatSpot, LifeStage, PetZone } from './types';
import { defaultPetZoneForSpot } from './utils/petZones';
import { playSound } from './utils/sound';
import {
  createSurpriseMoment,
  loadLastSurpriseAt,
  nextIdleSurpriseDelayMs,
  saveLastSurpriseAt,
  shouldTriggerOnCheckIn,
  type SurpriseMoment,
  type SurpriseMomentKind,
} from './utils/surpriseMoments';
import {
  loadAlertedMap,
  loadNotificationPrefs,
  requestNotificationAccess,
  saveNotificationPrefs,
  sendSystemNotification,
  type NotificationPrefs,
} from './utils/notifications';
import {
  isPushConfigured,
  scheduleDelayedSwTest,
  schedulePushSync,
  subscribeAndSyncPush,
  unsubscribePush,
} from './utils/pushSync';
import {
  fetchLuxembourgAtmosphere,
  isRainingNow,
  loadCachedLuxembourgData,
  resolveSeason,
  resolveSeasonalWeather,
  resolveTimeOfDay,
  type LiveLuxembourgData,
} from './utils/atmosphere';

/** Re-check the Luxembourg weather at most this often (on resume), and on this interval while open. */
const WEATHER_MIN_GAP_MS = 10 * 60_000;
const WEATHER_REFRESH_MS = 15 * 60_000;
/** One tap on Oli reaches both Oli and the spot he sits on; count it once. */
const PET_TAP_DEDUPE_MS = 400;

export const SPOT_HEAD_SVG: Record<CatSpot, { x: number; y: number }> = {
  rug: { x: 200, y: 261 },
  sofa_bed: { x: 294, y: 244 },
  box: { x: 166, y: 306 },
  window: { x: 196, y: 160 },
  planter: { x: 98, y: 258 },
  bistro_chair: { x: 259, y: 218 },
  balcony_floor: { x: 136, y: 380 },
};

/** Ground anchor Y (in scene SVG units) where Oli's paws plant on each spot. */
const SPOT_PAWS_SVG_Y: Record<CatSpot, number> = {
  rug: 408,
  sofa_bed: 297,
  box: 372,
  window: 218,
  planter: 320,
  bistro_chair: 287,
  balcony_floor: 436,
};

/** Matches CatAvatar STAGE_VISUALS.scale so bubbles sit right above baby Oli's head too. */
const STAGE_HEAD_SCALE: Record<LifeStage, number> = {
  newborn: 0.66,
  kitten: 0.78,
  teen: 0.9,
  adult: 1,
};

export function getSpotHeadSvg(spot: CatSpot, lifeStage: LifeStage = 'adult'): { x: number; y: number } {
  const adult = SPOT_HEAD_SVG[spot] ?? SPOT_HEAD_SVG.rug;
  const s = STAGE_HEAD_SCALE[lifeStage] ?? 1;
  if (s === 1) return adult;
  const pawsY = SPOT_PAWS_SVG_Y[spot] ?? SPOT_PAWS_SVG_Y.rug;
  return {
    x: adult.x,
    y: Math.round(pawsY - (pawsY - adult.y) * s),
  };
}

/** Lowest point (in scene units) of the foreground rug/fountain or Oli's balcony belly-up roll. */
const SCENE_FLOOR_FOCUS_Y = { living_room: 444, balcony: 458 } as const;

export function App() {
  const [playerName, setPlayerName] = useState<string>(() => loadPlayer());
  const [showOnboarding, setShowOnboarding] = useState<boolean>(() => !hasSeenOnboarding());
  const [menuOpen, setMenuOpen] = useState(false);
  const [closetOpen, setClosetOpen] = useState(false);
  const closeCloset = useCallback(() => {
    setClosetPreview(null);
    setClosetOpen(false);
  }, []);
  const closet = useCloset();
  const [decorOpen, setDecorOpen] = useState(false);
  const [decorPreviewId, setDecorPreviewId] = useState<DecorId | null>(null);
  const [decorPreviewScene, setDecorPreviewScene] = useState<'living_room' | 'balcony' | null>(null);
  const closeDecor = useCallback(() => {
    setDecorPreviewId(null);
    setDecorPreviewScene(null);
    setDecorOpen(false);
  }, []);
  const handleDecorPreviewChange = useCallback(
    (id: DecorId | null, targetScene?: 'living_room' | 'balcony') => {
      setDecorPreviewId(id);
      if (!id) {
        setDecorPreviewScene(null);
        return;
      }
      const item = decorById(id);
      setDecorPreviewScene(targetScene ?? (item ? resolveDecorPreviewScene(item) : null));
    },
    [],
  );
  const roomDecor = useRoomDecor();
  const [fortuneOpen, setFortuneOpen] = useState(false);
  const fortune = useFortune();
  const [questsOpen, setQuestsOpen] = useState(false);
  const dailyQuests = useDailyQuests();
  const [balconyVisitor, setBalconyVisitor] = useState<BalconyVisitor | null>(null);
  const [visitorStartled, setVisitorStartled] = useState(false);
  const [surpriseMoment, setSurpriseMoment] = useState<SurpriseMoment | null>(null);
  const [surpriseResolved, setSurpriseResolved] = useState(false);
  const [activeDream, setActiveDream] = useState<ActiveNapDream | null>(null);
  const [dreamThought, setDreamThought] = useState<{ key: number; text: string } | null>(null);
  const [menuTab, setMenuTab] = useState<MenuTab>('rules');
  const [menuHighlightBadges, setMenuHighlightBadges] = useState<string[]>([]);
  const [notifPrefs, setNotifPrefs] = useState<NotificationPrefs>(() => loadNotificationPrefs());
  const [notice, setNotice] = useState<Notice | null>(null);
  const [tapHeartKey, setTapHeartKey] = useState(0);
  const [lastPetZone, setLastPetZone] = useState<PetZone>('chin');
  const noticeTimer = useRef<number | undefined>(undefined);
  const noticeSeqRef = useRef(0);
  const visitorTimersRef = useRef<{ spawn?: number; leave?: number; clear?: number }>({});
  const lastVisitorEndedAtRef = useRef(0);
  const surpriseTimersRef = useRef<{ checkIn?: number; idle?: number; expire?: number }>({});
  const lastSurpriseKindRef = useRef<SurpriseMomentKind | null>(null);
  const checkInRolledRef = useRef(false);
  const dreamTimersRef = useRef<{ spawn?: number; expire?: number }>({});
  const dreamThoughtTimerRef = useRef<number | undefined>(undefined);
  const dreamThoughtSeqRef = useRef(0);
  const lastDreamIdRef = useRef<string | null>(null);
  const dreamFirstInSessionRef = useRef(true);

  useEffect(() => {
    return () => {
      window.clearTimeout(noticeTimer.current);
      window.clearTimeout(visitorTimersRef.current.spawn);
      window.clearTimeout(visitorTimersRef.current.leave);
      window.clearTimeout(visitorTimersRef.current.clear);
      window.clearTimeout(surpriseTimersRef.current.checkIn);
      window.clearTimeout(surpriseTimersRef.current.idle);
      window.clearTimeout(surpriseTimersRef.current.expire);
      window.clearTimeout(dreamTimersRef.current.spawn);
      window.clearTimeout(dreamTimersRef.current.expire);
      window.clearTimeout(dreamThoughtTimerRef.current);
    };
  }, []);

  const mainRef = useRef<HTMLElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const dockRef = useRef<HTMLDivElement>(null);
  const switcherRef = useRef<HTMLDivElement>(null);
  // The room fills the whole screen at full size (close-up). Only on short screens, where Oli's
  // paws would end up behind the room switcher / care dock, the room slides up just enough.
  const [containerSize, setContainerSize] = useState<{ width: number; height: number }>({
    width: 400,
    height: 600,
  });
  // Top of the room switcher, measured from the top of the screen frame.
  const [switcherTop, setSwitcherTop] = useState<number | null>(null);
  // Distance from the top of the screen frame to the center stage (below the HUD).
  // Bubbles live inside the stage, so Oli's head position must be shifted by this amount.
  const [stageTop, setStageTop] = useState(0);

  const pushNotice = useCallback((n: Omit<Notice, 'id'>) => {
    setNotice({ ...n, id: ++noticeSeqRef.current });
    window.clearTimeout(noticeTimer.current);
    noticeTimer.current = window.setTimeout(() => setNotice(null), n.kind === 'spot' ? 2000 : 3200);
  }, []);

  const {
    ready,
    bootError,
    base,
    live,
    mood,
    dailyMood,
    tummyAche,
    messes,
    litterBoxDirty,
    churuStash,
    churuProgress,
    buyAccessory,
    buyRoomDecor,
    buyFortuneCookie,
    claimDailyQuests,
    handleBadgeUnlocks,
    badgeCelebration,
    dismissBadgeCelebration,
    growthCelebration,
    dismissGrowthCelebration,
    whim,
    activeMinigame,
    event,
    catAnimation,
    eventPlaying,
    busy,
    perform,
    completeMinigame,
    cancelMinigame,
    petOli,
    interactBalconyVisitor,
    interactSurpriseMoment,
    interactDreamBubble,
    cleanMess,
    scoopLitterBox,
    fulfillWhim,
    toggleSleep,
    togglePause,
    reviveOli,
    spot,
    setSpot,
    scene,
    setScene,
    now,
  } = useCatGame(playerName, pushNotice, showOnboarding);
  const badgeState = useBadges();
  const { availableVersion, reloading, applyUpdate } = useVersionCheck();

  const handleAcknowledgeBadge = useCallback(() => {
    if (badgeCelebration) {
      markBadgeSeen(badgeCelebration.badge.id);
    }
    dismissBadgeCelebration();
  }, [badgeCelebration, dismissBadgeCelebration]);

  // Single top-down Escape handler so pressing Escape closes only the top-most modal/drawer.
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || activeMinigame) return;
      if (growthCelebration) {
        dismissGrowthCelebration();
      } else if (badgeCelebration) {
        handleAcknowledgeBadge();
      } else if (questsOpen) {
        setQuestsOpen(false);
      } else if (fortuneOpen) {
        setFortuneOpen(false);
      } else if (decorOpen) {
        closeDecor();
      } else if (closetOpen) {
        closeCloset();
      } else if (menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeMinigame,
    growthCelebration,
    dismissGrowthCelebration,
    badgeCelebration,
    handleAcknowledgeBadge,
    questsOpen,
    fortuneOpen,
    decorOpen,
    closeDecor,
    closetOpen,
    closeCloset,
    menuOpen,
  ]);

  const [luxData, setLuxData] = useState<LiveLuxembourgData | null>(() => loadCachedLuxembourgData());

  const nowDate = new Date(now);
  const effectiveTime = resolveTimeOfDay(nowDate, luxData);
  const isRaining = isRainingNow(luxData, now);
  const currentSeason = resolveSeason(nowDate);
  const seasonalWeather = resolveSeasonalWeather(luxData, nowDate);
  const activeRoomDecor = getRoomDecorWithPreview(
    roomDecor,
    decorOpen ? decorPreviewId : null,
    churuStash,
    nowDate,
  );
  const previewDecorItem =
    decorOpen && decorPreviewId ? decorById(decorPreviewId) ?? null : null;
  const isPreviewingDecor = Boolean(
    previewDecorItem && canPreviewDecor(roomDecor, previewDecorItem, churuStash, nowDate),
  );
  const visibleScene = isPreviewingDecor && decorPreviewScene ? decorPreviewScene : scene;
  // Light follows the real clock in Luxembourg only. A daytime nap stays in daylight.
  const isNight = effectiveTime === 'night';
  const isSunset = effectiveTime === 'sunset';

  // Balcony Bird Watching: spawn time-of-day pigeons, robins, doves, butterflies & evening moths
  const canSpawnVisitor =
    ready &&
    Boolean(live) &&
    scene === 'balcony' &&
    !live?.isSleeping &&
    !live?.isPaused &&
    !live?.isDeceased;

  useEffect(() => {
    window.clearTimeout(visitorTimersRef.current.spawn);
    window.clearTimeout(visitorTimersRef.current.leave);

    if (!canSpawnVisitor) {
      window.clearTimeout(visitorTimersRef.current.clear);
      setBalconyVisitor(null);
      setVisitorStartled(false);
      return;
    }

    if (balconyVisitor) {
      if (visitorStartled) return;
      const stayMs =
        VISITOR_STAY_MIN_MS + Math.floor(Math.random() * (VISITOR_STAY_MAX_MS - VISITOR_STAY_MIN_MS));
      visitorTimersRef.current.leave = window.setTimeout(() => {
        lastVisitorEndedAtRef.current = Date.now();
        setBalconyVisitor(null);
      }, stayMs);
      return () => window.clearTimeout(visitorTimersRef.current.leave);
    }

    let pendingAfterHidden = false;
    const scheduleSpawn = () => {
      window.clearTimeout(visitorTimersRef.current.spawn);
      const waitMs = nextVisitorDelayMs(lastVisitorEndedAtRef.current);
      visitorTimersRef.current.spawn = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') {
          pendingAfterHidden = true;
          return;
        }
        setVisitorStartled(false);
        setBalconyVisitor(pickBalconyVisitor(effectiveTime, isRaining));
      }, waitMs);
    };

    scheduleSpawn();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingAfterHidden) {
        pendingAfterHidden = false;
        scheduleSpawn();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(visitorTimersRef.current.spawn);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [canSpawnVisitor, balconyVisitor, visitorStartled, effectiveTime, isRaining]);

  const handleTapBalconyVisitor = useCallback(
    (visitor: BalconyVisitor) => {
      if (visitorStartled) return;
      if (!interactBalconyVisitor(visitor)) return;
      lastVisitorEndedAtRef.current = Date.now();
      setVisitorStartled(true);
      window.clearTimeout(visitorTimersRef.current.leave);
      window.clearTimeout(visitorTimersRef.current.clear);
      visitorTimersRef.current.clear = window.setTimeout(() => {
        setBalconyVisitor(null);
        setVisitorStartled(false);
      }, 700);
    },
    [visitorStartled, interactBalconyVisitor],
  );

  // Surprise Cat Moments: playful box peeks & spontaneous zoomies in the Living Room
  const canTriggerSurprise =
    ready &&
    Boolean(live) &&
    scene === 'living_room' &&
    !live?.isSleeping &&
    !live?.isPaused &&
    !live?.isDeceased &&
    !showOnboarding &&
    !activeMinigame;

  // `setSpot` changes whenever Oli's stats tick; read it through a ref so the surprise timers stay put.
  const setSpotRef = useRef(setSpot);
  setSpotRef.current = setSpot;
  const activateSurprise = useCallback((moment: SurpriseMoment) => {
    lastSurpriseKindRef.current = moment.kind;
    saveLastSurpriseAt(moment.startedAt);
    if (moment.kind === 'box_peek') {
      setSpotRef.current('box', true);
    } else if (moment.kind === 'zoomies') {
      setSpotRef.current('rug', true);
      playSound('chirp');
    }
    setSurpriseResolved(false);
    setSurpriseMoment(moment);
  }, []);

  // Read Oli's stage & energy when a surprise actually fires. (Keeping them out of the timer effect's
  // dependencies matters: energy drifts on every 30 s tick, which used to restart the 80–140 s idle
  // timer before it could ever finish.)
  const surpriseInputsRef = useRef({ stage: live?.lifeStage ?? 'adult', energy: live?.energy ?? 50 });
  surpriseInputsRef.current = { stage: live?.lifeStage ?? 'adult', energy: live?.energy ?? 50 };

  useEffect(() => {
    window.clearTimeout(surpriseTimersRef.current.checkIn);
    window.clearTimeout(surpriseTimersRef.current.idle);
    window.clearTimeout(surpriseTimersRef.current.expire);

    if (!canTriggerSurprise) {
      setSurpriseMoment(null);
      setSurpriseResolved(false);
      return;
    }

    // If a surprise is currently on screen, auto-expire it gently after its window.
    if (surpriseMoment) {
      if (surpriseResolved) return;
      const remainMs = Math.max(1000, surpriseMoment.expiresAt - Date.now());
      surpriseTimersRef.current.expire = window.setTimeout(() => {
        setSurpriseMoment(null);
      }, remainMs);
      return () => window.clearTimeout(surpriseTimersRef.current.expire);
    }

    const triggerCheckInRoll = () => {
      window.clearTimeout(surpriseTimersRef.current.checkIn);
      surpriseTimersRef.current.checkIn = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') return;
        const t = Date.now();
        if (shouldTriggerOnCheckIn(loadLastSurpriseAt(), t)) {
          const { stage, energy } = surpriseInputsRef.current;
          activateSurprise(createSurpriseMoment(stage, energy, t, Math.random(), lastSurpriseKindRef.current));
        }
      }, 1200);
    };

    // Roll once on initial check-in when entering the living room.
    if (!checkInRolledRef.current) {
      checkInRolledRef.current = true;
      triggerCheckInRoll();
    }

    // Also schedule a gentle idle surprise while hanging out in the living room.
    const scheduleIdle = () => {
      window.clearTimeout(surpriseTimersRef.current.idle);
      const waitMs = nextIdleSurpriseDelayMs(loadLastSurpriseAt(), Date.now());
      surpriseTimersRef.current.idle = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') return;
        const t = Date.now();
        const { stage, energy } = surpriseInputsRef.current;
        activateSurprise(createSurpriseMoment(stage, energy, t, Math.random(), lastSurpriseKindRef.current));
      }, waitMs);
    };
    scheduleIdle();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        triggerCheckInRoll();
        scheduleIdle();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(surpriseTimersRef.current.checkIn);
      window.clearTimeout(surpriseTimersRef.current.idle);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [canTriggerSurprise, surpriseMoment, surpriseResolved, activateSurprise]);

  const handleTapSurprise = useCallback(
    (moment: SurpriseMoment) => {
      if (surpriseResolved) return;
      if (!interactSurpriseMoment(moment)) return;
      window.clearTimeout(surpriseTimersRef.current.expire);
      setSurpriseMoment(null);
      setSurpriseResolved(false);
    },
    [surpriseResolved, interactSurpriseMoment],
  );

  const handleSelectSpot = useCallback(
    (next: CatSpot) => {
      if (
        surpriseMoment &&
        ((surpriseMoment.kind === 'box_peek' && next !== 'box') ||
          (surpriseMoment.kind === 'zoomies' && next !== 'rug'))
      ) {
        setSurpriseMoment(null);
        setSurpriseResolved(false);
      }
      setSpot(next);
    },
    [surpriseMoment, setSpot],
  );

  // Nap Dream Bubbles: gentle dream clouds floating above sleeping Oli
  const overlayCoveringScene =
    showOnboarding ||
    menuOpen ||
    closetOpen ||
    decorOpen ||
    fortuneOpen ||
    questsOpen ||
    Boolean(badgeCelebration) ||
    Boolean(growthCelebration);

  const canSpawnDream =
    ready &&
    Boolean(live) &&
    Boolean(live?.isSleeping) &&
    scene === 'living_room' &&
    !live?.isPaused &&
    !live?.isDeceased &&
    !overlayCoveringScene;

  const dreamStageRef = useRef(live?.lifeStage ?? 'adult');
  dreamStageRef.current = live?.lifeStage ?? 'adult';

  useEffect(() => {
    window.clearTimeout(dreamTimersRef.current.spawn);
    window.clearTimeout(dreamTimersRef.current.expire);

    if (!canSpawnDream) {
      dreamFirstInSessionRef.current = true;
      setActiveDream(null);
      return;
    }

    if (activeDream) {
      const remainMs = Math.max(1000, activeDream.expiresAt - Date.now());
      dreamTimersRef.current.expire = window.setTimeout(() => {
        setActiveDream(null);
      }, remainMs);
      return () => window.clearTimeout(dreamTimersRef.current.expire);
    }

    let pendingAfterHidden = false;
    const scheduleDream = () => {
      window.clearTimeout(dreamTimersRef.current.spawn);
      const waitMs = nextDreamDelayMs(dreamFirstInSessionRef.current);
      dreamTimersRef.current.spawn = window.setTimeout(() => {
        if (document.visibilityState === 'hidden') {
          pendingAfterHidden = true;
          return;
        }
        dreamFirstInSessionRef.current = false;
        const next = createNapDream(dreamStageRef.current, Date.now(), lastDreamIdRef.current);
        lastDreamIdRef.current = next.dream.id;
        setActiveDream(next);
      }, waitMs);
    };

    scheduleDream();

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible' && pendingAfterHidden) {
        pendingAfterHidden = false;
        scheduleDream();
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);

    return () => {
      window.clearTimeout(dreamTimersRef.current.spawn);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [canSpawnDream, activeDream]);

  const handlePopDream = useCallback(
    (dreamToPop: ActiveNapDream) => {
      if (!interactDreamBubble(dreamToPop)) return;
      window.clearTimeout(dreamTimersRef.current.expire);
      setActiveDream(null);
      setDreamThought({ key: ++dreamThoughtSeqRef.current, text: dreamToPop.dream.reactionLine });
      window.clearTimeout(dreamThoughtTimerRef.current);
      dreamThoughtTimerRef.current = window.setTimeout(() => setDreamThought(null), 2300);
    },
    [interactDreamBubble],
  );

  const handleTapDailyMood = useCallback(() => {
    playSound('pop');
    pushNotice({ text: dailyMood.toastTip, tone: 'info' });
  }, [dailyMood.toastTip, pushNotice]);

  // Automatically refresh Luxembourg atmosphere (weather, real sunrise/sunset) on launch and resume
  useEffect(() => {
    let cancelled = false;
    let lastAttempt = 0;
    const syncAtmosphere = async (force = false) => {
      const t = Date.now();
      if (!force && t - lastAttempt < WEATHER_MIN_GAP_MS) return;
      lastAttempt = t;
      try {
        const info = await fetchLuxembourgAtmosphere();
        if (!cancelled) {
          setLuxData(info);
        }
      } catch {
        /* Keep cached if offline */
      }
    };

    void syncAtmosphere(true);

    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        void syncAtmosphere();
      }
    };
    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') void syncAtmosphere();
    }, WEATHER_REFRESH_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, []);

  // Track badges for Oli's real habits & routines (only on real transitions, never double-counted on reload)
  useEffect(() => {
    if (!ready) return;
    handleBadgeUnlocks(trackDayVisit(getTodayDateString(new Date(now))));
  }, [ready, now, handleBadgeUnlocks]);

  const prevSceneRef = useRef(scene);
  useEffect(() => {
    if (prevSceneRef.current !== scene) {
      prevSceneRef.current = scene;
      if (scene === 'balcony') {
        handleBadgeUnlocks(trackBalconyVisit(Date.now(), BADGE_VISIT_MIN_GAP_MS));
      }
    }
  }, [scene, handleBadgeUnlocks]);

  const watchingRain = isRaining && (spot === 'window' || scene === 'balcony');
  const prevWatchingRainRef = useRef(false);
  useEffect(() => {
    if (watchingRain && !prevWatchingRainRef.current) {
      handleBadgeUnlocks(trackRainWatch());
    }
    prevWatchingRainRef.current = watchingRain;
  }, [watchingRain, handleBadgeUnlocks]);

  const prevSpotRef = useRef(spot);
  useEffect(() => {
    if (prevSpotRef.current !== spot) {
      prevSpotRef.current = spot;
      if (spot === 'box') {
        handleBadgeUnlocks(trackBoxNap(Date.now(), BADGE_VISIT_MIN_GAP_MS));
      }
    }
  }, [spot, handleBadgeUnlocks]);

  // Re-measure once the game screen is mounted (the loading screen has no frame to measure).
  const gameMounted = ready && Boolean(live);
  useEffect(() => {
    const el = mainRef.current;
    if (!el) return;

    const update = () => {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setContainerSize({ width: rect.width, height: rect.height });
      }
      const switcher = switcherRef.current?.getBoundingClientRect();
      if (switcher) setSwitcherTop(switcher.top - rect.top);
      const stage = stageRef.current;
      if (stage) setStageTop(stage.getBoundingClientRect().top - rect.top);
    };

    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    if (stageRef.current) ro.observe(stageRef.current);
    if (dockRef.current) ro.observe(dockRef.current);
    return () => ro.disconnect();
  }, [gameMounted]);

  // How far (px) to slide the room up so the lowest spot where Oli lies (rug / sunny balcony tiles)
  // stays just above the room switcher — or gently down if Oli is on the windowsill under a tall HUD.
  const currentLifeStage = live?.lifeStage ?? 'adult';
  const sceneShift = useMemo(() => {
    if (switcherTop === null) return 0;
    const scale = Math.max(containerSize.width / 400, containerSize.height / 600);
    const offsetY = (containerSize.height - 600 * scale) / 2;
    if (visibleScene === 'living_room' && spot === 'window' && stageTop > 0) {
      const head = getSpotHeadSvg('window', currentLifeStage);
      const earTopY = offsetY + (head.y - 8) * scale;
      return Math.min(0, Math.round(earTopY - (stageTop + 8)));
    }
    const lowestOliY =
      visibleScene === 'balcony' ? SCENE_FLOOR_FOCUS_Y.balcony : SCENE_FLOOR_FOCUS_Y.living_room;
    const paws = offsetY + lowestOliY * scale;
    return Math.max(0, Math.round(paws + 6 - switcherTop));
  }, [visibleScene, spot, currentLifeStage, containerSize, switcherTop, stageTop]);

  const targetHeadPos = useMemo(() => {
    const head = getSpotHeadSvg(spot, currentLifeStage);
    const scale = Math.max(containerSize.width / 400, containerSize.height / 600);
    const offsetX = (containerSize.width - 400 * scale) / 2;
    const offsetY = (containerSize.height - 600 * scale) / 2;
    return {
      x: head.x * scale + offsetX,
      y: head.y * scale + offsetY - sceneShift - stageTop,
    };
  }, [spot, currentLifeStage, containerSize, sceneShift, stageTop]);

  const handleOpenMenu = (tab?: MenuTab, highlightIds?: string[]) => {
    const defaultTab: MenuTab =
      tab ??
      (badgeState.hasUnseen
        ? 'badges'
        : availableVersion
          ? 'version'
          : live?.isPaused
            ? 'pause'
            : 'rules');
    setMenuHighlightBadges(highlightIds ?? (badgeState.unseenIds ?? []));
    setMenuTab(defaultTab);
    setMenuOpen(true);
  };

  const lastPetTapRef = useRef(0);
  const handlePetOli = (zone?: PetZone) => {
    const t = Date.now();
    if (t - lastPetTapRef.current < PET_TAP_DEDUPE_MS) return;
    lastPetTapRef.current = t;
    setNotice((cur) => (cur?.kind === 'spot' ? null : cur));
    const resolvedZone = zone ?? defaultPetZoneForSpot(spot);
    if (petOli(resolvedZone)) {
      if (dreamThought) {
        window.clearTimeout(dreamThoughtTimerRef.current);
        setDreamThought(null);
      }
      setLastPetZone(resolvedZone);
      setTapHeartKey((k) => k + 1);
    }
  };

  const handleTapFountain = () => {
    const fountain = actionById('fountain');
    if (fountain) perform(fountain);
  };

  const handleTapLitterBox = () => {
    scoopLitterBox();
  };

  const alertedSnapshotKey = live
    ? (['hunger', 'hydration', 'happiness', 'energy', 'hygiene'] as const)
        .map((k) => {
          const v = Math.round(live[k]);
          return v < 25 ? (v <= 5 ? 'c' : 'l') : 'n';
        })
        .join('-')
    : '';

  useEffect(() => {
    if (!ready || !base || !notifPrefs.enabled) return;
    schedulePushSync({
      state: base,
      prefs: notifPrefs,
      alerted: loadAlertedMap(),
      wokeUpAlerted: !live?.isSleeping,
    });
  }, [ready, base, live?.isSleeping, notifPrefs, alertedSnapshotKey]);

  // Keep notification permission state and background push snapshot fresh whenever returning to the app.
  useEffect(() => {
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      const latest = loadNotificationPrefs();
      setNotifPrefs((prev) => (prev.enabled === latest.enabled ? prev : latest));
      if (latest.enabled && base) {
        schedulePushSync(
          {
            state: base,
            prefs: latest,
            alerted: loadAlertedMap(),
            wokeUpAlerted: !live?.isSleeping,
          },
          400,
        );
      }
    };
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => document.removeEventListener('visibilitychange', onVisibilityChange);
  }, [base, live?.isSleeping]);

  const handleChangeNotifPrefs = (next: NotificationPrefs) => {
    saveNotificationPrefs(next);
    setNotifPrefs(next);
  };

  const handleCompleteOnboarding = (name: string) => {
    savePlayer(name);
    setPlayerName(name);
    markOnboardingSeen();
    setShowOnboarding(false);
  };

  const handleChangePlayerName = (name: string) => {
    savePlayer(name);
    setPlayerName(name);
  };

  const handleToggleMasterNotifications = async () => {
    if (notifPrefs.enabled) {
      handleChangeNotifPrefs({ ...notifPrefs, enabled: false });
      void unsubscribePush();
      pushNotice({ text: '🔕 Oli notifications muted', tone: 'info' });
      return;
    }
    const res = await requestNotificationAccess();
    if (res === 'granted') {
      const next = { ...notifPrefs, enabled: true };
      saveNotificationPrefs(next);
      setNotifPrefs(next);
      void sendSystemNotification(
        '🔔 Oli notifications enabled!',
        'You can customize which alerts to receive anytime in the Menu.',
        'oli-test',
      );
      if (base && isPushConfigured()) {
        const syncRes = await subscribeAndSyncPush({
          state: base,
          prefs: next,
          alerted: loadAlertedMap(),
          wokeUpAlerted: !live?.isSleeping,
        });
        if (!syncRes.ok) {
          if (syncRes.reason === 'ios_install_required') {
            pushNotice({
              text: '🔔 Alerts on! Add Ravioli to Home Screen for closed-app alerts.',
              tone: 'info',
            });
            return;
          }
          pushNotice({
            text: '🔔 Alerts on while open (background push couldn’t connect).',
            tone: 'warn',
          });
          return;
        }
      }
      pushNotice({ text: '🔔 Oli notifications enabled!', tone: 'info' });
    } else if (res === 'denied') {
      handleChangeNotifPrefs({ ...notifPrefs, enabled: false });
      pushNotice({ text: 'Notifications blocked by browser settings.', tone: 'warn' });
    } else {
      pushNotice({ text: 'Notifications are not supported on this browser.', tone: 'warn' });
    }
  };

  const handleTestNotification = async () => {
    const localDelivered = await sendSystemNotification(
      '🐱 Meow from Oli!',
      'Notifications are working! You’ll be alerted when any need drops below 25.',
      'oli-test',
    );
    if (base && notifPrefs.enabled && isPushConfigured()) {
      const syncRes = await subscribeAndSyncPush(
        {
          state: base,
          prefs: notifPrefs,
          alerted: loadAlertedMap(),
          wokeUpAlerted: !live?.isSleeping,
        },
        { forceResubscribe: true },
      );
      if (!syncRes.ok) {
        pushNotice({
          text:
            syncRes.reason === 'ios_install_required'
              ? '🔔 Add Ravioli to Home Screen for closed-app alerts.'
              : localDelivered
                ? '🔔 Test sent (background push couldn’t connect — check Alerts tab).'
                : '⚠️ Browser blocked the alert — check notification settings.',
          tone: 'warn',
        });
        return;
      }
      pushNotice({
        text: localDelivered
          ? '🔔 Fresh push link saved & test alert sent!'
          : '🔔 Fresh push link saved! Check phone notification settings if hidden.',
        tone: 'info',
      });
      return;
    }
    pushNotice({
      text: localDelivered
        ? '🔔 Sent test notification!'
        : '⚠️ Browser blocked the alert — check notification settings.',
      tone: localDelivered ? 'info' : 'warn',
    });
  };

  const handleTestClosedNotification = async () => {
    if (base && notifPrefs.enabled && isPushConfigured()) {
      await subscribeAndSyncPush(
        {
          state: base,
          prefs: notifPrefs,
          alerted: loadAlertedMap(),
          wokeUpAlerted: !live?.isSleeping,
        },
        { forceResubscribe: true },
      );
    }
    const scheduled = await scheduleDelayedSwTest(5000);
    if (scheduled) {
      pushNotice({
        text: '🔒 Close or lock your phone now — test alert in 5s!',
        tone: 'info',
      });
    } else {
      pushNotice({
        text: '⚠️ Background worker not ready — reload the app once and try again.',
        tone: 'warn',
      });
    }
  };

  if (!ready || !live) {
    return (
      <div className="flex h-dvh w-full items-center justify-center bg-[#fbe3cb] text-amber-950">
        {bootError ? (
          <div role="alert" className="flex flex-col items-center gap-3 px-6 text-center">
            <span className="text-4xl">😿</span>
            <p className="font-display text-sm font-bold">Oli couldn’t load.</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="rounded-full bg-amber-600 px-4 py-2 text-xs font-black text-white shadow-sm active:scale-95"
            >
              Try again
            </button>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <span className="text-4xl animate-bounce">🐱</span>
            <p className="font-display text-sm font-bold">Waking up Oli…</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <MotionConfig reducedMotion="user">
    <div className="flex h-dvh w-full items-center justify-center bg-[#23170f]">
      {/* Mobile portrait frame (full-bleed on phones, phone-sized card on desktop) */}
      <main ref={mainRef} className="safe-shell relative flex h-full w-full max-w-[440px] flex-col justify-between overflow-hidden bg-[#fbe3cb] shadow-2xl">
        {/* Wall colour behind the top bar when the room slides gently down for windowsill Oli */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 transition-colors duration-500"
          style={{
            height: sceneShift < 0 ? -sceneShift + 4 : 0,
            backgroundColor: isNight ? '#232238' : isSunset ? '#faece3' : '#f7f5f0',
          }}
        />

        {/* Floor colour behind the care dock, filling the strip uncovered when the room slides up */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 transition-colors duration-500"
          style={{
            height: sceneShift > 0 ? sceneShift + 4 : 0,
            backgroundColor: isNight
              ? visibleScene === 'balcony'
                ? '#1c1b26'
                : '#272233'
              : isSunset
                ? visibleScene === 'balcony'
                  ? '#9e796e'
                  : '#b88975'
                : visibleScene === 'balcony'
                  ? '#c9b9a2'
                  : '#e4d6c1',
          }}
        />

        {/* Active Scenery (Living Room or Balcony) with Oli physically nestled inside */}
        <div
          className="pointer-events-none absolute inset-x-0 transition-[top] duration-300"
          style={{ top: -sceneShift, height: containerSize.height }}
        >
          <AnimatePresence mode="sync" initial={false}>
            {visibleScene === 'balcony' ? (
              <motion.div
                key="scene-balcony"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="pointer-events-none absolute inset-0"
              >
                <Balcony
                  timeOfDay={effectiveTime}
                  isRaining={isRaining}
                  seasonalWeather={seasonalWeather}
                  roomDecor={activeRoomDecor}
                  activeSpot={spot}
                  onSelectSpot={setSpot}
                  catMood={mood}
                  catAnimation={catAnimation}
                  catAnimationKey={event?.key ?? 0}
                  catLifeStage={live.lifeStage}
                  onPetCat={handlePetOli}
                  visitor={balconyVisitor}
                  visitorStartled={visitorStartled}
                  onTapVisitor={handleTapBalconyVisitor}
                />
              </motion.div>
            ) : (
              <motion.div
                key="scene-living-room"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.35 }}
                className="pointer-events-none absolute inset-0"
              >
                <LivingRoom
                  timeOfDay={effectiveTime}
                  isRaining={isRaining}
                  seasonalWeather={seasonalWeather}
                  roomDecor={activeRoomDecor}
                  fountainBoost={eventPlaying && event?.actionId === 'fountain'}
                  onTapFountain={handleTapFountain}
                  litterBoxDirty={litterBoxDirty}
                  onTapLitterBox={handleTapLitterBox}
                  activeSpot={spot}
                  onSelectSpot={handleSelectSpot}
                  catMood={mood}
                  catAnimation={catAnimation}
                  catAnimationKey={event?.key ?? 0}
                  catLifeStage={live.lifeStage}
                  onPetCat={handlePetOli}
                  surpriseMoment={surpriseMoment}
                  surpriseResolved={surpriseResolved}
                  onTapSurprise={handleTapSurprise}
                />
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle sunset/night ambient vignette */}
          <motion.div
            className="pointer-events-none absolute inset-0 bg-indigo-950"
            initial={false}
            animate={{ opacity: isNight ? 0.22 : isSunset ? 0.08 : 0 }}
            transition={{ duration: 0.7 }}
          />
        </div>

        {/* Top HUD + update banner; toasts drop in just below so they never cover the need meters */}
        <div className="relative z-30">
          {/* Top HUD */}
          <StatusHUD
            live={live}
            mood={mood}
            dailyMood={dailyMood}
            onTapDailyMood={handleTapDailyMood}
            tummyAche={tummyAche}
            messCount={messes.length}
            litterBoxDirty={litterBoxDirty}
            churuStash={churuStash}
            churuPoints={churuProgress.points}
            onBalcony={visibleScene === 'balcony'}
            onOpenMenu={() => handleOpenMenu()}
            onOpenPause={() => handleOpenMenu('pause')}
            hasUpdate={Boolean(availableVersion)}
            hasUnseenBadges={badgeState.hasUnseen}
            isNight={isNight}
          />

          {/* New version available banner on main screen */}
          <AnimatePresence>
            {availableVersion && (
              <motion.div
                key="update-banner"
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="relative z-30 mx-3 mt-1"
              >
                <button
                  type="button"
                  onClick={() => void applyUpdate()}
                  disabled={reloading}
                  className="flex w-full items-center justify-between gap-2 rounded-2xl bg-emerald-600 px-3.5 py-2 text-xs font-extrabold text-white shadow-lg transition-transform active:scale-[0.99] hover:bg-emerald-500"
                >
                  <span>✨ A new update ({availableVersion}) is ready!</span>
                  <span className="flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-[11px]">
                    <RefreshCw className={`h-3 w-3 ${reloading ? 'animate-spin' : ''}`} />
                    {reloading ? 'Reloading…' : 'Reload'}
                  </span>
                </button>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Screen-reader announcement for toasts */}
          <div aria-live="polite" className="sr-only">
            {notice?.text ?? ''}
          </div>
        </div>

        {/* Center stage overlay: floating effects, whims, dream bubbles, messes & quick room switcher */}
        <div ref={stageRef} className="pointer-events-none relative z-10 flex flex-1 items-end justify-center pb-5">
          {/* Info / Refusal toast — sits at bottom of stage when Oli is up on the windowsill */}
          <AnimatePresence>
            {notice && (
              <motion.div
                key={notice.id}
                initial={{ opacity: 0, y: spot === 'window' ? 12 : -12, scale: 0.92 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: spot === 'window' ? 10 : -10, scale: 0.92 }}
                className={`pointer-events-none absolute left-1/2 z-30 w-max max-w-[calc(100%-1.5rem)] -translate-x-1/2 rounded-2xl px-3.5 py-2 text-center text-xs font-bold shadow-lg backdrop-blur-md ${
                  spot === 'window' ? 'bottom-12' : 'top-2'
                } ${
                  notice.tone === 'warn'
                    ? 'bg-rose-950/92 text-rose-50'
                    : 'bg-amber-950/90 text-amber-50'
                }`}
              >
                {notice.text}
              </motion.div>
            )}
          </AnimatePresence>
          {visibleScene === scene && (
            <>
              <FloatingEffects
                event={event}
                tapHeartKey={tapHeartKey}
                mood={mood}
                dailyMoodId={dailyMood.id}
                dreamThought={dreamThought}
                spot={spot}
                lifeStage={live.lifeStage}
                petZone={lastPetZone}
                targetPos={targetHeadPos}
                containerWidth={containerSize.width}
              />
              <WhimBubble
                whim={whim}
                now={now}
                onFulfill={fulfillWhim}
                spot={spot}
                targetPos={targetHeadPos}
                containerWidth={containerSize.width}
              />
              <DreamBubble
                dream={activeDream}
                onPop={handlePopDream}
                targetPos={targetHeadPos}
                containerWidth={containerSize.width}
                bonusMoodActive={doesDreamMatchMood(dailyMood.id)}
                isNight={isNight}
              />
            </>
          )}
          {visibleScene === 'living_room' && (
            <RoomMesses
              messes={messes}
              onClean={cleanMess}
              containerSize={containerSize}
              sceneShift={sceneShift}
              stageTop={stageTop}
            />
          )}

          {/* Daily Quests & Care Streak button */}
          {(() => {
            const doneCount = countCompletedQuests(dailyQuests);
            const totalCount = dailyQuests.quests.length;
            const rewardReady = isDailyRewardReady(dailyQuests, now);
            const streak = getVisibleStreak(dailyQuests, now, live.isPaused);
            return (
              <button
                type="button"
                onClick={() => setQuestsOpen(true)}
                title={
                  streak > 0
                    ? `Daily Quests (${doneCount}/${totalCount}) · ${streak}-day streak`
                    : `Daily Quests (${doneCount}/${totalCount})`
                }
                aria-label={
                  rewardReady
                    ? 'Open Daily Quests (bonus ready to claim)'
                    : `Open Daily Quests (${doneCount} of ${totalCount} done)`
                }
                className={`pointer-events-auto absolute left-3 bottom-12 z-20 flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all active:scale-95 ${
                  isNight
                    ? 'border-white/10 bg-slate-900/80 text-amber-300'
                    : 'border-amber-900/12 bg-white/90 text-amber-700'
                }`}
              >
                <span className="text-base leading-none select-none">📋</span>
                {rewardReady ? (
                  <span className="absolute -top-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950 ring-2 ring-white animate-pulse">
                    🎁
                  </span>
                ) : dailyQuests.rewardClaimed ? (
                  <span className="absolute -top-0.5 -right-0.5 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-emerald-500 text-[8px] font-black text-white ring-2 ring-white">
                    ✓
                  </span>
                ) : doneCount > 0 ? (
                  <span className="absolute -top-1 -right-1.5 rounded-full bg-amber-500 px-1 text-[8px] font-black text-white ring-2 ring-white tabular-nums">
                    {doneCount}/{totalCount}
                  </span>
                ) : null}
              </button>
            );
          })()}

          {/* Oli's Daily Fortune Cookie button */}
          <button
            type="button"
            onClick={() => setFortuneOpen(true)}
            title="Oli's Fortune Cookie"
            aria-label="Open Oli's Fortune Cookie"
            className={`pointer-events-auto absolute left-3 bottom-1.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all active:scale-95 ${
              isNight
                ? 'border-white/10 bg-slate-900/80 text-amber-300'
                : 'border-amber-900/12 bg-white/90 text-amber-700'
            }`}
          >
            <span className="text-base leading-none select-none">🥠</span>
            {isFortuneReady(fortune, new Date(now)) ? (
              <span className="absolute -top-1 -right-1 flex h-3.5 w-3.5 items-center justify-center rounded-full bg-amber-400 text-[9px] font-black text-amber-950 ring-2 ring-white animate-pulse">
                ✨
              </span>
            ) : !isFortuneUnlocked(fortune) && canAffordFortune(churuStash) ? (
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-pink-500 ring-2 ring-white" />
            ) : null}
          </button>

          {/* Room Decor button (symmetrical with Daily Quests on the left) */}
          <button
            type="button"
            onClick={() => setDecorOpen(true)}
            title="Room Decor"
            aria-label="Open Room Decor"
            className={`pointer-events-auto absolute right-3 bottom-12 z-20 flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all active:scale-95 ${
              isNight
                ? 'border-white/10 bg-slate-900/80 text-amber-300'
                : 'border-amber-900/12 bg-white/90 text-amber-700'
            }`}
          >
            <span className="text-base leading-none select-none">🪴</span>
            {hasAffordableDecor(roomDecor, churuStash, nowDate) && (
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-pink-500 ring-2 ring-white" />
            )}
          </button>

          {/* Oli's Closet button */}
          <button
            type="button"
            onClick={() => setClosetOpen(true)}
            title="Oli's Closet"
            aria-label="Open Oli's Closet"
            className={`pointer-events-auto absolute right-3 bottom-1.5 z-20 flex h-9 w-9 items-center justify-center rounded-full border shadow-md backdrop-blur-md transition-all active:scale-95 ${
              isNight
                ? 'border-white/10 bg-slate-900/80 text-amber-300'
                : 'border-amber-900/12 bg-white/90 text-amber-700'
            }`}
          >
            <HangerIcon className="h-4.5 w-4.5" />
            {hasAffordableItem(closet, churuStash) && (
              <span className="absolute -top-0.5 -right-0.5 h-2.5 w-2.5 rounded-full bg-pink-500 ring-2 ring-white" />
            )}
          </button>

          {/* Quick Room Switcher Pill (Living Room / Balcony) */}
          <div
            ref={switcherRef}
            role="group"
            aria-label="Switch scenery"
            className={`pointer-events-auto absolute bottom-1.5 left-1/2 z-20 flex -translate-x-1/2 items-center gap-1 rounded-full border p-1 shadow-md backdrop-blur-md transition-colors ${
              isNight
                ? 'border-white/10 bg-slate-900/80 text-amber-50'
                : 'border-amber-900/12 bg-white/90 text-amber-950'
            }`}
          >
            <button
              type="button"
              onClick={() => setScene('living_room')}
              aria-pressed={scene === 'living_room'}
              className={`relative flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-extrabold transition-colors active:scale-95 ${
                scene === 'living_room'
                  ? 'text-amber-950'
                  : isNight
                    ? 'text-indigo-200/75 hover:text-white'
                    : 'text-amber-900/65 hover:text-amber-950'
              }`}
            >
              {scene === 'living_room' && (
                <motion.span
                  layoutId="scene-pill"
                  className={`absolute inset-0 rounded-full shadow-2xs ${
                    isNight ? 'bg-amber-300' : 'bg-amber-400/30 ring-1 ring-amber-500/40'
                  }`}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10 text-xs leading-none">🛋️</span>
              <span className="relative z-10">Living Room</span>
            </button>

            <button
              type="button"
              onClick={() => setScene('balcony')}
              aria-pressed={scene === 'balcony'}
              className={`relative flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 sm:px-3 py-1 text-[11px] font-extrabold transition-colors active:scale-95 ${
                scene === 'balcony'
                  ? 'text-amber-950'
                  : isNight
                    ? 'text-indigo-200/75 hover:text-white'
                    : 'text-amber-900/65 hover:text-amber-950'
              }`}
            >
              {scene === 'balcony' && (
                <motion.span
                  layoutId="scene-pill"
                  className={`absolute inset-0 rounded-full shadow-2xs ${
                    isNight ? 'bg-amber-300' : 'bg-emerald-400/35 ring-1 ring-emerald-600/40'
                  }`}
                  transition={{ type: 'spring', stiffness: 380, damping: 30 }}
                />
              )}
              <span className="relative z-10 text-xs leading-none">🌿</span>
              <span className="relative z-10">Balcony</span>
            </button>
          </div>
        </div>

        {/* Bottom tactile care dock */}
        <div ref={dockRef}>
          <ActionDock
            live={live}
            tummyAche={tummyAche}
            messCount={messes.length}
            litterBoxDirty={litterBoxDirty}
            churuStash={churuStash}
            whimActionId={whim?.actionId ?? null}
            busy={busy}
            onAction={perform}
            onToggleSleep={toggleSleep}
            night={isNight}
          />
        </div>

        {/* Modals & Separate Menu Page */}
        <PlayMinigameModal
          action={activeMinigame}
          catName={live.name}
          whimActive={Boolean(whim && activeMinigame && whim.actionId === activeMinigame.id)}
          onComplete={completeMinigame}
          onCancel={cancelMinigame}
        />

        <EmergencyRevivalModal live={live} onRevive={reviveOli} />

        {/* Cozy Room Customization drawer */}
        <AnimatePresence>
          {decorOpen && (
            <RoomDecorDrawer
              churuStash={churuStash}
              now={nowDate}
              previewId={decorPreviewId}
              previewScene={decorPreviewScene ?? undefined}
              onPreviewChange={handleDecorPreviewChange}
              onBuy={buyRoomDecor}
              onClose={closeDecor}
            />
          )}
        </AnimatePresence>

        {/* Oli's Closet (dress-up drawer) */}
        <AnimatePresence>
          {closetOpen && (
            <ClosetDrawer
              churuStash={churuStash}
              lifeStage={live.lifeStage}
              season={currentSeason}
              isRaining={isRaining}
              onBuy={buyAccessory}
              onClose={closeCloset}
            />
          )}
        </AnimatePresence>

        {/* Oli's Daily Fortune Cookie Modal */}
        <AnimatePresence>
          {fortuneOpen && (
            <FortuneModal
              key="fortune-modal"
              churuStash={churuStash}
              onUnlock={buyFortuneCookie}
              onUnlockBadges={handleBadgeUnlocks}
              onClose={() => setFortuneOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Daily Quests & Care Streak Modal */}
        <AnimatePresence>
          {questsOpen && (
            <DailyQuestsModal
              key="daily-quests-modal"
              questState={dailyQuests}
              nowMs={now}
              isPaused={live.isPaused}
              onClaimReward={claimDailyQuests}
              onClose={() => setQuestsOpen(false)}
            />
          )}
        </AnimatePresence>

        {/* Separate Menu Page (Rules, Vacation Pause, Version/Updates, Notifications) */}
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              key="menu-page"
              initial={{ x: '100%', opacity: 0.9 }}
              animate={{ x: 0, opacity: 1 }}
              exit={{ x: '100%', opacity: 0.9 }}
              transition={{ type: 'spring', stiffness: 320, damping: 32 }}
              className="absolute inset-0 z-50 flex flex-col bg-[#fff7ee] text-amber-950 overflow-hidden shadow-2xl"
            >
              <MenuPage
                onClose={() => setMenuOpen(false)}
                initialTab={menuTab}
                highlightBadgeIds={menuHighlightBadges}
                live={live}
                playerName={playerName}
                onChangePlayerName={handleChangePlayerName}
                onTogglePause={togglePause}
                onUnlockBadges={handleBadgeUnlocks}
                availableVersion={availableVersion}
                reloading={reloading}
                onApplyUpdate={() => void applyUpdate()}
                notifPrefs={notifPrefs}
                onToggleMasterNotifications={() => void handleToggleMasterNotifications()}
                onChangeNotifPrefs={handleChangeNotifPrefs}
                onTestNotification={handleTestNotification}
                onTestClosedNotification={handleTestClosedNotification}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* First-time player onboarding */}
        <AnimatePresence>
          {showOnboarding && ready && Boolean(live) && (
            <OnboardingModal
              key="onboarding-modal"
              initialName={playerName}
              lifeStage={live.lifeStage}
              onComplete={handleCompleteOnboarding}
            />
          )}
        </AnimatePresence>

        {/* Growing-Up Stage Celebration Pop-up */}
        <AnimatePresence>
          {growthCelebration && (
            <GrowthCelebrationModal
              key={`growth-${growthCelebration}`}
              stage={growthCelebration}
              onClose={dismissGrowthCelebration}
            />
          )}
        </AnimatePresence>

        {/* Animated Badge Celebration Pop-up */}
        <AnimatePresence>
          {badgeCelebration && !growthCelebration && !menuOpen && (
            <BadgeCelebrationModal
              key={`${badgeCelebration.badge.id}-${badgeCelebration.tier}`}
              unlock={badgeCelebration}
              onClose={handleAcknowledgeBadge}
              onAutoDismiss={dismissBadgeCelebration}
              onViewBadges={() => {
                const badgeId = badgeCelebration.badge.id;
                dismissBadgeCelebration();
                handleOpenMenu('badges', [badgeId]);
              }}
            />
          )}
        </AnimatePresence>
      </main>
    </div>
    </MotionConfig>
  );
}

export default App;
