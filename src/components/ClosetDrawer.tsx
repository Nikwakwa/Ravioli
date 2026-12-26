import { useEffect, useState, useSyncExternalStore } from 'react';
import { motion } from 'framer-motion';
import { ArrowLeft, Check, Eye, X } from 'lucide-react';
import {
  ACCESSORIES,
  accessoryById,
  canPreviewAccessory,
  getCloset,
  getClosetPreview,
  isOwned,
  setClosetPreview,
  subscribeCloset,
  toggleAccessory,
  type AccessoryId,
  type ClosetState,
} from '../utils/closet';
import { vibrate } from '../utils/feedback';
import { playSound } from '../utils/sound';
import { AccessoryIcon } from './CatAccessories';
import { CatAvatar } from './CatAvatar';

export function useCloset(): ClosetState {
  return useSyncExternalStore(subscribeCloset, getCloset, getCloset);
}

export function useClosetPreview(): AccessoryId | null {
  return useSyncExternalStore(subscribeCloset, getClosetPreview, getClosetPreview);
}

/** Little clothes hanger (the closet button's icon). */
export function HangerIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 9.5 V8.2 a2.4 2.4 0 1 0 -2.4 -2.4" />
      <path d="M12 9.5 L21 16.2 a1.5 1.5 0 0 1 -0.9 2.7 H3.9 a1.5 1.5 0 0 1 -0.9 -2.7 Z" />
    </svg>
  );
}

/** Bottom drawer where accessories are previewed, bought with Churus, put on or taken off. */
export function ClosetDrawer({
  churuStash,
  lifeStage = 'adult',
  season,
  isRaining = false,
  onBuy,
  onClose,
}: {
  churuStash: number;
  lifeStage?: import('../types').LifeStage;
  season?: import('../utils/atmosphere').Season;
  isRaining?: boolean;
  /** Pays for the accessory with Churus. Returns false if it could not be bought. */
  onBuy: (id: AccessoryId) => boolean;
  onClose: () => void;
}) {
  const closet = useCloset();
  const previewId = useClosetPreview();
  const [roomView, setRoomView] = useState(false);

  const candidate = previewId ? accessoryById(previewId) : undefined;
  const previewItem = candidate && canPreviewAccessory(closet, candidate, churuStash) ? candidate : null;

  useEffect(() => {
    if (previewId && !previewItem) {
      setClosetPreview(null);
      setRoomView(false);
    }
  }, [previewId, previewItem]);

  useEffect(() => {
    return () => {
      setClosetPreview(null);
    };
  }, []);

  const handleClose = () => {
    setClosetPreview(null);
    setRoomView(false);
    onClose();
  };

  if (roomView && previewItem) {
    return (
      <div key="closet-room-preview" className="pointer-events-none absolute inset-0 z-50 flex items-end">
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
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-amber-100/90">
              <AccessoryIcon id={previewItem.id} className="h-8 w-9" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="shrink-0 rounded-full bg-pink-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-pink-700">
                  Preview
                </span>
                <h2 className="truncate font-display text-sm font-bold">{previewItem.name}</h2>
              </div>
              <p className="mt-0.5 truncate text-xs font-semibold text-amber-900/75">
                Oli is trying this on in the room.
              </p>
            </div>
            <button
              type="button"
              onClick={handleClose}
              aria-label="Close closet preview"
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
                setRoomView(false);
              }}
              className="flex items-center justify-center gap-1.5 rounded-2xl bg-amber-950/8 px-3 py-2.5 text-xs font-extrabold text-amber-950 transition-transform active:scale-[0.98]"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Back to closet</span>
            </button>
            <button
              type="button"
              onClick={() => {
                onBuy(previewItem.id);
                setClosetPreview(null);
                setRoomView(false);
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
      key="closet-backdrop"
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
        aria-label="Oli's Closet"
        initial={{ y: '100%' }}
        animate={{ y: 0 }}
        exit={{ y: '100%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[85dvh] w-full touch-pan-y overflow-y-auto rounded-t-3xl bg-[#fff7ee] px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] text-amber-950 shadow-2xl"
      >
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-amber-900/15" />

        <div className="mb-3 flex items-center gap-3">
          <div className="relative flex h-20 w-20 shrink-0 items-end justify-center overflow-hidden rounded-2xl bg-amber-200/55 shadow-inner">
            <CatAvatar mood="happy" animation="idle" animationKey={0} lifeStage={lifeStage} className="h-[76px] w-[70px]" />
            {previewItem && (
              <span className="absolute top-1 left-1 rounded-full bg-pink-500 px-1.5 py-0.2 text-[8px] font-black uppercase tracking-wide text-white shadow-xs">
                Preview
              </span>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-base font-bold">Oli’s Closet</h2>
            <p className="text-xs font-semibold text-amber-900/75">Tap what you can buy to try it on first.</p>
            <p className="mt-0.5 text-[11px] font-bold text-pink-700">🍬 {churuStash} to spend</p>
          </div>
          <button
            type="button"
            onClick={handleClose}
            autoFocus
            aria-label="Close closet"
            className="flex h-9 w-9 shrink-0 items-center justify-center self-start rounded-full bg-amber-950/8 active:scale-95"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {previewItem && (
          <div className="mb-3 flex items-center justify-between gap-2 rounded-2xl border border-pink-500/35 bg-pink-50 px-3 py-2">
            <div className="min-w-0">
              <p className="text-[10px] font-black uppercase tracking-wide text-pink-700">Trying on</p>
              <p className="truncate text-xs font-extrabold text-amber-950">{previewItem.name}</p>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  vibrate(12);
                  playSound('pop');
                  setRoomView(true);
                }}
                aria-label={`View ${previewItem.name} in room`}
                className="flex items-center gap-1 rounded-xl bg-white px-2.5 py-1.5 text-[11px] font-extrabold text-amber-950 shadow-2xs ring-1 ring-amber-900/12 active:scale-95"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Room</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onBuy(previewItem.id);
                  setClosetPreview(null);
                }}
                className="rounded-xl bg-pink-500 px-2.5 py-1.5 text-[11px] font-black text-white shadow-xs active:scale-95"
              >
                Buy 🍬 {previewItem.price}
              </button>
            </div>
          </div>
        )}

        <ul className="grid grid-cols-2 gap-2">
          {ACCESSORIES.filter((item) => !item.secret || isOwned(closet, item.id)).map((item) => {
            const owned = isOwned(closet, item.id);
            const wearing = closet.outfit[item.slot] === item.id;
            const canPreview = canPreviewAccessory(closet, item, churuStash);
            const isPreviewing = previewItem?.id === item.id;
            const inSeason = Boolean(
              item.seasonalTag &&
                ((item.seasonalTag.season && item.seasonalTag.season === season) ||
                  (item.seasonalTag.rainy && isRaining)),
            );
            const handleTap = () => {
              if (owned) {
                setClosetPreview(null);
                vibrate(15);
                playSound('pop');
                toggleAccessory(item.id);
                return;
              }
              if (!canPreview) {
                vibrate([20, 40, 20]);
                playSound('miss');
                return;
              }
              vibrate(15);
              playSound('pop');
              setClosetPreview(isPreviewing ? null : item.id, churuStash);
            };
            return (
              <li key={item.id}>
                <button
                  type="button"
                  aria-pressed={owned ? wearing : canPreview ? isPreviewing : undefined}
                  aria-disabled={!owned && !canPreview}
                  onClick={handleTap}
                  className={`flex w-full items-center gap-2 rounded-2xl border p-2 text-left transition-all active:scale-[0.98] ${
                    wearing
                      ? 'border-emerald-500/60 bg-emerald-50 shadow-xs'
                      : isPreviewing
                        ? 'border-pink-500/70 bg-pink-50 shadow-xs'
                        : owned || canPreview
                          ? 'border-amber-900/10 bg-white'
                          : 'border-amber-900/8 bg-amber-950/4'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-100/80 min-[360px]:h-11 min-[360px]:w-11 ${
                      owned || canPreview ? '' : 'opacity-45 grayscale'
                    }`}
                  >
                    <AccessoryIcon id={item.id} className="h-7 w-8 min-[360px]:h-8 min-[360px]:w-9" />
                  </span>
                  <span className="min-w-0 leading-tight">
                    <span className="flex items-start gap-1">
                      <span className="line-clamp-2 text-xs font-extrabold">{item.name}</span>
                      {item.secret && (
                        <span
                          title="Secret Easter egg item"
                          aria-label="Secret Easter egg item"
                          className="shrink-0 rounded-full bg-amber-400/30 px-1 py-0.2 text-[9px] font-black text-amber-900"
                        >
                          ✨
                        </span>
                      )}
                      {item.seasonalTag && (
                        <span
                          title={inSeason ? `${item.seasonalTag.label} pick!` : `${item.seasonalTag.label} item`}
                          className={`shrink-0 rounded-full px-1 py-0.2 text-[9px] font-black ${
                            inSeason ? 'bg-sky-500/18 text-sky-800' : 'bg-amber-900/8 text-amber-900/70'
                          }`}
                        >
                          {item.seasonalTag.emoji}
                        </span>
                      )}
                    </span>
                    {wearing ? (
                      <span className="flex items-center gap-0.5 text-[10px] font-bold text-emerald-700">
                        <Check className="h-3 w-3" /> Wearing
                      </span>
                    ) : owned ? (
                      <span className="text-[10px] font-bold text-amber-800/70">Tap to wear</span>
                    ) : isPreviewing ? (
                      <span className="text-[10px] font-black text-pink-700">Trying on</span>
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
      </motion.div>
    </motion.div>
  );
}
