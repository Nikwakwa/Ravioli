import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Eye, X } from 'lucide-react';
import {
  canPreviewDecor,
  DECOR_ITEMS,
  decorById,
  getRoomDecor,
  isDecorInSeason,
  isDecorOwned,
  resolveDecorPreviewScene,
  subscribeRoomDecor,
  toggleRoomDecor,
  type DecorId,
  type DecorRoomGroup,
  type RoomDecorState,
} from '../utils/roomDecor';
import { vibrate } from '../utils/feedback';
import { playSound } from '../utils/sound';

export function useRoomDecor(): RoomDecorState {
  return useSyncExternalStore(subscribeRoomDecor, getRoomDecor, getRoomDecor);
}

const GROUPS: ReadonlyArray<{ id: DecorRoomGroup; title: string; emoji: string }> = [
  { id: 'living_room', title: 'Living Room', emoji: '🛋️' },
  { id: 'seasonal', title: 'Seasonal', emoji: '✨' },
  { id: 'balcony', title: 'Balcony Plants', emoji: '🌿' },
];

/** Bottom drawer where players preview, buy, and place Living Room and Balcony decor with Churus. */
export function RoomDecorDrawer({
  churuStash,
  now = new Date(),
  previewId: controlledPreviewId,
  previewScene,
  onPreviewChange,
  onBuy,
  onClose,
}: {
  churuStash: number;
  now?: Date;
  previewId?: DecorId | null;
  previewScene?: 'living_room' | 'balcony';
  onPreviewChange?: (id: DecorId | null, scene?: 'living_room' | 'balcony') => void;
  /** Pays for the room decor item with Churus. Returns false if it could not be bought. */
  onBuy: (id: DecorId) => boolean;
  onClose: () => void;
}) {
  const decor = useRoomDecor();
  const [internalPreviewId, setInternalPreviewId] = useState<DecorId | null>(null);
  const [internalScene, setInternalScene] = useState<'living_room' | 'balcony'>('living_room');

  const rawPreviewId = controlledPreviewId !== undefined ? controlledPreviewId : internalPreviewId;
  const candidate = rawPreviewId ? decorById(rawPreviewId) : undefined;
  const previewItem =
    candidate && canPreviewDecor(decor, candidate, churuStash, now) ? candidate : null;
  const activePreviewScene =
    previewScene ?? (previewItem ? resolveDecorPreviewScene(previewItem) : internalScene);

  const selectPreview = (nextId: DecorId | null, nextScene?: 'living_room' | 'balcony') => {
    if (nextId !== null) {
      const item = decorById(nextId);
      if (!item || !canPreviewDecor(decor, item, churuStash, now)) return;
      const targetScene = nextScene ?? resolveDecorPreviewScene(item);
      setInternalPreviewId(nextId);
      setInternalScene(targetScene);
      onPreviewChange?.(nextId, targetScene);
      return;
    }
    setInternalPreviewId(null);
    onPreviewChange?.(null);
  };

  useEffect(() => {
    return () => {
      onPreviewChange?.(null);
    };
  }, [onPreviewChange]);

  const handleClose = () => {
    selectPreview(null);
    onClose();
  };

  // Full-room live preview bar: drops the dark backdrop so the player sees the decor right in the apartment.
  if (previewItem) {
    return (
      <div key="room-decor-preview-backdrop" className="pointer-events-none absolute inset-0 z-50 flex items-end">
        <motion.div
          role="dialog"
          aria-modal="false"
          aria-label={`Previewing ${previewItem.name}`}
          initial={{ y: '100%' }}
          animate={{ y: 0 }}
          exit={{ y: '100%' }}
          transition={{ type: 'spring', stiffness: 340, damping: 32 }}
          className="pointer-events-auto w-full rounded-t-3xl border-t border-amber-900/12 bg-[#fff7ee]/96 px-4 pt-3 pb-[max(0.9rem,env(safe-area-inset-bottom))] text-amber-950 shadow-2xl backdrop-blur-md"
        >
          <div className="mb-2.5 flex items-center gap-2.5">
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100/90 text-2xl">
              {previewItem.emoji}
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 rounded-full bg-pink-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-pink-700">
                  Preview
                </span>
                <h2 className="truncate font-display text-sm font-bold">{previewItem.name}</h2>
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-amber-900/75">{previewItem.hint}</p>
            </div>
            {previewItem.group === 'seasonal' && (
              <div
                role="group"
                aria-label="Switch preview room"
                className="flex shrink-0 items-center gap-0.5 rounded-full bg-amber-900/8 p-0.5"
              >
                <button
                  type="button"
                  aria-label="Preview in Living Room"
                  aria-pressed={activePreviewScene === 'living_room'}
                  onClick={() => {
                    vibrate(10);
                    playSound('pop');
                    selectPreview(previewItem.id, 'living_room');
                  }}
                  className={`rounded-full px-2 py-1 text-xs font-bold transition-colors ${
                    activePreviewScene === 'living_room' ? 'bg-white shadow-2xs' : 'opacity-65'
                  }`}
                >
                  🛋️
                </button>
                <button
                  type="button"
                  aria-label="Preview on Balcony"
                  aria-pressed={activePreviewScene === 'balcony'}
                  onClick={() => {
                    vibrate(10);
                    playSound('pop');
                    selectPreview(previewItem.id, 'balcony');
                  }}
                  className={`rounded-full px-2 py-1 text-xs font-bold transition-colors ${
                    activePreviewScene === 'balcony' ? 'bg-white shadow-2xs' : 'opacity-65'
                  }`}
                >
                  🌿
                </button>
              </div>
            )}
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close room decor preview"
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-amber-950/8 active:scale-95"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                vibrate(12);
                playSound('pop');
                selectPreview(null);
              }}
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-950/8 px-3 py-2.5 text-xs font-extrabold text-amber-950 transition-transform active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to shop</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onBuy(previewItem.id);
                selectPreview(null);
              }}
              className="flex items-center justify-center gap-1 rounded-2xl bg-pink-500 px-3 py-2.5 text-xs font-black text-white shadow-sm transition-transform active:scale-[0.98]"
            >
              <span>Buy 🍬 {previewItem.price}</span>
            </button>
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <motion.div
      key="room-decor-backdrop"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onClick={handleClose}
      className="absolute inset-0 z-50 flex items-end bg-black/35"
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Room Decor"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full touch-pan-y overflow-y-auto rounded-t-3xl bg-[#fff7ee] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-amber-950 shadow-2xl"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-amber-900/15" />

        <div className="mb-3 flex items-center gap-3">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-100/80 text-2xl">
            🪴
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold">Room Decor</h2>
            <p className="text-xs font-semibold text-amber-900/75">Tap what you can buy to preview it first.</p>
            <p className="mt-0.5 text-[11px] font-bold text-pink-700">🍬 {churuStash} to spend</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            autoFocus
            aria-label="Close room decor"
            className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full bg-amber-950/8 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-3.5">
          {GROUPS.map((group) => {
            const items = DECOR_ITEMS.filter((d) => d.group === group.id).sort(
              (a, b) => Number(isDecorInSeason(b, now)) - Number(isDecorInSeason(a, now)),
            );
            return (
              <section key={group.id}>
                <h3 className="mb-1.5 flex items-center gap-1.5 text-[11px] font-black uppercase tracking-wide text-amber-900/65">
                  <span>{group.emoji}</span>
                  <span>{group.title}</span>
                </h3>
                <ul className="grid grid-cols-2 gap-2">
                  {items.map((item) => {
                    const inSeason = isDecorInSeason(item, now);
                    const owned = isDecorOwned(decor, item.id);
                    const placed = inSeason && decor.equipped[item.slot] === item.id;
                    const canPreview = canPreviewDecor(decor, item, churuStash, now);

                    const handleTap = () => {
                      if (!inSeason) {
                        vibrate([20, 40, 20]);
                        playSound('miss');
                        return;
                      }
                      if (owned) {
                        vibrate(15);
                        playSound('pop');
                        toggleRoomDecor(item.id, now);
                        return;
                      }
                      if (!canPreview) {
                        vibrate([20, 40, 20]);
                        playSound('miss');
                        return;
                      }
                      vibrate(15);
                      playSound('pop');
                      selectPreview(item.id);
                    };

                    return (
                      <li key={item.id}>
                        <button
                          type="button"
                          aria-pressed={owned && inSeason ? placed : undefined}
                          aria-disabled={!inSeason || (!owned && !canPreview)}
                          onClick={handleTap}
                          className={`flex w-full items-center gap-2 rounded-2xl border p-2 text-left transition-all active:scale-[0.98] ${
                            placed
                              ? 'border-emerald-500/60 bg-emerald-50 shadow-xs'
                              : inSeason && (owned || canPreview)
                                ? 'border-amber-900/10 bg-white'
                                : 'border-amber-900/8 bg-amber-950/4'
                          }`}
                        >
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 text-lg min-[360px]:h-10 min-[360px]:w-10 min-[360px]:text-xl ${
                              inSeason && (owned || canPreview) ? '' : 'opacity-45 grayscale'
                            }`}
                          >
                            {item.emoji}
                          </span>
                          <span className="min-w-0 leading-tight">
                            <span className="line-clamp-2 text-xs font-extrabold">{item.name}</span>
                            {!inSeason ? (
                              <span className="text-[10px] font-bold text-amber-900/55">
                                {owned ? `Owned · ${item.seasonalLabel}` : item.seasonalLabel}
                              </span>
                            ) : placed ? (
                              <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                                <Check className="h-3 w-3" /> Placed
                              </span>
                            ) : owned ? (
                              <span className="text-[10px] font-bold text-amber-800/70">Tap to place</span>
                            ) : canPreview ? (
                              <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-pink-500 px-1.5 py-0.5 text-[10px] font-black text-white">
                                <Eye className="h-2.5 w-2.5 shrink-0" />
                                <span>🍬 {item.price}</span>
                              </span>
                            ) : (
                              <span className="text-[10px] font-bold text-amber-900/55">
                                🍬 {item.price} · need {item.price - churuStash}
                              </span>
                            )}
                          </span>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            );
          })}
        </div>
      </motion.div>
    </motion.div>
  );
}
