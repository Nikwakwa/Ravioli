import { AnimatePresence, motion, type TargetAndTransition, type Transition } from 'framer-motion';
import { useEffect, useId, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import type { CatAnimation, LifeStage, Mood, PetZone } from '../types';
import { resolvePetZone } from '../utils/petZones';
import { HeadAccessories, RAINCOAT, SUIT, useOutfit } from './CatAccessories';

/**
 * Oli — hand-drawn SVG ginger cat.
 * Warm amber eyes, white muzzle & bib, tabby stripes, tiny dark chin freckles, a
 * subtle ear tattoo inside both ears and a ringed tail with a white tip (as in
 * Oli's real photos). Adapts proportions and details across his 4 life stages
 * (Newborn → Kitten → Teen → Adult forever) while keeping Adult Oli identical.
 */

const C = {
  coat: '#f08a3c',
  coatLight: '#f6a25c',
  stripe: '#d2681f',
  cream: '#fff6ea',
  creamShade: '#f3dcc0',
  innerEar: '#f5b0a4',
  nose: '#e7808a',
  line: '#6f3f27',
  pupil: '#22130a',
  irisEdge: '#b06d00',
  freckle: '#5a321d',
  tattoo: '#34456b',
};

interface StageVisuals {
  scale: number;
  headScale: number;
  headDy: number;
  earScale: number;
  eyeScale: number;
  stripeOpacity: number;
  showTattoo: boolean;
  showFreckles: boolean;
  babyTail: boolean;
  irisStops: [string, string, string];
  irisEdge: string;
  coatColor: string;
  bodyScaleX: number;
  bodyScaleY: number;
}

const STAGE_VISUALS: Record<LifeStage, StageVisuals> = {
  newborn: {
    scale: 0.66,
    headScale: 1.15,
    headDy: 10,
    earScale: 0.72,
    eyeScale: 1.05,
    stripeOpacity: 0.42,
    showTattoo: false,
    showFreckles: false,
    babyTail: true,
    irisStops: ['#ffe27a', '#f5b325', '#d98c0c'],
    irisEdge: C.irisEdge,
    coatColor: '#f49a52',
    bodyScaleX: 0.94,
    bodyScaleY: 0.86,
  },
  kitten: {
    scale: 0.78,
    headScale: 1.1,
    headDy: 5,
    earScale: 0.88,
    eyeScale: 1.14,
    stripeOpacity: 0.76,
    showTattoo: false,
    showFreckles: false,
    babyTail: false,
    irisStops: ['#ffe27a', '#f5b325', '#d98c0c'],
    irisEdge: C.irisEdge,
    coatColor: C.coat,
    bodyScaleX: 0.95,
    bodyScaleY: 0.93,
  },
  teen: {
    scale: 0.9,
    headScale: 0.96,
    headDy: -2,
    earScale: 1.05,
    eyeScale: 1.02,
    stripeOpacity: 1,
    showTattoo: false,
    showFreckles: true,
    babyTail: false,
    irisStops: ['#ffe27a', '#f5b325', '#d98c0c'],
    irisEdge: C.irisEdge,
    coatColor: C.coat,
    bodyScaleX: 0.91,
    bodyScaleY: 1.03,
  },
  adult: {
    scale: 1,
    headScale: 1,
    headDy: 0,
    earScale: 1,
    eyeScale: 1,
    stripeOpacity: 1,
    showTattoo: true,
    showFreckles: true,
    babyTail: false,
    irisStops: ['#ffe27a', '#f5b325', '#d98c0c'],
    irisEdge: C.irisEdge,
    coatColor: C.coat,
    bodyScaleX: 1,
    bodyScaleY: 1,
  },
};

type EyeState = 'open' | 'wide' | 'halflid' | 'sad' | 'closed' | 'happy';
type MouthState = 'neutral' | 'smile' | 'chew' | 'yawn' | 'frown' | 'lap';

export type CatPose = 'sit' | 'loaf' | 'look_out' | 'belly_up';

export interface CatAvatarProps {
  mood: Mood;
  animation: CatAnimation;
  /** Changes every time a new animation should (re)start. */
  animationKey: number;
  onPet?: (zone?: PetZone) => void;
  className?: string;
  /** Placement when nested inside another SVG (scene overlay). */
  x?: number;
  y?: number;
  width?: number;
  height?: number;
  pose?: CatPose;
  /** Current life stage (defaults to 'adult' so all existing callers stay unchanged). */
  lifeStage?: LifeStage;
}

function expressionFor(mood: Mood, animation: CatAnimation, petting: boolean, lifeStage: LifeStage) {
  let eyes: EyeState = 'open';
  let mouth: MouthState = 'neutral';
  let earDroop = false;
  let blush = false;

  switch (mood) {
    case 'ecstatic':
      eyes = 'wide';
      mouth = 'smile';
      blush = true;
      break;
    case 'happy':
      mouth = 'smile';
      blush = true;
      break;
    case 'relaxed':
      eyes = 'halflid';
      mouth = 'smile';
      blush = true;
      break;
    case 'tired':
      eyes = 'halflid';
      break;
    case 'hungry':
    case 'thirsty':
    case 'sad':
    case 'grubby':
      eyes = 'sad';
      mouth = 'frown';
      earDroop = true;
      break;
    case 'sleeping':
      eyes = 'closed';
      mouth = 'smile';
      break;
    case 'deceased':
      eyes = 'closed';
      mouth = 'neutral';
      earDroop = true;
      break;
    default:
      break;
  }

  // Newborn kittens have adorable half-closed sleepy baby eyes when calmly resting awake.
  if (lifeStage === 'newborn' && eyes === 'open' && animation === 'idle') {
    eyes = 'halflid';
  }

  switch (animation) {
    case 'eating':
    case 'eating_egg':
      eyes = 'happy';
      mouth = 'chew';
      break;
    case 'treat':
    case 'purring':
    case 'brushing':
    case 'nose_boop':
    case 'back_stretch':
      eyes = 'happy';
      mouth = 'smile';
      blush = true;
      earDroop = false;
      break;
    case 'belly_trap':
      eyes = 'wide';
      mouth = 'smile';
      blush = true;
      earDroop = false;
      break;
    case 'churu':
    case 'drinking_milk':
      eyes = 'happy';
      mouth = 'lap';
      blush = true;
      earDroop = false;
      break;
    case 'drinking':
      eyes = 'halflid';
      mouth = 'lap';
      break;
    case 'playing':
    case 'laser':
    case 'tail_chase':
    case 'red_ball':
    case 'pounce':
    case 'zoomies':
      eyes = 'wide';
      mouth = 'smile';
      earDroop = false;
      break;
    case 'refuse':
      eyes = 'sad';
      mouth = 'frown';
      earDroop = true;
      blush = false;
      break;
    case 'misting':
      eyes = 'halflid';
      mouth = 'smile';
      blush = true;
      break;
    case 'yawning':
      eyes = 'closed';
      mouth = 'yawn';
      break;
    case 'dream_twitch':
    case 'dream_purr':
      eyes = 'closed';
      mouth = 'smile';
      blush = true;
      earDroop = false;
      break;
    default:
      break;
  }

  if (petting && mood !== 'sleeping' && animation !== 'belly_trap') {
    eyes = 'happy';
    mouth = 'smile';
    blush = true;
  }
  return { eyes, mouth, earDroop, blush };
}

function headMotion(animation: CatAnimation, sec: number, sleeping: boolean): { animate: TargetAndTransition; transition: Transition } {
  if (sleeping) {
    if (animation === 'dream_twitch') {
      return {
        animate: { rotate: [0, -4.5, 3.5, -4.5, 2.5, -2, 0], y: [0, -2.5, 1, -2.5, 1, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    }
    if (animation === 'dream_purr') {
      return {
        animate: { rotate: [0, -2.5, 0.5, -2.5, 0], y: [0, 1.8, 0.4, 1.8, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    }
    return {
      animate: { rotate: [0, 1.5, 0], y: [0, 1.5, 0] },
      transition: { duration: 4.5, repeat: Infinity, ease: 'easeInOut' },
    };
  }
  switch (animation) {
    case 'eating':
    case 'eating_egg':
      return {
        animate: { y: [0, 22, 15, 22, 15, 22, 15, 0], rotate: [0, 0, 2, -2, 2, -2, 0, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'treat':
      return {
        animate: { y: [0, 20, 13, 20, 0, -4, 0], rotate: [0, 0, 3, -3, 0, -8, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'churu':
    case 'drinking_milk':
      return {
        animate: { y: [0, -3, 1, -3, 1, -3, 0], rotate: [0, 5, 2, 5, 2, 5, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'drinking':
      return {
        animate: { y: [0, 24, 19, 24, 19, 24, 19, 24, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'purring':
      return {
        animate: { rotate: [0, -10, -6, -10, -6, -10, 0], y: [0, -4, -3, -4, -3, -4, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'nose_boop':
      return {
        animate: { y: [0, -7, 7, -3, 0], rotate: [0, -7, 9, -4, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'back_stretch':
      return {
        animate: { y: [0, -9, -9, -5, 0], rotate: [0, -6, 6, -3, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'belly_trap':
      return {
        animate: { rotate: [0, -13, 13, -10, 10, -6, 0], y: [0, 3, -3, 3, -2, 0, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'zoomies':
      return {
        animate: { rotate: [0, -15, 15, -15, 15, -10, 0], y: [0, -5, 2, -5, 2, -3, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'playing':
    case 'laser':
      return {
        animate: { rotate: [0, -14, 14, -14, 14, -14, 14, 0], y: [0, -3, 0, -3, 0, -3, 0, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'tail_chase':
      return {
        animate: {
          x: [0, 12, -10, 14, -8, 12, 0],
          y: [0, 5, -2, 6, -2, 4, 0],
          rotate: [0, 18, -14, 20, -12, 16, 0],
        },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'red_ball':
      return {
        animate: {
          x: [0, -10, 12, -12, 10, -6, 0],
          y: [0, 8, -4, 10, -4, 6, 0],
          rotate: [0, -12, 12, -14, 12, -8, 0],
        },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'pounce':
      return {
        animate: {
          y: [0, 6, 6, 8, -10, 0],
          rotate: [0, -4, 4, -3, 0, 0],
        },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'refuse':
      return {
        animate: { x: [0, -9, 9, -9, 9, -5, 5, 0], rotate: [0, -6, 6, -6, 6, -3, 3, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'misting':
      return {
        animate: { rotate: [0, -4, 0, -4, 0], y: [0, -3, 0, -2, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'brushing':
      return {
        animate: { rotate: [0, 8, 4, 8, 4, 8, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    case 'yawning':
      return {
        animate: { rotate: [0, -6, -6, 0], y: [0, -5, -5, 0] },
        transition: { duration: sec, ease: 'easeInOut' },
      };
    default:
      return {
        animate: { rotate: [-2, 2, -2], y: [0, 0.8, 0] },
        transition: { duration: 7, repeat: Infinity, ease: 'easeInOut' },
      };
  }
}

// -----------------------------------------------------------------------------
// Eyes
// -----------------------------------------------------------------------------

function Eye({
  cx,
  cy,
  state,
  blinking,
  side,
  uid,
  lookX,
  playing,
  vis,
}: {
  cx: number;
  cy: number;
  state: EyeState;
  blinking: boolean;
  side: 'l' | 'r';
  uid: string;
  lookX: number;
  playing: boolean;
  vis: StageVisuals;
}) {
  if (state === 'closed') {
    return (
      <path d={`M${cx - 11} ${cy + 1} Q${cx} ${cy + 9} ${cx + 11} ${cy + 1}`} stroke={C.line} strokeWidth={2.6} fill="none" strokeLinecap="round" />
    );
  }
  if (state === 'happy') {
    return (
      <path d={`M${cx - 11} ${cy + 4} Q${cx} ${cy - 8} ${cx + 11} ${cy + 4}`} stroke={C.line} strokeWidth={2.8} fill="none" strokeLinecap="round" />
    );
  }

  const clipId = `${uid}-eye-${side}`;
  const wide = state === 'wide';
  const outer = side === 'l' ? -1 : 1;
  const eyeTransform =
    vis.eyeScale !== 1 ? `translate(${cx} ${cy}) scale(${vis.eyeScale}) translate(${-cx} ${-cy})` : undefined;

  return (
    <g transform={eyeTransform}>
      <motion.g animate={{ scaleY: blinking ? 0.08 : 1 }} transition={{ duration: 0.08 }}>
        <defs>
          <clipPath id={clipId}>
            <ellipse cx={cx} cy={cy} rx={12} ry={13} />
          </clipPath>
        </defs>
        <ellipse cx={cx} cy={cy} rx={12} ry={13} fill={`url(#${uid}-iris)`} stroke={vis.irisEdge} strokeWidth={1.3} />
        <g clipPath={`url(#${clipId})`}>
          <motion.g
            animate={playing ? { x: [0, -4, 4, -4, 4, -4, 4, 0] } : { x: lookX }}
            transition={playing ? { duration: 3.2, ease: 'easeInOut' } : { type: 'spring', stiffness: 120, damping: 14 }}
          >
            <motion.ellipse
              cx={cx}
              cy={cy + 0.5}
              animate={{ rx: wide ? 7.6 : 5.2, ry: wide ? 10.5 : 9.6 }}
              transition={{ type: 'spring', stiffness: 200, damping: 18 }}
              fill={C.pupil}
            />
            <circle cx={cx - 3.8} cy={cy - 5} r={3.1} fill="#fff" />
            <circle cx={cx + 3.6} cy={cy + 4.2} r={1.3} fill="#fff" opacity={0.85} />
          </motion.g>
          {state === 'halflid' && (
            <path
              d={`M${cx - 14} ${cy - 15} H${cx + 14} V${cy - 1} Q${cx} ${cy + 3} ${cx - 14} ${cy - 1} Z`}
              fill={vis.coatColor}
            />
          )}
          {state === 'sad' && (
            <path
              d={`M${cx - 14} ${cy - 15} H${cx + 14} V${cy - 15 + (outer > 0 ? 13 : 4)} L${cx - 14} ${cy - 15 + (outer > 0 ? 4 : 13)} Z`}
              fill={vis.coatColor}
            />
          )}
        </g>
        {state === 'halflid' && (
          <path d={`M${cx - 12} ${cy - 1} Q${cx} ${cy + 3} ${cx + 12} ${cy - 1}`} stroke={C.line} strokeWidth={1.6} fill="none" strokeLinecap="round" />
        )}
      </motion.g>
    </g>
  );
}

function Mouth({ state }: { state: MouthState }) {
  const stroke = { stroke: C.line, strokeWidth: 1.9, fill: 'none', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };
  switch (state) {
    case 'smile':
      return <path d="M100 99 V102 M100 102 Q94 109 88 103 M100 102 Q106 109 112 103" {...stroke} />;
    case 'frown':
      return <path d="M100 99 V103 M92 108 Q100 102 108 108" {...stroke} />;
    case 'chew':
      return (
        <motion.g animate={{ scaleY: [1, 0.4, 1] }} transition={{ duration: 0.32, repeat: Infinity }}>
          <ellipse cx={100} cy={105} rx={5} ry={4} fill="#9b3d3d" />
          <path d="M100 99 V101" {...stroke} />
        </motion.g>
      );
    case 'lap':
      return (
        <g>
          <path d="M100 99 V102 M100 102 Q95 106 90 103 M100 102 Q105 106 110 103" {...stroke} />
          <motion.ellipse
            cx={100}
            cy={107}
            rx={3}
            fill="#f08a96"
            animate={{ ry: [0, 4, 0] }}
            transition={{ duration: 0.4, repeat: Infinity }}
          />
        </g>
      );
    case 'yawn':
      return (
        <motion.g initial={{ scaleY: 0.2 }} animate={{ scaleY: [0.2, 1, 1, 0.2] }} transition={{ duration: 1.5 }}>
          <ellipse cx={100} cy={107} rx={7} ry={8} fill="#8d3434" />
          <ellipse cx={100} cy={111} rx={4} ry={3} fill="#f08a96" />
          <path d="M95 100.5 L96.3 104.5 L97.6 100.8 Z M105 100.5 L103.7 104.5 L102.4 100.8 Z" fill="#fff" />
        </motion.g>
      );
    default:
      return <path d="M100 99 V102 M100 102 Q95 107 90 104 M100 102 Q105 107 110 104" {...stroke} />;
  }
}

// -----------------------------------------------------------------------------
// Head
// -----------------------------------------------------------------------------

function Head({
  eyes,
  mouth,
  earDroop,
  earTwitch,
  blush,
  blinking,
  uid,
  playing,
  vis,
}: {
  eyes: EyeState;
  mouth: MouthState;
  earDroop: boolean;
  earTwitch: boolean;
  blush: boolean;
  blinking: boolean;
  uid: string;
  playing: boolean;
  vis: StageVisuals;
}) {
  const earRot = earDroop ? 16 : 0;
  const leftEarTransform =
    vis.earScale !== 1 ? `translate(66 56) scale(${vis.earScale}) translate(-66 -56)` : undefined;
  const rightEarTransform =
    vis.earScale !== 1 ? `translate(134 56) scale(${vis.earScale}) translate(-134 -56)` : undefined;

  return (
    <g>
      {/* Ears (with tiny ID tattoos inside once Adult Oli) */}
      <g transform={leftEarTransform}>
        <motion.g
          style={{ originX: 0.7, originY: 1 }}
          animate={{ rotate: -earRot + (earTwitch ? -9 : 0) }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        >
          <path d="M50 66 L45 19 Q45 12 52 15 L90 40 Z" fill={vis.coatColor} />
          <path d="M56 58 L53 25 L82 42 Z" fill={C.innerEar} />
          <path d="M55 50 l6 -4 M56 42 l5 -1" stroke={C.cream} strokeWidth={1.4} strokeLinecap="round" opacity={0.9} />
          {vis.showTattoo && (
            <text
              x={63}
              y={46}
              fontSize={4.6}
              fontFamily="ui-monospace, monospace"
              fontWeight={700}
              fill={C.tattoo}
              opacity={0.55}
              transform="rotate(28 63 46)"
            >
              OL1
            </text>
          )}
        </motion.g>
      </g>
      <g transform={rightEarTransform}>
        <motion.g
          style={{ originX: 0.3, originY: 1 }}
          animate={{ rotate: earRot }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        >
          <path d="M150 66 L155 19 Q155 12 148 15 L110 40 Z" fill={vis.coatColor} />
          <path d="M144 58 L147 25 L118 42 Z" fill={C.innerEar} />
          <path d="M145 50 l-6 -4 M144 42 l-5 -1" stroke={C.cream} strokeWidth={1.4} strokeLinecap="round" opacity={0.9} />
          {vis.showTattoo && (
            <text
              x={128}
              y={50}
              fontSize={4.6}
              fontFamily="ui-monospace, monospace"
              fontWeight={700}
              fill={C.tattoo}
              opacity={0.55}
              transform="rotate(-28 133 46)"
            >
              2FX
            </text>
          )}
        </motion.g>
      </g>

      {/* Head shape with cheek fluff */}
      <path
        d="M100 30 C137 30 161 52 161 82 C161 92 158 100 153 106 L160 110 L149 112 C141 119 125 124 100 124 C75 124 59 119 51 112 L40 110 L47 106 C42 100 39 92 39 82 C39 52 63 30 100 30 Z"
        fill={vis.coatColor}
      />
      <ellipse cx={100} cy={58} rx={34} ry={18} fill={C.coatLight} opacity={0.45} />

      {/* Tabby "M" + cheek stripes */}
      <g stroke={C.stripe} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={vis.stripeOpacity}>
        <path d="M100 35 V50" />
        <path d="M89 37 Q91 45 94 50" />
        <path d="M111 37 Q109 45 106 50" />
        <path d="M44 82 Q52 81 57 85" />
        <path d="M45 94 Q52 91 58 94" />
        <path d="M156 82 Q148 81 143 85" />
        <path d="M155 94 Q148 91 142 94" />
      </g>

      {/* Muzzle + chin */}
      <ellipse cx={89} cy={101} rx={14} ry={11} fill={C.cream} />
      <ellipse cx={111} cy={101} rx={14} ry={11} fill={C.cream} />
      <ellipse cx={100} cy={112} rx={11} ry={8} fill={C.cream} />

      {/* Blush */}
      <motion.g animate={{ opacity: blush ? 1 : 0 }} transition={{ duration: 0.4 }}>
        <ellipse cx={63} cy={98} rx={8} ry={4.5} fill="#ff8fa3" opacity={0.45} />
        <ellipse cx={137} cy={98} rx={8} ry={4.5} fill="#ff8fa3" opacity={0.45} />
      </motion.g>

      {/* Eyes */}
      <Eye cx={76} cy={80} state={eyes} blinking={blinking} side="l" uid={uid} lookX={0} playing={playing} vis={vis} />
      <Eye cx={124} cy={80} state={eyes} blinking={blinking} side="r" uid={uid} lookX={0} playing={playing} vis={vis} />

      {/* Nose + mouth */}
      <path d="M93.5 92 H106.5 C106.5 96 102.5 99.5 100 99.5 C97.5 99.5 93.5 96 93.5 92 Z" fill={C.nose} />
      <ellipse cx={98} cy={93.5} rx={2} ry={1} fill="#fff" opacity={0.5} />
      <Mouth state={mouth} />

      {/* Tiny dark chin freckles (appear as Teen & Adult) */}
      {vis.showFreckles && (
        <g fill={C.freckle}>
          <circle cx={95.5} cy={114} r={1.25} />
          <circle cx={100.5} cy={116.5} r={1.3} />
          <circle cx={105} cy={113.5} r={1.1} />
          <circle cx={98.5} cy={111.5} r={0.8} />
        </g>
      )}

      {/* Whiskers */}
      <motion.g
        stroke="#fffaf2"
        strokeWidth={1.1}
        strokeLinecap="round"
        animate={{ rotate: [0, -2, 0, 1.5, 0] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}
      >
        <path d="M78 101 L52 96" />
        <path d="M78 105 L50 106" />
        <path d="M79 109 L54 115" />
        <path d="M122 101 L148 96" />
        <path d="M122 105 L150 106" />
        <path d="M121 109 L146 115" />
      </motion.g>

      <HeadAccessories />
    </g>
  );
}

/** Oli's head seen from behind: furry backs of the ears, no face, whiskers peeking past the cheeks. */
function BackOfHead({ earDroop, earTwitch, vis }: { earDroop: boolean; earTwitch: boolean; vis: StageVisuals }) {
  const earRot = earDroop ? 16 : 0;
  const leftEarTransform =
    vis.earScale !== 1 ? `translate(66 56) scale(${vis.earScale}) translate(-66 -56)` : undefined;
  const rightEarTransform =
    vis.earScale !== 1 ? `translate(134 56) scale(${vis.earScale}) translate(-134 -56)` : undefined;

  return (
    <g>
      {/* Whiskers poke out past the cheeks (roots hidden behind the head) */}
      <g stroke="#fffaf2" strokeWidth={1.1} strokeLinecap="round">
        <path d="M60 96 L20 91" />
        <path d="M60 101 L18 103" />
        <path d="M140 96 L180 91" />
        <path d="M140 101 L182 103" />
      </g>

      {/* Ears from behind: plain fur with soft shading, they swivel like little radars */}
      <g transform={leftEarTransform}>
        <motion.g
          style={{ originX: 0.7, originY: 1 }}
          animate={{ rotate: -earRot + (earTwitch ? -9 : 0) }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        >
          <path d="M50 66 L45 19 Q45 12 52 15 L90 40 Z" fill={vis.coatColor} />
          <path d="M55 58 L51 25 Q51 21 55 23 L80 40 Z" fill={C.stripe} opacity={0.22 * vis.stripeOpacity} />
        </motion.g>
      </g>
      <g transform={rightEarTransform}>
        <motion.g
          style={{ originX: 0.3, originY: 1 }}
          animate={{ rotate: earRot + (earTwitch ? 6 : 0) }}
          transition={{ type: 'spring', stiffness: 260, damping: 12 }}
        >
          <path d="M150 66 L155 19 Q155 12 148 15 L110 40 Z" fill={vis.coatColor} />
          <path d="M145 58 L149 25 Q149 21 145 23 L120 40 Z" fill={C.stripe} opacity={0.22 * vis.stripeOpacity} />
        </motion.g>
      </g>

      {/* Round back of the head with cheek fluff */}
      <path
        d="M100 30 C137 30 161 52 161 82 C161 92 158 100 153 106 L160 110 L149 112 C141 119 125 124 100 124 C75 124 59 119 51 112 L40 110 L47 106 C42 100 39 92 39 82 C39 52 63 30 100 30 Z"
        fill={vis.coatColor}
      />
      <ellipse cx={86} cy={58} rx={30} ry={19} fill={C.coatLight} opacity={0.5} />

      {/* Tabby stripes running down the back of the head */}
      <g stroke={C.stripe} strokeWidth={3.4} strokeLinecap="round" fill="none" opacity={vis.stripeOpacity}>
        <path d="M100 36 V62" />
        <path d="M88 38 Q89 52 93 64" />
        <path d="M112 38 Q111 52 107 64" />
        <path d="M73 52 Q77 64 84 72" />
        <path d="M127 52 Q123 64 116 72" />
      </g>

      <HeadAccessories back />
    </g>
  );
}

/** A little upturned paw with pink toe beans. */
function ToeBeans({ cx, cy, rotate = 0, small = false }: { cx: number; cy: number; rotate?: number; small?: boolean }) {
  const k = small ? 0.85 : 1;
  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotate}) scale(${k})`}>
      <ellipse cx={0} cy={0} rx={9.5} ry={8} fill={C.cream} />
      <ellipse cx={0} cy={2} rx={3.6} ry={2.8} fill="#f49fa8" />
      <circle cx={-4.6} cy={-3} r={1.6} fill="#f49fa8" />
      <circle cx={0} cy={-4.6} r={1.6} fill="#f49fa8" />
      <circle cx={4.6} cy={-3} r={1.6} fill="#f49fa8" />
    </g>
  );
}

// -----------------------------------------------------------------------------
// Props & effects (bowl, fountain dish, feather wand, brush, Zzz)
// -----------------------------------------------------------------------------

function FoodBowl({ kind, sec }: { kind: 'wet' | 'heart' | 'egg'; sec: number }) {
  return (
    <motion.g initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }} transition={{ duration: 0.3 }}>
      <path d="M68 199 H132 L125 216 H75 Z" fill="#c4ced8" />
      <path d="M75 212 H125 L124 216 H76 Z" fill="#a9b5c1" />
      <ellipse cx={100} cy={199} rx={32} ry={5.5} fill="#e9eef3" />
      <motion.g initial={{ scale: 1 }} animate={{ scale: [1, 1, 0.25] }} transition={{ duration: sec, times: [0, 0.3, 1] }}>
        {kind === 'wet' && <ellipse cx={100} cy={198.5} rx={24} ry={4} fill="#a55a35" />}
        {kind === 'heart' && <path d="M100 202 C92 196 92 191 96 191 C98 191 100 193 100 194 C100 193 102 191 104 191 C108 191 108 196 100 202 Z" fill="#8c2a2a" />}
        {kind === 'egg' && (
          <g>
            <ellipse cx={100} cy={198.5} rx={22} ry={3.5} fill="#a55a35" />
            <ellipse cx={100} cy={196} rx={7} ry={3.5} fill="#fff8e6" />
            <circle cx={100} cy={196} r={2.4} fill="#f6c343" />
          </g>
        )}
      </motion.g>
    </motion.g>
  );
}

function WaterDish() {
  return (
    <motion.g initial={{ opacity: 0, y: 14 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 14 }} transition={{ duration: 0.3 }}>
      <path d="M66 199 H134 L127 216 H73 Z" fill="#cfd8e1" />
      <path d="M66 199 H134 L133 202 H67 Z" fill="#f2f6f9" />
      <ellipse cx={100} cy={199} rx={33} ry={5.5} fill="#e9eef3" />
      <ellipse cx={100} cy={199} rx={27} ry={4} fill="#8fd3f4" />
      {[0, 0.5, 1].map((d) => (
        <motion.ellipse
          key={d}
          cx={100}
          cy={199}
          fill="none"
          stroke="#ffffff"
          strokeWidth={1}
          initial={{ rx: 2, ry: 0.6, opacity: 0.9 }}
          animate={{ rx: 26, ry: 3.8, opacity: 0 }}
          transition={{ duration: 1.4, repeat: Infinity, delay: d, ease: 'easeOut' }}
        />
      ))}
      {/* Fountain bubbler */}
      <rect x={96} y={190} width={8} height={9} rx={2} fill="#b8c4cf" />
      <motion.path
        d="M100 190 Q100 184 100 186"
        stroke="#bfe8fb"
        strokeWidth={3}
        strokeLinecap="round"
        animate={{ d: ['M100 190 Q100 184 100 186', 'M100 190 Q101 181 100 184', 'M100 190 Q100 184 100 186'] }}
        transition={{ duration: 0.6, repeat: Infinity }}
      />
    </motion.g>
  );
}

function FeatherWand({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, rotate: [-22, 22, -22, 22, -22, 22, -10] }}
      exit={{ opacity: 0 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
      style={{ originX: 1, originY: 0 }}
    >
      <path d="M232 -30 Q190 0 150 36" stroke="#8d6748" strokeWidth={2.4} fill="none" strokeLinecap="round" />
      <path d="M150 36 Q140 42 138 54" stroke="#cfc3b5" strokeWidth={1} fill="none" />
      <g transform="translate(138 54)">
        <path d="M0 0 C-10 6 -14 20 -8 32 C-2 22 4 12 0 0 Z" fill="#ef5f8f" />
        <path d="M0 0 C8 8 10 22 2 30 C0 20 -2 10 0 0 Z" fill="#45b7c9" />
        <path d="M0 0 C-3 10 -3 20 -2 28" stroke="#fff" strokeWidth={0.8} fill="none" />
      </g>
    </motion.g>
  );
}

function LaserDot({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{
        opacity: [0, 1, 1, 1, 1, 0],
        x: [-42, 46, -34, 48, -28, 36, 0],
        y: [2, -6, 6, -4, 4, 0, 2],
      }}
      exit={{ opacity: 0 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      <circle cx={100} cy={205} r={8} fill="#ff1e42" opacity={0.28} />
      <circle cx={100} cy={205} r={4.5} fill="#ff1e42" opacity={0.65} />
      <circle cx={100} cy={205} r={2.2} fill="#fff5f7" />
    </motion.g>
  );
}

function RedBallToy({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{
        opacity: [0, 1, 1, 1, 1, 1, 0],
        x: [-36, 38, -28, 34, -18, 12, 0],
        y: [0, -16, 0, -14, 0, -8, 0],
      }}
      exit={{ opacity: 0 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      {/* Floor shadow */}
      <ellipse cx={100} cy={211} rx={9} ry={3} fill="rgba(40,20,10,0.22)" />
      {/* Glossy small red ball */}
      <circle cx={100} cy={202} r={9.5} fill="#e11d48" stroke="#9f1239" strokeWidth={1.2} />
      <path d="M93 197 Q100 202 107 197" stroke="#fb7185" strokeWidth={1.2} fill="none" strokeLinecap="round" opacity={0.85} />
      <circle cx={96.5} cy={198} r={2.6} fill="#fff1f2" opacity={0.9} />
    </motion.g>
  );
}

function TailSpinSwirl({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 0.9, 0.9, 0] }}
      exit={{ opacity: 0 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      <motion.ellipse
        cx={112}
        cy={175}
        rx={58}
        ry={18}
        fill="none"
        stroke="#fbbf24"
        strokeWidth={2.2}
        strokeDasharray="12 10"
        strokeLinecap="round"
        animate={{ strokeDashoffset: [0, -64] }}
        transition={{ duration: 0.7, repeat: Infinity, ease: 'linear' }}
      />
    </motion.g>
  );
}

function Brush({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: [10, -26, 10, -26, 10, -26, 10], y: [0, 14, 0, 14, 0, 14, 0], rotate: [-8, 4, -8, 4, -8, 4, -8] }}
      exit={{ opacity: 0, x: 30 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      <g transform="translate(150 130) rotate(-30)">
        <rect x={0} y={0} width={34} height={12} rx={5} fill="#c48a5a" />
        <rect x={30} y={3} width={30} height={6} rx={3} fill="#a46e43" />
        {Array.from({ length: 7 }).map((_, i) => (
          <path key={i} d={`M${3 + i * 4.6} 12 v6`} stroke="#5a4636" strokeWidth={1.4} strokeLinecap="round" />
        ))}
      </g>
    </motion.g>
  );
}

function ChuruTube({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0, x: 24, y: 10 }}
      animate={{
        opacity: 1,
        x: [14, 2, 4, 2, 4, 2, 14],
        y: [6, 0, 2, 0, 2, 0, 6],
      }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      {/* Angled tube pointing right at Oli's mouth (100, 108) */}
      <g transform="translate(106 108) rotate(24)">
        {/* Creamy purée dollop at tip */}
        <motion.ellipse
          cx={-3}
          cy={0}
          rx={5.5}
          ry={4}
          fill="#f7d9b5"
          stroke="#e2b98b"
          strokeWidth={0.8}
          animate={{ scale: [1, 1.2, 0.85, 1.15, 0.7] }}
          transition={{ duration: sec, ease: 'easeInOut' }}
        />
        {/* Narrow nozzle */}
        <rect x={0} y={-4} width={10} height={8} rx={2} fill="#fff5eb" stroke="#e56b86" strokeWidth={0.8} />
        {/* Main Churu sachet body */}
        <path d="M8 -8 L64 -10 L64 10 L8 8 Z" fill="#ef5b82" />
        <path d="M22 -8.6 L48 -9.4 L48 9.4 L22 8.6 Z" fill="#fff8f0" />
        {/* Gold accent stripe */}
        <rect x={20} y={-8.6} width={2.5} height={17.2} fill="#f4b942" />
        <rect x={47.5} y={-9.4} width={2.5} height={18.8} fill="#f4b942" />
        {/* CHURU label */}
        <text
          x={35}
          y={2.5}
          textAnchor="middle"
          fontSize={6.2}
          fontFamily="Fredoka, sans-serif"
          fontWeight={700}
          fill="#d93864"
        >
          CHURU
        </text>
        {/* Crimped bottom seal */}
        <rect x={63} y={-10.5} width={5} height={21} rx={1.5} fill="#d93864" />
      </g>
    </motion.g>
  );
}

function KittenMilkBottle({ sec }: { sec: number }) {
  return (
    <motion.g
      initial={{ opacity: 0, x: 24, y: 10 }}
      animate={{
        opacity: 1,
        x: [14, 2, 5, 2, 5, 2, 14],
        y: [6, 0, 2, 0, 2, 0, 6],
      }}
      exit={{ opacity: 0, x: 24 }}
      transition={{ duration: sec, ease: 'easeInOut' }}
    >
      {/* Warm baby bottle angled right at Oli's mouth */}
      <g transform="translate(105 107) rotate(24)">
        {/* Soft silicone nipple */}
        <path d="M-4 0 C-4 -3.2 2 -3.8 6 -3 L6 3 C2 3.8 -4 3.2 -4 0 Z" fill="#f7c89c" stroke="#d9a16c" strokeWidth={0.8} />
        {/* Pastel collar ring */}
        <rect x={6} y={-8.5} width={7} height={17} rx={2.5} fill="#f497b6" stroke="#db6f93" strokeWidth={0.9} />
        {/* Translucent bottle body */}
        <rect x={13} y={-10} width={38} height={20} rx={5.5} fill="#e8f4fc" stroke="#9ec5e0" strokeWidth={1.1} />
        {/* Warm creamy kitten milk inside gently draining */}
        <motion.rect
          x={14.5}
          y={-8.5}
          height={17}
          rx={4}
          fill="#fffaf0"
          initial={{ width: 33 }}
          animate={{ width: [33, 28, 22, 16, 12] }}
          transition={{ duration: sec, ease: 'easeInOut' }}
        />
        {/* Measurement tick marks */}
        <g stroke="#89b4d4" strokeWidth={0.9} strokeLinecap="round" opacity={0.8}>
          <path d="M21 -6 v3 M27 -6 v4 M33 -6 v3 M39 -6 v4" />
        </g>
        {/* Tiny pink heart emblem */}
        <path
          d="M32 3 C30 1 30 -1 31.3 -1 C32 -1 32 0 32 0.3 C32 0 32 -1 32.7 -1 C34 -1 34 1 32 3 Z"
          fill="#f497b6"
        />
        {/* Glossy bottle highlight */}
        <path d="M18 -6.5 H45" stroke="#ffffff" strokeWidth={1.4} strokeLinecap="round" opacity={0.75} />
      </g>
    </motion.g>
  );
}

function SleepZzz() {
  return (
    <g>
      {[0, 1, 2].map((i) => (
        <motion.text
          key={i}
          x={132}
          y={114}
          fontFamily="Fredoka, sans-serif"
          fontWeight={700}
          fontSize={13 + i * 4}
          fill="#e0e7ff"
          stroke="#4338ca"
          strokeWidth={0.8}
          initial={{ opacity: 0, x: 0, y: 0 }}
          animate={{ opacity: [0, 1, 1, 0], x: [0, 10, 20, 30], y: [0, -22, -44, -66] }}
          transition={{ duration: 3.4, repeat: Infinity, delay: i * 1.1, ease: 'easeOut' }}
        >
          z
        </motion.text>
      ))}
    </g>
  );
}

function PurrWaves() {
  return (
    <g stroke="#ffb27a" strokeWidth={2} fill="none" strokeLinecap="round">
      {[0, 0.35, 0.7].map((d) => (
        <g key={d}>
          <motion.path
            d="M36 110 Q30 118 36 126"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: [0, 1, 0], x: [-0, -12] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: d }}
          />
          <motion.path
            d="M164 110 Q170 118 164 126"
            initial={{ opacity: 0, x: 0 }}
            animate={{ opacity: [0, 1, 0], x: [0, 12] }}
            transition={{ duration: 1.1, repeat: Infinity, delay: d }}
          />
        </g>
      ))}
    </g>
  );
}

function NoseBoopPuff() {
  return (
    <motion.g
      initial={{ opacity: 0, scale: 0.5 }}
      animate={{ opacity: [0, 1, 1, 0], scale: [0.5, 1.15, 1.25, 1.35], y: [0, -5, -8, -12] }}
      transition={{ duration: 1.2, ease: 'easeOut' }}
    >
      {/* Cute little pastel sneeze puff + boop sparkle right by Oli's nose */}
      <circle cx={100} cy={95} r={7} fill="none" stroke="#f472b6" strokeWidth={2} strokeDasharray="3 2" opacity={0.85} />
      <circle cx={116} cy={92} r={5} fill="#ffffff" opacity={0.9} />
      <circle cx={123} cy={95} r={3.8} fill="#fff7ed" opacity={0.85} />
      <circle cx={84} cy={92} r={4.2} fill="#ffffff" opacity={0.85} />
      <path d="M100 81 v-6 M91 84 l-4 -4 M109 84 l4 -4" stroke="#fbbf24" strokeWidth={2} strokeLinecap="round" />
    </motion.g>
  );
}

function BellyTrapPaws() {
  return (
    <motion.g
      initial={{ opacity: 0 }}
      animate={{ opacity: [0, 1, 1, 0] }}
      transition={{ duration: 1.6, times: [0, 0.12, 0.85, 1] }}
    >
      {/* Playful paw-swipe motion arcs on both sides of the tummy */}
      <motion.path
        d="M54 148 Q44 166 58 184"
        stroke="#fb923c"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
        strokeDasharray="6 4"
        animate={{ x: [0, -5, 4, -5, 0], rotate: [0, -8, 8, -8, 0] }}
        transition={{ duration: 0.45, repeat: 3 }}
      />
      <motion.path
        d="M146 148 Q156 166 142 184"
        stroke="#fb923c"
        strokeWidth={3}
        fill="none"
        strokeLinecap="round"
        strokeDasharray="6 4"
        animate={{ x: [0, 5, -4, 5, 0], rotate: [0, 8, -8, 8, 0] }}
        transition={{ duration: 0.45, repeat: 3 }}
      />
      <motion.g
        animate={{ y: [0, -8, 2, -8, 0], rotate: [-12, 14, -12] }}
        transition={{ duration: 0.42, repeat: 3 }}
      >
        <ToeBeans cx={66} cy={164} rotate={-28} small />
      </motion.g>
      <motion.g
        animate={{ y: [0, -8, 2, -8, 0], rotate: [12, -14, 12] }}
        transition={{ duration: 0.42, repeat: 3, delay: 0.1 }}
      >
        <ToeBeans cx={134} cy={164} rotate={28} small />
      </motion.g>
    </motion.g>
  );
}

function StretchSparkles() {
  return (
    <motion.g
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: [0, 1, 1, 0], y: [6, -6, -12, -18] }}
      transition={{ duration: 1.8, ease: 'easeOut' }}
    >
      {[
        { x: 56, y: 120 },
        { x: 146, y: 116 },
        { x: 100, y: 24 },
      ].map((pt, i) => (
        <path
          key={i}
          d={`M${pt.x} ${pt.y - 6} L${pt.x + 1.8} ${pt.y - 1.8} L${pt.x + 6} ${pt.y} L${pt.x + 1.8} ${pt.y + 1.8} L${pt.x} ${pt.y + 6} L${pt.x - 1.8} ${pt.y + 1.8} L${pt.x - 6} ${pt.y} L${pt.x - 1.8} ${pt.y - 1.8} Z`}
          fill="#fbbf24"
          opacity={0.9}
        />
      ))}
    </motion.g>
  );
}

// -----------------------------------------------------------------------------
// Poses
// -----------------------------------------------------------------------------

function TailStripes({ d, width, vis }: { d: string; width: number; vis: StageVisuals }) {
  return (
    <>
      <path d={d} stroke={vis.coatColor} strokeWidth={width} fill="none" strokeLinecap="round" />
      <path d={d} stroke={C.stripe} strokeWidth={width} fill="none" pathLength={100} strokeDasharray="6 6" opacity={0.75 * vis.stripeOpacity} />
      {/* Soft white tail tip, like the real Oli */}
      <path d={d} stroke={C.cream} strokeWidth={width} fill="none" strokeLinecap="round" pathLength={100} strokeDasharray="10 90" strokeDashoffset={10} />
    </>
  );
}

export function CatAvatar({
  mood,
  animation,
  animationKey,
  onPet,
  className,
  x,
  y,
  width,
  height,
  pose,
  lifeStage = 'adult',
}: CatAvatarProps) {
  const rawId = useId();
  const uid = useMemo(() => `oli${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`, [rawId]);
  const svgRef = useRef<SVGSVGElement>(null);
  const vis = STAGE_VISUALS[lifeStage];
  const sleeping = mood === 'sleeping';
  const effectivePose: CatPose = sleeping
    ? pose === 'belly_up'
      ? 'belly_up'
      : 'loaf'
    : (pose ?? 'sit');
  const [blinking, setBlinking] = useState(false);
  const [earTwitch, setEarTwitch] = useState(false);
  const [petting, setPetting] = useState(false);
  const durations: Record<CatAnimation, number> = {
    idle: 0,
    eating: 2.6,
    eating_egg: 2.4,
    treat: 2.2,
    churu: 3.0,
    drinking: 2.8,
    drinking_milk: 2.8,
    purring: 3,
    nose_boop: 1.5,
    back_stretch: 2.0,
    belly_trap: 1.8,
    zoomies: 3.2,
    playing: 3.2,
    laser: 3.2,
    tail_chase: 3.0,
    red_ball: 3.2,
    misting: 2.6,
    brushing: 2.8,
    yawning: 1.6,
    refuse: 1.4,
    pounce: 1.8,
    dream_twitch: 2.2,
    dream_purr: 2.2,
  };
  const [activeAnim, setActiveAnim] = useState<CatAnimation>(animation);
  const [animSec, setAnimSec] = useState(() => durations[animation] || 2.5);

  // Map incoming animation trigger → timed active animation.
  useEffect(() => {
    if (animation === 'idle') {
      setActiveAnim('idle');
      return;
    }
    const sec = durations[animation];
    setActiveAnim(animation);
    setAnimSec(sec);
    const t = window.setTimeout(() => setActiveAnim('idle'), sec * 1000);
    return () => window.clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [animation, animationKey]);

  // Random natural blinking.
  useEffect(() => {
    let alive = true;
    const timers: number[] = [];
    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        const idx = timers.indexOf(id);
        if (idx >= 0) timers.splice(idx, 1);
        if (alive) fn();
      }, ms);
      timers.push(id);
    };
    const loop = () => {
      schedule(() => {
        setBlinking(true);
        schedule(() => setBlinking(false), 140);
        // Occasional double blink.
        if (Math.random() < 0.25) {
          schedule(() => setBlinking(true), 300);
          schedule(() => setBlinking(false), 440);
        }
        loop();
      }, 2200 + Math.random() * 3800);
    };
    loop();
    return () => {
      alive = false;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  // Random ear twitch.
  useEffect(() => {
    let alive = true;
    const timers: number[] = [];
    const schedule = (fn: () => void, ms: number) => {
      const id = window.setTimeout(() => {
        const idx = timers.indexOf(id);
        if (idx >= 0) timers.splice(idx, 1);
        if (alive) fn();
      }, ms);
      timers.push(id);
    };
    const loop = () => {
      schedule(() => {
        setEarTwitch(true);
        schedule(() => setEarTwitch(false), 220);
        loop();
      }, 5000 + Math.random() * 7000);
    };
    loop();
    return () => {
      alive = false;
      timers.forEach((id) => window.clearTimeout(id));
    };
  }, []);

  const pettingTimerRef = useRef<number | undefined>(undefined);
  const lastPetDownRef = useRef(0);
  useEffect(() => {
    return () => window.clearTimeout(pettingTimerRef.current);
  }, []);

  const handlePet = (e: ReactPointerEvent<SVGGElement>) => {
    if (!onPet) return;
    const nowMs = Date.now();
    if (nowMs - lastPetDownRef.current < 320) return;
    lastPetDownRef.current = nowMs;

    let zone: PetZone | undefined;
    const svg = svgRef.current;
    if (svg && typeof svg.getBoundingClientRect === 'function') {
      const rect = svg.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        const svgX = ((e.clientX - rect.left) / rect.width) * 200;
        const svgY = ((e.clientY - rect.top) / rect.height) * 220;
        zone = resolvePetZone(svgX, svgY, effectivePose);
      }
    }

    setPetting(true);
    window.clearTimeout(pettingTimerRef.current);
    pettingTimerRef.current = window.setTimeout(() => setPetting(false), 1100);
    onPet(zone);
  };

  const anim =
    sleeping && activeAnim !== 'misting' && activeAnim !== 'dream_twitch' && activeAnim !== 'dream_purr'
      ? 'idle'
      : activeAnim;
  const expr = expressionFor(mood, anim, petting, lifeStage);
  const head = headMotion(anim, animSec, sleeping);
  const sad = expr.earDroop;

  const showProps = !(pose === 'look_out' && !sleeping);
  const outfitBody = useOutfit().body;
  const suit = outfitBody === 'suit';
  const raincoat = outfitBody === 'raincoat';
  const isPlayAnim =
    anim === 'playing' ||
    anim === 'laser' ||
    anim === 'tail_chase' ||
    anim === 'red_ball' ||
    anim === 'pounce' ||
    anim === 'zoomies';
  const tailSpeed =
    anim === 'tail_chase' || anim === 'zoomies'
      ? 0.32
      : anim === 'pounce' || anim === 'belly_trap'
        ? 0.42
        : isPlayAnim
          ? 0.6
          : mood === 'ecstatic' || mood === 'happy'
            ? 2.2
            : sad
              ? 5
              : 3.4;

  const headProps = {
    eyes: expr.eyes,
    mouth: expr.mouth,
    earDroop: expr.earDroop,
    earTwitch: earTwitch || anim === 'dream_twitch',
    blush: expr.blush,
    blinking: blinking && !sleeping,
    uid,
    playing: isPlayAnim,
    vis,
  };

  // Belly-up rolls are pure bliss: soften plain open eyes into happy crescents.
  const bellyHeadProps = {
    ...headProps,
    eyes: expr.eyes === 'open' || expr.eyes === 'halflid' ? ('happy' as EyeState) : expr.eyes,
    mouth: expr.mouth === 'neutral' ? ('smile' as MouthState) : expr.mouth,
    blush: expr.blush || !sad,
  };

  // Anchor overall stage scale at bottom-center (100, 208) so Oli's paws always stay planted on every spot.
  const stageTransform =
    vis.scale !== 1 ? `translate(100 208) scale(${vis.scale}) translate(-100 -208)` : undefined;
  const headStageTransform =
    vis.headScale !== 1 || vis.headDy !== 0
      ? `translate(100 ${120 + vis.headDy}) scale(${vis.headScale}) translate(-100 -120)`
      : undefined;
  const bodyStageTransform =
    vis.bodyScaleX !== 1 || vis.bodyScaleY !== 1
      ? `translate(100 208) scale(${vis.bodyScaleX} ${vis.bodyScaleY}) translate(-100 -208)`
      : undefined;

  const stageLabel =
    lifeStage === 'newborn'
      ? 'Oli the newborn ginger kitten'
      : lifeStage === 'kitten'
        ? 'Oli the ginger kitten'
        : lifeStage === 'teen'
          ? 'Oli the teen ginger cat'
          : 'Oli the ginger cat';

  return (
    <svg
      ref={svgRef}
      viewBox="0 0 200 220"
      x={x}
      y={y}
      width={width}
      height={height}
      className={className}
      style={{ overflow: 'visible' }}
      role="img"
      aria-label={`${stageLabel}, ${mood}`}
    >
      <defs>
        <radialGradient id={`${uid}-iris`} cx="50%" cy="45%" r="60%">
          <stop offset="0%" stopColor={vis.irisStops[0]} />
          <stop offset="60%" stopColor={vis.irisStops[1]} />
          <stop offset="100%" stopColor={vis.irisStops[2]} />
        </radialGradient>
      </defs>

      <g transform={stageTransform}>
        <motion.g
          onPointerDown={onPet ? handlePet : undefined}
          style={{ cursor: onPet ? 'pointer' : 'default', originX: 0.5, originY: 0.95 }}
          animate={
            anim === 'pounce'
              ? {
                  x: [0, -5, 5, -6, 6, 0, 0],
                  y: [0, 5, 5, 6, 6, -22, 0],
                  rotate: [0, -4, 4, -5, 5, 0, 0],
                }
              : anim === 'zoomies'
                ? {
                    x: [0, -24, 24, -20, 20, -10, 0],
                    y: [0, -10, -4, -14, -4, -8, 0],
                    rotate: [0, -9, 9, -8, 8, -4, 0],
                  }
                : anim === 'nose_boop'
                  ? { y: [0, -5, 3, -1, 0], scale: [1, 1.03, 0.97, 1, 1] }
                  : anim === 'back_stretch'
                    ? { scaleY: [1, 1.11, 1.1, 1.03, 1], scaleX: [1, 0.95, 0.96, 0.99, 1], y: [0, -7, -6, -2, 0] }
                    : anim === 'belly_trap'
                      ? { rotate: [0, -7, 7, -6, 6, -3, 0], y: [0, -4, 2, -4, 2, 0, 0] }
                      : anim === 'laser' || anim === 'red_ball'
                        ? { x: [0, -18, 18, -14, 16, 0], y: [0, -10, 0, -14, 0, -8, 0] }
                        : anim === 'tail_chase'
                          ? { x: [0, 14, -14, 14, -14, 0], y: [0, -10, 0, -12, 0, -8, 0], rotate: [0, 8, -8, 8, -8, 0] }
                          : anim === 'playing'
                            ? { y: [0, -12, 0, -16, 0, -10, 0] }
                            : petting
                              ? { y: [0, -6, 0] }
                              : anim === 'purring' || anim === 'dream_purr'
                                ? { x: [0, -0.7, 0.7, -0.7, 0.7, 0] }
                                : { y: 0, x: 0, rotate: 0, scale: 1, scaleX: 1, scaleY: 1 }
          }
          transition={
            anim === 'purring' || anim === 'dream_purr'
              ? { duration: 0.18, repeat: Math.round(animSec / 0.18) }
              : anim === 'pounce'
                ? { duration: animSec, times: [0, 0.16, 0.3, 0.44, 0.58, 0.8, 1], ease: 'easeInOut' }
                : anim === 'nose_boop' || anim === 'back_stretch' || anim === 'belly_trap'
                  ? { duration: animSec, ease: 'easeInOut' }
                  : { duration: isPlayAnim ? animSec : 0.5, ease: 'easeInOut' }
          }
        >
          {(() => {
            return (
              <AnimatePresence mode="wait" initial={false}>
                {effectivePose === 'loaf' && (
                  <motion.g key="loaf" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
                    <ellipse cx={100} cy={206} rx={80} ry={8} fill="rgba(40,20,10,0.22)" />
                    <motion.g
                      style={{ originY: 1 }}
                      animate={{ scaleY: [1, 1.05, 1] }}
                      transition={{ duration: 4.5, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <path d="M26 198 C22 160 60 136 102 136 C144 136 180 160 175 198 C174 206 28 206 26 198 Z" fill={vis.coatColor} />
                      <g stroke={C.stripe} strokeWidth={3.6} strokeLinecap="round" fill="none" opacity={0.85 * vis.stripeOpacity}>
                        <path d="M70 142 Q74 152 70 160" />
                        <path d="M100 138 Q104 148 100 156" />
                        <path d="M130 142 Q134 152 130 160" />
                        <path d="M156 156 Q156 166 150 172" />
                      </g>
                      {suit && (
                        <g>
                          <path d="M26 198 C22 160 60 136 102 136 C144 136 180 160 175 198 C174 206 28 206 26 198 Z" fill={SUIT.jacket} />
                          <path d="M112 138 Q120 170 116 204" stroke={SUIT.line} strokeWidth={1.6} fill="none" strokeLinecap="round" />
                          <path d="M138 158 l11 2 l-3 7 z" fill={SUIT.shirt} />
                          <path d="M40 196 H164" stroke={SUIT.line} strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
                        </g>
                      )}
                      {raincoat && (
                        <g>
                          <path d="M26 198 C22 160 60 136 102 136 C144 136 180 160 175 198 C174 206 28 206 26 198 Z" fill={RAINCOAT.coat} stroke={RAINCOAT.shade} strokeWidth={1.4} />
                          <path d="M48 164 Q76 146 112 146" stroke={RAINCOAT.gloss} strokeWidth={3} fill="none" strokeLinecap="round" opacity={0.75} />
                          <path d="M108 138 Q116 170 112 204" stroke={RAINCOAT.shade} strokeWidth={1.6} fill="none" strokeLinecap="round" />
                          <path d="M104 160 h10 M106 176 h10" stroke={RAINCOAT.button} strokeWidth={2.2} strokeLinecap="round" />
                          <path d="M40 196 H164" stroke={RAINCOAT.shade} strokeWidth={1.4} strokeLinecap="round" opacity={0.7} />
                        </g>
                      )}
                    </motion.g>
                    <motion.g
                      style={{ originX: 0.9, originY: 0.9 }}
                      animate={
                        anim === 'dream_twitch'
                          ? { rotate: [0, 3.5, -2.5, 4, -2, 0] }
                          : { rotate: 0 }
                      }
                      transition={{ duration: anim === 'dream_twitch' ? animSec : 0.4, ease: 'easeInOut' }}
                    >
                      <TailStripes
                        d={
                          vis.babyTail
                            ? 'M165 195 C166 208 136 211 118 208'
                            : 'M168 194 C172 212 120 214 96 210 C80 208 64 206 56 200'
                        }
                        width={vis.babyTail ? 10 : 13}
                        vis={vis}
                      />
                    </motion.g>
                    <motion.g
                      animate={
                        anim === 'dream_twitch'
                          ? { x: [0, -4, 2, -5, 2, -3, 0], y: [0, -11, -2, -12, -2, -8, 0] }
                          : { x: 0, y: 0 }
                      }
                      transition={{ duration: anim === 'dream_twitch' ? animSec : 0.35, ease: 'easeInOut' }}
                    >
                      <ellipse cx={82} cy={200} rx={11} ry={5.5} fill={C.cream} />
                      <path d="M78 198 v4 M84 198 v4" stroke={C.creamShade} strokeWidth={1.2} strokeLinecap="round" />
                    </motion.g>
                    <motion.g
                      animate={
                        anim === 'dream_twitch'
                          ? { x: [0, 3, -4, 3, -5, 2, 0], y: [0, -3, -11, -2, -12, -3, 0] }
                          : { x: 0, y: 0 }
                      }
                      transition={{ duration: anim === 'dream_twitch' ? animSec : 0.35, ease: 'easeInOut' }}
                    >
                      <ellipse cx={112} cy={201} rx={11} ry={5.5} fill={C.cream} />
                      <path d="M108 199 v4 M114 199 v4" stroke={C.creamShade} strokeWidth={1.2} strokeLinecap="round" />
                    </motion.g>
                    {anim === 'dream_twitch' && (
                      <motion.g
                        data-testid="dream-twitch-lines"
                        stroke="#fbbf24"
                        strokeWidth={2.2}
                        strokeLinecap="round"
                        fill="none"
                        initial={{ opacity: 0 }}
                        animate={{ opacity: [0, 1, 0.9, 1, 0] }}
                        transition={{ duration: animSec, ease: 'easeInOut' }}
                      >
                        <path d="M58 184 Q52 178 58 172" />
                        <path d="M64 188 Q58 182 63 176" />
                        <path d="M134 184 Q140 178 134 172" />
                        <path d="M128 188 Q134 182 129 176" />
                      </motion.g>
                    )}
                    <g transform="translate(-4 62) rotate(-10 100 80)">
                      <g
                        transform={
                          vis.headScale !== 1
                            ? `translate(100 110) scale(${vis.headScale}) translate(-100 -110)`
                            : undefined
                        }
                      >
                        <motion.g animate={head.animate} transition={head.transition}>
                          <Head {...headProps} />
                        </motion.g>
                      </g>
                    </g>
                    {anim === 'dream_purr' && (
                      <g data-testid="dream-purr-waves" transform="translate(0 46)">
                        <PurrWaves />
                      </g>
                    )}
                    <SleepZzz />
                  </motion.g>
                )}

                {effectivePose === 'look_out' && (
                  <motion.g
                    key="look_out"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45 }}
                  >
                    {/* Ground contact shadow */}
                    <ellipse cx={100} cy={206} rx={62} ry={8} fill="rgba(40,20,10,0.2)" />

                    {/* Body seen from behind (round back + chunky haunches), gently breathing */}
                    <g transform={bodyStageTransform}>
                      <motion.g
                        style={{ originY: 1 }}
                        animate={{ scaleY: [1, 1.025, 1], scaleX: [1, 1.01, 1] }}
                        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        {/* Little hind toes peeking out from under the haunches */}
                        <ellipse cx={47} cy={203} rx={9} ry={4.5} fill={C.cream} />
                        <ellipse cx={153} cy={203} rx={9} ry={4.5} fill={C.cream} />

                        <path
                          d="M100 100 C80 100 68 116 64 138 C60 158 52 174 52 190 C52 204 72 208 100 208 C128 208 148 204 148 190 C148 174 140 158 136 138 C132 116 120 100 100 100 Z"
                          fill={vis.coatColor}
                        />
                        <ellipse cx={66} cy={188} rx={21} ry={19} fill={vis.coatColor} />
                        <ellipse cx={134} cy={188} rx={21} ry={19} fill={vis.coatColor} />
                        {/* Warm sunlight on the upper back */}
                        <ellipse cx={88} cy={138} rx={15} ry={24} fill={C.coatLight} opacity={0.55} />

                        {/* Haunch creases */}
                        <path
                          d="M81 172 Q75 188 83 204 M119 172 Q125 188 117 204"
                          stroke={C.stripe}
                          strokeWidth={1.8}
                          fill="none"
                          strokeLinecap="round"
                          opacity={0.45 * vis.stripeOpacity}
                        />

                        {/* Tabby stripes running down from the spine */}
                        <g stroke={C.stripe} strokeWidth={3.2} strokeLinecap="round" fill="none" opacity={0.85 * vis.stripeOpacity}>
                          <path d="M100 116 V168" strokeWidth={4} />
                          <path d="M93 128 Q84 130 78 139" />
                          <path d="M107 128 Q116 130 122 139" />
                          <path d="M93 146 Q81 148 72 158" />
                          <path d="M107 146 Q119 148 128 158" />
                          <path d="M93 164 Q79 167 66 178" opacity={0.85} />
                          <path d="M107 164 Q121 167 134 178" opacity={0.85} />
                        </g>
                        {suit && (
                          <g>
                            <path
                              d="M100 100 C80 100 68 116 64 138 C60 158 52 174 52 190 C52 204 72 208 100 208 C128 208 148 204 148 190 C148 174 140 158 136 138 C132 116 120 100 100 100 Z"
                              fill={SUIT.jacket}
                            />
                            <ellipse cx={66} cy={188} rx={21} ry={19} fill={SUIT.jacket} />
                            <ellipse cx={134} cy={188} rx={21} ry={19} fill={SUIT.jacket} />
                            <g stroke={SUIT.line} strokeWidth={1.6} fill="none" strokeLinecap="round">
                              <path d="M100 118 V178" />
                              <path d="M100 178 L95 206 M100 178 L105 206" />
                              <path d="M72 132 Q100 122 128 132" />
                              <path d="M81 172 Q75 188 83 204 M119 172 Q125 188 117 204" />
                            </g>
                          </g>
                        )}
                        {raincoat && (
                          <g>
                            <path
                              d="M100 100 C80 100 68 116 64 138 C60 158 52 174 52 190 C52 204 72 208 100 208 C128 208 148 204 148 190 C148 174 140 158 136 138 C132 116 120 100 100 100 Z"
                              fill={RAINCOAT.coat}
                              stroke={RAINCOAT.shade}
                              strokeWidth={1.4}
                            />
                            <ellipse cx={66} cy={188} rx={21} ry={19} fill={RAINCOAT.coat} />
                            <ellipse cx={134} cy={188} rx={21} ry={19} fill={RAINCOAT.coat} />
                            {/* Folded yellow hood resting on Oli's upper back */}
                            <path d="M73 116 Q100 140 127 116 Q116 104 100 104 Q84 104 73 116 Z" fill={RAINCOAT.collar} stroke={RAINCOAT.shade} strokeWidth={1.3} />
                            <path d="M78 142 Q84 166 80 190" stroke={RAINCOAT.gloss} strokeWidth={2.8} fill="none" strokeLinecap="round" opacity={0.75} />
                            <path d="M100 132 V204" stroke={RAINCOAT.shade} strokeWidth={1.5} fill="none" strokeLinecap="round" opacity={0.7} />
                          </g>
                        )}
                      </motion.g>
                    </g>

                    {/* Fluffy striped tail curled on the tiles, tip flicking while he watches */}
                    <motion.g
                      style={{ originX: 0, originY: 0.3 }}
                      animate={sad ? { rotate: [0, 1, 0] } : { rotate: [-3, 5, -3] }}
                      transition={{ duration: tailSpeed, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <TailStripes
                        d={
                          vis.babyTail
                            ? 'M100 203 C116 212 134 210 144 202'
                            : 'M100 203 C118 214 148 214 163 205 C174 198 177 187 170 181'
                        }
                        width={vis.babyTail ? 10 : 13}
                        vis={vis}
                      />
                    </motion.g>

                    {/* Head: back of the head while he watches the street; turns to peek at you when petted */}
                    <g transform={headStageTransform}>
                      <motion.g
                        style={{ originX: 0.5, originY: 1 }}
                        animate={{ rotate: [-4, 5, 5, -2, -4], x: [0, 1.5, 1.5, -1, 0] }}
                        transition={{ duration: 8, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <AnimatePresence mode="wait" initial={false}>
                          {petting ? (
                            <motion.g
                              key="peek"
                              initial={{ opacity: 0, x: 6 }}
                              animate={{ opacity: 1, x: 0 }}
                              exit={{ opacity: 0, x: 6 }}
                              transition={{ duration: 0.16 }}
                            >
                              <Head {...headProps} />
                            </motion.g>
                          ) : (
                            <motion.g
                              key="back"
                              initial={{ opacity: 0 }}
                              animate={{ opacity: 1 }}
                              exit={{ opacity: 0 }}
                              transition={{ duration: 0.16 }}
                            >
                              <BackOfHead earDroop={expr.earDroop} earTwitch={earTwitch} vis={vis} />
                            </motion.g>
                          )}
                        </AnimatePresence>
                      </motion.g>
                    </g>

                    {anim === 'purring' && <PurrWaves />}
                  </motion.g>
                )}

                {effectivePose === 'belly_up' && (
                  <motion.g
                    key="belly_up"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.45 }}
                  >
                    {/* Long soft shadow on the warm tiles */}
                    <ellipse cx={108} cy={201} rx={90} ry={9} fill="rgba(40,20,10,0.18)" />

                    {/* Tail lying lazily on the tiles */}
                    <motion.g
                      style={{ originX: 0, originY: 1 }}
                      animate={{ rotate: [-5, 6, -5] }}
                      transition={{ duration: tailSpeed, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <TailStripes
                        d={
                          vis.babyTail
                            ? 'M158 195 C168 202 178 201 182 194'
                            : 'M158 195 C172 206 190 207 195 197 C199 189 196 182 189 181'
                        }
                        width={vis.babyTail ? 10 : 13}
                        vis={vis}
                      />
                    </motion.g>

                    {/* Whole body rocking side to side in a happy little roll */}
                    <motion.g
                      style={{ originX: 0.5, originY: 1 }}
                      animate={petting ? { rotate: [0, -3, 3, -2, 0] } : { rotate: [-1.2, 1.2, -1.2] }}
                      transition={petting ? { duration: 0.9, ease: 'easeInOut' } : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      {/* Far-side legs (tucked behind the tummy) */}
                      <motion.g
                        animate={{ rotate: petting ? [0, 8, -4, 8, 0] : [0, 4, 0] }}
                        style={{ originX: 0.5, originY: 1 }}
                        transition={{ duration: petting ? 0.9 : 3, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <path d="M150 174 Q153 152 160 134" stroke={suit ? SUIT.jacket : raincoat ? RAINCOAT.coat : vis.coatColor} strokeWidth={14} fill="none" strokeLinecap="round" />
                        <path d="M150 174 Q153 152 160 134" stroke={C.stripe} strokeWidth={14} fill="none" pathLength={100} strokeDasharray="0 30 7 14 7 100" opacity={suit || raincoat ? 0 : 0.6 * vis.stripeOpacity} />
                        <ToeBeans cx={161} cy={129} rotate={14} />
                      </motion.g>
                      <motion.g
                        animate={{ y: [0, -3, 0] }}
                        transition={{ duration: petting ? 0.45 : 2.4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <path d="M100 166 Q95 146 103 133" stroke={suit ? SUIT.jacket : raincoat ? RAINCOAT.coat : vis.coatColor} strokeWidth={12} fill="none" strokeLinecap="round" />
                        <ToeBeans cx={105} cy={129} rotate={-16} small />
                      </motion.g>

                      {/* Round bean-shaped body lying on its back */}
                      <path
                        d="M70 182 C66 164 84 152 112 152 C142 152 168 160 170 180 C172 196 152 203 114 203 C86 203 72 196 70 182 Z"
                        fill={suit ? SUIT.jacket : raincoat ? RAINCOAT.coat : vis.coatColor}
                      />
                      {/* Flank stripes along the side resting on the tiles */}
                      <g stroke={suit ? SUIT.line : raincoat ? RAINCOAT.shade : C.stripe} strokeWidth={suit || raincoat ? 1.6 : 3} strokeLinecap="round" fill="none" opacity={suit || raincoat ? 1 : vis.stripeOpacity}>
                        <path d="M94 192 Q98 198 104 200" />
                        <path d="M118 193 Q122 199 128 200" />
                        <path d="M142 190 Q147 196 153 196" />
                      </g>
                      {/* Big fluffy cream tummy facing the sky */}
                      <path
                        d="M84 175 C85 163 101 157 118 157 C138 157 155 163 157 173 C158 183 143 190 118 190 C98 190 83 186 84 175 Z"
                        fill={suit ? SUIT.shirt : raincoat ? RAINCOAT.collar : C.cream}
                        stroke={suit ? SUIT.line : raincoat ? RAINCOAT.shade : 'none'}
                        strokeWidth={suit || raincoat ? 2.2 : 0}
                      />
                      {suit ? (
                        <g fill={SUIT.button}>
                          <circle cx={104} cy={173} r={2} />
                          <circle cx={120} cy={174} r={2} />
                          <circle cx={136} cy={174} r={2} />
                        </g>
                      ) : raincoat ? (
                        <g stroke={RAINCOAT.button} strokeWidth={2.2} strokeLinecap="round">
                          <path d="M104 169 v8 M120 170 v8 M136 170 v8" />
                        </g>
                      ) : (
                        <>
                          <path d="M101 167 l4 3 l4 -3 l4 3 l4 -3 l4 3 l4 -3" stroke={C.creamShade} strokeWidth={1.3} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                          <path d="M108 179 l4 3 l4 -3 l4 3 l4 -3 l4 3" stroke={C.creamShade} strokeWidth={1.2} fill="none" strokeLinecap="round" strokeLinejoin="round" />
                        </>
                      )}

                      {/* Near hind leg kicking up happily */}
                      <motion.g
                        animate={{ rotate: petting ? [0, -10, 4, -10, 0] : [0, -4, 0] }}
                        style={{ originX: 0, originY: 1 }}
                        transition={{ duration: petting ? 0.9 : 3.4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <path d="M150 184 Q170 176 176 154" stroke={suit ? SUIT.jacket : raincoat ? RAINCOAT.coat : vis.coatColor} strokeWidth={15} fill="none" strokeLinecap="round" />
                        <path d="M150 184 Q170 176 176 154" stroke={C.stripe} strokeWidth={15} fill="none" pathLength={100} strokeDasharray="0 34 7 14 7 100" opacity={suit || raincoat ? 0 : 0.6 * vis.stripeOpacity} />
                        <ToeBeans cx={177} cy={149} rotate={24} />
                      </motion.g>

                      {/* Near front paw curled over the chest (kneading the air) */}
                      <motion.g
                        animate={{ y: [0, -3.5, 0] }}
                        transition={{ duration: petting ? 0.45 : 2.4, repeat: Infinity, ease: 'easeInOut', delay: 0.3 }}
                      >
                        <path d="M106 182 Q108 162 121 154" stroke={suit ? SUIT.jacket : raincoat ? RAINCOAT.coat : vis.coatColor} strokeWidth={13} fill="none" strokeLinecap="round" />
                        <ToeBeans cx={124} cy={150} rotate={-34} small />
                      </motion.g>
                    </motion.g>

                    {/* Head tilted back on the tiles, face turned up to you */}
                    <g transform={`translate(54 155) rotate(-26) scale(${(0.62 * vis.headScale).toFixed(3)}) translate(-100 -78)`}>
                      <motion.g
                        style={{ originX: 0.5, originY: 0.5 }}
                        animate={petting ? { rotate: [0, 6, -4, 6, 0] } : { rotate: [-3, 3, -3] }}
                        transition={petting ? { duration: 0.9, ease: 'easeInOut' } : { duration: 4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <Head {...bellyHeadProps} />
                      </motion.g>
                    </g>

                    {sleeping && (
                      <g transform="translate(-68 8)">
                        <SleepZzz />
                      </g>
                    )}
                    {anim === 'purring' && <PurrWaves />}
                  </motion.g>
                )}

                {effectivePose === 'sit' && (
                  <motion.g key="sit" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.45 }}>
                    <ellipse cx={100} cy={209} rx={64} ry={8} fill="rgba(40,20,10,0.2)" />

                    {/* Tail */}
                    <motion.g
                      style={{ originX: 0.05, originY: 0.95 }}
                      animate={
                        sad
                          ? { rotate: [18, 22, 18] }
                          : anim === 'back_stretch'
                            ? { rotate: [-22, -26, -22] }
                            : anim === 'tail_chase' || anim === 'zoomies'
                              ? { rotate: [-24, 24, -24] }
                              : { rotate: [-7, 10, -7] }
                      }
                      transition={{ duration: tailSpeed, repeat: Infinity, ease: 'easeInOut' }}
                    >
                      <TailStripes
                        d={
                          vis.babyTail
                            ? 'M138 197 C154 196 164 185 162 172'
                            : 'M140 197 C172 197 188 172 182 142 C179 126 170 117 160 120'
                        }
                        width={vis.babyTail ? 11 : 15}
                        vis={vis}
                      />
                    </motion.g>

                    {/* Body (breathing) */}
                    <g transform={bodyStageTransform}>
                      <motion.g
                        style={{ originY: 1 }}
                        animate={{ scaleY: [1, 1.028, 1], scaleX: [1, 1.01, 1] }}
                        transition={{ duration: 3.4, repeat: Infinity, ease: 'easeInOut' }}
                      >
                        <path d="M66 112 C46 136 37 176 47 198 C53 209 147 209 153 198 C163 176 154 136 134 112 Z" fill={vis.coatColor} />
                        <ellipse cx={58} cy={188} rx={19} ry={17} fill={vis.coatColor} />
                        <ellipse cx={142} cy={188} rx={19} ry={17} fill={vis.coatColor} />
                        <g stroke={C.stripe} strokeWidth={3.5} strokeLinecap="round" fill="none" opacity={vis.stripeOpacity}>
                          <path d="M51 150 Q60 147 66 152" />
                          <path d="M47 166 Q57 162 65 167" />
                          <path d="M149 150 Q140 147 134 152" />
                          <path d="M153 166 Q143 162 135 167" />
                          <path d="M44 190 Q52 176 70 176" opacity={0.55} />
                          <path d="M156 190 Q148 176 130 176" opacity={0.55} />
                        </g>
                        <path d="M82 116 C71 140 73 176 100 186 C127 176 129 140 118 116 Z" fill={C.cream} />
                        <path d="M88 126 l4 4 l4 -4 l4 4 l4 -4 l4 4" stroke={C.creamShade} strokeWidth={1.4} fill="none" strokeLinecap="round" />
                        {/* Front legs + paws */}
                        <rect x={73} y={150} width={19} height={54} rx={9.5} fill={vis.coatColor} />
                        <rect x={108} y={150} width={19} height={54} rx={9.5} fill={vis.coatColor} />
                        <path d="M74 168 h17 M74 180 h17 M109 168 h17 M109 180 h17" stroke={C.stripe} strokeWidth={2.4} strokeLinecap="round" opacity={0.6 * vis.stripeOpacity} />
                        {suit && (
                          <g>
                            <path d="M66 112 C46 136 37 176 47 198 C53 209 147 209 153 198 C163 176 154 136 134 112 Z" fill={SUIT.jacket} />
                            <ellipse cx={58} cy={188} rx={19} ry={17} fill={SUIT.jacket} />
                            <ellipse cx={142} cy={188} rx={19} ry={17} fill={SUIT.jacket} />
                            {/* Shirt front, lapels, buttons and pocket square */}
                            <path d="M86 113 L100 168 L114 113 Z" fill={SUIT.shirt} />
                            <path d="M83 114 L100 170 L91 160 L77 134 Z" fill={SUIT.line} />
                            <path d="M117 114 L100 170 L109 160 L123 134 Z" fill={SUIT.line} />
                            <circle cx={100} cy={178} r={2.1} fill={SUIT.button} />
                            <circle cx={100} cy={189} r={2.1} fill={SUIT.button} />
                            <path d="M124 143 l9 -1 l-1.5 6.5 z" fill={SUIT.shirt} />
                            {/* Sleeves with white cuffs */}
                            <rect x={73} y={150} width={19} height={48} rx={9.5} fill={SUIT.jacket} stroke={SUIT.line} strokeWidth={1.2} />
                            <rect x={108} y={150} width={19} height={48} rx={9.5} fill={SUIT.jacket} stroke={SUIT.line} strokeWidth={1.2} />
                            <rect x={73.5} y={191} width={18} height={5} rx={2} fill={SUIT.shirt} />
                            <rect x={108.5} y={191} width={18} height={5} rx={2} fill={SUIT.shirt} />
                          </g>
                        )}
                        {raincoat && (
                          <g>
                            <path d="M66 112 C46 136 37 176 47 198 C53 209 147 209 153 198 C163 176 154 136 134 112 Z" fill={RAINCOAT.coat} stroke={RAINCOAT.shade} strokeWidth={1.4} />
                            <ellipse cx={58} cy={188} rx={19} ry={17} fill={RAINCOAT.coat} />
                            <ellipse cx={142} cy={188} rx={19} ry={17} fill={RAINCOAT.coat} />
                            {/* Cozy yellow hood collar + storm flap + toggle buttons */}
                            <path d="M72 114 Q100 132 128 114 Q118 128 100 129 Q82 128 72 114 Z" fill={RAINCOAT.collar} stroke={RAINCOAT.shade} strokeWidth={1.2} />
                            <line x1={100} y1={126} x2={100} y2={198} stroke={RAINCOAT.shade} strokeWidth={1.5} />
                            {[140, 158, 176].map((by) => (
                              <line key={by} x1={94} y1={by} x2={106} y2={by} stroke={RAINCOAT.button} strokeWidth={2.5} strokeLinecap="round" />
                            ))}
                            {/* Glossy waterproof sheen */}
                            <path d="M56 146 Q52 164 56 180" stroke={RAINCOAT.gloss} strokeWidth={2.6} fill="none" strokeLinecap="round" opacity={0.8} />
                            {/* Raincoat sleeves with cuffs */}
                            <rect x={73} y={150} width={19} height={47} rx={9.5} fill={RAINCOAT.coat} stroke={RAINCOAT.shade} strokeWidth={1.2} />
                            <rect x={108} y={150} width={19} height={47} rx={9.5} fill={RAINCOAT.coat} stroke={RAINCOAT.shade} strokeWidth={1.2} />
                            <rect x={73.5} y={190} width={18} height={5} rx={2} fill={RAINCOAT.collar} />
                            <rect x={108.5} y={190} width={18} height={5} rx={2} fill={RAINCOAT.collar} />
                          </g>
                        )}
                        <ellipse cx={83} cy={203} rx={13} ry={8} fill={C.cream} />
                        <ellipse cx={117} cy={203} rx={13} ry={8} fill={C.cream} />
                        <path d="M79 200 v5 M85 200 v5 M113 200 v5 M119 200 v5" stroke={C.creamShade} strokeWidth={1.4} strokeLinecap="round" />
                      </motion.g>
                    </g>

                    {/* Head */}
                    <g transform={headStageTransform}>
                      <motion.g key={`head-${animationKey}-${anim}`} style={{ originX: 0.5, originY: 1 }} animate={head.animate} transition={head.transition}>
                        <Head {...headProps} />
                        {mood === 'deceased' && (
                          <motion.g
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: [0.75, 1, 0.75], y: [-3, -7, -3] }}
                            transition={{ duration: 2.4, repeat: Infinity, ease: 'easeInOut' }}
                          >
                            <ellipse cx={100} cy={16} rx={22} ry={6} fill="none" stroke="#fcd34d" strokeWidth={3} />
                            <ellipse cx={100} cy={16} rx={24} ry={7.5} fill="none" stroke="#fef08a" strokeWidth={1} opacity={0.6} />
                          </motion.g>
                        )}
                      </motion.g>
                    </g>

                    {anim === 'purring' && <PurrWaves />}
                  </motion.g>
                )}
              </AnimatePresence>
            );
          })()}

          {/* Props (never in front of Oli while he faces away, watching the street) */}
          <AnimatePresence>
            {showProps && (anim === 'eating' || anim === 'eating_egg' || anim === 'treat') && (
              <FoodBowl key="bowl" kind={anim === 'treat' ? 'heart' : anim === 'eating_egg' ? 'egg' : 'wet'} sec={animSec} />
            )}
            {showProps && anim === 'churu' && <ChuruTube key="churu" sec={animSec} />}
            {showProps && anim === 'drinking_milk' && <KittenMilkBottle key="milk" sec={animSec} />}
            {showProps && anim === 'drinking' && <WaterDish key="dish" />}
            {showProps && anim === 'playing' && <FeatherWand key="wand" sec={animSec} />}
            {showProps && anim === 'laser' && <LaserDot key="laser" sec={animSec} />}
            {showProps && anim === 'tail_chase' && <TailSpinSwirl key="tail-swirl" sec={animSec} />}
            {showProps && anim === 'red_ball' && <RedBallToy key="red-ball" sec={animSec} />}
            {showProps && anim === 'brushing' && <Brush key="brush" sec={animSec} />}
            {showProps && anim === 'nose_boop' && <NoseBoopPuff key={`boop-${animationKey}`} />}
            {showProps && anim === 'belly_trap' && <BellyTrapPaws key={`trap-${animationKey}`} />}
            {anim === 'back_stretch' && <StretchSparkles key={`stretch-${animationKey}`} />}
          </AnimatePresence>
        </motion.g>
      </g>
    </svg>
  );
}

export default CatAvatar;
