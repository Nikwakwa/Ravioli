export interface TriviaQuestion {
  id: string;
  prompt: string;
  /** Always 3 short choices so they fit cleanly on small phone screens. */
  choices: [string, string, string];
  /** Index into `choices` (0, 1, or 2). */
  answerIndex: 0 | 1 | 2;
  /** Short 1-line fun fact shown right after answering. */
  fact: string;
}

export interface PreparedTriviaQuestion {
  id: string;
  prompt: string;
  choices: [string, string, string];
  answerIndex: 0 | 1 | 2;
  fact: string;
}

export const CAT_TRIVIA_QUESTIONS: readonly TriviaQuestion[] = [
  // ---------------------------------------------------------------------------
  // Cat Body Language & Behavior
  // ---------------------------------------------------------------------------
  {
    id: 'slow_blink',
    prompt: 'What does a slow blink from a cat signal to another cat or human?',
    choices: ['Relaxed trust & non-aggression', 'Mild drowsiness before REM sleep', 'Submissive apology after play'],
    answerIndex: 0,
    fact: 'A slow blink is a “cat kiss” showing relaxed trust — blink slowly back to return it!',
  },
  {
    id: 'kneading',
    prompt: 'Why did kittens originally evolve the “making biscuits” kneading motion?',
    choices: ['To stimulate milk flow while nursing', 'To flatten tall grass for a nest', 'To stretch growing toe tendons'],
    answerIndex: 0,
    fact: 'Kittens knead their mother to nurse, so adult cats keep doing it when safe and content.',
  },
  {
    id: 'belly_show',
    prompt: 'When a cat flops onto its back showing its belly, what is it actually saying?',
    choices: ['“I trust you” (not a rub request)', '“Please scratch my stomach”', '“I’m overheating — cool me off”'],
    answerIndex: 0,
    fact: 'Exposing the belly is a sign of trust, which is why touching it often triggers a paw trap!',
  },
  {
    id: 'head_bunt',
    prompt: 'When a cat bunts its forehead or cheek against you, what is it transferring?',
    choices: ['Calming facial pheromones', 'Territorial warning oils', 'Static charge from its whiskers'],
    answerIndex: 0,
    fact: 'Scent glands on the cheeks and forehead mark trusted family members with calming pheromones.',
  },
  {
    id: 'tail_question_mark',
    prompt: 'What does an upright tail with just the tip hooked like a question mark mean?',
    choices: ['Friendly greeting & playfulness', 'Cautious hesitation about a noise', 'Alert tracking of hidden prey'],
    answerIndex: 0,
    fact: 'A high, hooked-tip tail is a cat’s cheerful “hello, let’s hang out!” signal.',
  },
  {
    id: 'tail_low_twitch',
    prompt: 'If a sitting cat lashes just the very tip of its tail back and forth, it is usually…',
    choices: ['Locked in or mildly irritated', 'Deeply relaxed and sleepy', 'Asking to be picked up'],
    answerIndex: 0,
    fact: 'Unlike dogs, a twitching tail tip means high focus or rising annoyance — proceed gently!',
  },
  {
    id: 'chattering',
    prompt: 'What is a leading scientific theory behind a cat’s window “ek-ek-ek” bird chatter?',
    choices: ['Reflexive jaw warmup / frustration', 'Calling nearby cats to hunt', 'Echolocation off window glass'],
    answerIndex: 0,
    fact: 'That rapid jaw flutter mimics the neck-bite reflex mixed with intense hunting excitement.',
  },
  {
    id: 'boxes_temp',
    prompt: 'Besides hiding, why do cardboard boxes feel so good to cats physically?',
    choices: ['Cats prefer ~30–36°C warmth', 'Corrugation massages sore joints', 'Kraft paper blocks high-pitched sound'],
    answerIndex: 0,
    fact: 'A cat’s thermoneutral comfort zone is ~30–36°C — insulating cardboard saves body heat!',
  },
  {
    id: 'meow_humans',
    prompt: 'In feral cat colonies, how often do adult cats meow at one another?',
    choices: ['Almost never — meows are for humans', 'Constantly to coordinate hunts', 'Only at night to mark borders'],
    answerIndex: 0,
    fact: 'Kittens meow for their mother, while adult cats kept meowing specifically to talk to people.',
  },
  {
    id: 'allogrooming',
    prompt: 'In a multi-cat home, which cat usually initiates social licking (“allogrooming”)?',
    choices: ['The higher-status or calmer cat', 'Always the youngest cat', 'Whichever cat ate most recently'],
    answerIndex: 0,
    fact: 'Allogrooming reinforces group scent and is often started by the more confident cat.',
  },
  {
    id: 'zoomies',
    prompt: 'What is the real veterinary nickname for sudden cat “zoomies”?',
    choices: ['Frenetic Random Activity Periods', 'Feline Nocturnal Adrenaline Surges', 'Predatory Motor Discharge Cycles'],
    answerIndex: 0,
    fact: 'Vets call zoomies FRAPs — Frenetic Random Activity Periods!',
  },
  {
    id: 'airplane_ears',
    prompt: 'Sideways “airplane ears” differ from flat pinned-back ears because sideways ears usually mean…',
    choices: ['Overstimulated or conflicted', 'Playful pounce readiness', 'Deep contentment while purring'],
    answerIndex: 0,
    fact: 'Sideways ears show sensory overload or unease, while pinned-flat ears signal fear or defense.',
  },
  {
    id: 'cover_food',
    prompt: 'Why do well-fed indoor cats sometimes paw at the floor around their food dish?',
    choices: ['Instinct to cache food from rivals', 'Wiping food scent off paw pads', 'Marking the bowl as empty'],
    answerIndex: 0,
    fact: 'Small wild cats bury leftover prey so larger predators cannot track their scent.',
  },
  {
    id: 'purr_frequency',
    prompt: 'At roughly what vibration frequency (Hz) does a domestic cat’s purr resonate?',
    choices: ['25 to 150 Hz', '200 to 400 Hz', '5 to 15 Hz'],
    answerIndex: 0,
    fact: 'Cat purrs hum at 25–150 Hz — frequencies studied for promoting bone density and tissue repair!',
  },
  {
    id: 'pupil_slits',
    prompt: 'Why do domestic cats have vertical slit pupils while lions and tigers have round ones?',
    choices: ['Low-to-the-ground ambush depth', 'Better color vision in dim light', 'Wider peripheral motion tracking'],
    answerIndex: 0,
    fact: 'Short ambush hunters use vertical slits to judge exact pounce distance close to the ground.',
  },
  {
    id: 'sleep_dreaming',
    prompt: 'When a sleeping cat’s whiskers and paws twitch, which sleep stage is it in?',
    choices: ['REM dream sleep', 'Light slow-wave dozing', 'Half-awake alert rest'],
    answerIndex: 0,
    fact: 'About a quarter of cat sleep is active REM sleep where they dream of stalking and pouncing.',
  },
  {
    id: 'scent_flehmen',
    prompt: 'Why does a cat sometimes freeze with its mouth slightly open after sniffing something?',
    choices: ['Analyzing scents with a roof-mouth organ', 'Cooling its nasal passages', 'Clearing dust from its whiskers'],
    answerIndex: 0,
    fact: 'Called the Flehmen response, it channels scents to Jacobson’s organ behind the front teeth!',
  },
  {
    id: 'mirror_test',
    prompt: 'How do adult cats usually react once they get used to mirrors?',
    choices: ['Ignore them — no scent or sound', 'Recognize themselves like apes', 'Treat the reflection as a rival'],
    answerIndex: 0,
    fact: 'Kittens may puff up at mirrors, but adult cats rely heavily on scent and soon ignore them.',
  },

  // ---------------------------------------------------------------------------
  // Cat Biology & Superpowers
  // ---------------------------------------------------------------------------
  {
    id: 'sweet_taste',
    prompt: 'Which basic taste receptor gene is non-functional in all felids?',
    choices: ['Sweet', 'Bitter', 'Sour'],
    answerIndex: 0,
    fact: 'Cats lack the Tas1r2 sweet receptor gene, though they have extra-sharp bitter receptors!',
  },
  {
    id: 'bitter_taste',
    prompt: 'Cats have around 12 distinct bitter taste receptors mainly to…',
    choices: ['Detect spoiled meat & plant toxins', 'Balance high-salt prey diets', 'Stimulate saliva while grooming'],
    answerIndex: 0,
    fact: 'Sharp bitter sensitivity protects obligate carnivores from toxic plants and bad prey.',
  },
  {
    id: 'sleep_hours',
    prompt: 'Roughly what fraction of an adult cat’s day is spent sleeping or dozing?',
    choices: ['12–16 hours (~two-thirds)', '8–10 hours (~one-third)', '18–21 hours (~four-fifths)'],
    answerIndex: 0,
    fact: 'Adult cats average 12–16 hours of sleep daily (mostly light “catnaps” ready to spring awake).',
  },
  {
    id: 'nose_print',
    prompt: 'Which physical feature on a cat is unique enough to identify individuals like a fingerprint?',
    choices: ['Nose pad ridge pattern', 'Forehead tabby “M” lines', 'Whisker follicle count'],
    answerIndex: 0,
    fact: 'Every cat’s nasal planum has a completely unique pattern of tiny ridges and bumps.',
  },
  {
    id: 'whiskers_count',
    prompt: 'How many muzzle whiskers does a typical cat have, and how are they arranged?',
    choices: ['About 24 (12 symmetrical per side)', 'About 16 (8 per side)', 'About 36 (18 per side)'],
    answerIndex: 0,
    fact: 'Most cats have 12 whiskers on each cheek arranged in four neat horizontal rows.',
  },
  {
    id: 'whiskers_paws',
    prompt: 'Besides their face, where else do cats grow tactile “carpal” whiskers?',
    choices: ['Underside of their front wrists', 'Along their back ankles', 'Just behind their ear bases'],
    answerIndex: 0,
    fact: 'Wrist whiskers let cats feel whether caught prey is still moving right between their paws!',
  },
  {
    id: 'toe_count',
    prompt: 'How many toes does a standard (non-polydactyl) cat have?',
    choices: ['18 (5 front, 4 back)', '20 (5 on all four paws)', '16 (4 on all four paws)'],
    answerIndex: 0,
    fact: 'Cats have 5 toes on each front paw (including the dewclaw) and 4 on each hind paw.',
  },
  {
    id: 'polydactyl',
    prompt: 'Extra-toed “polydactyl” cats were famously nicknamed after which writer?',
    choices: ['Ernest Hemingway', 'Mark Twain', 'Charles Dickens'],
    answerIndex: 0,
    fact: 'Hemingway was gifted a six-toed cat named Snow White, whose descendants still live in Key West!',
  },
  {
    id: 'jump_height',
    prompt: 'In a single standing leap, how high can an athletic adult cat jump?',
    choices: ['5 to 6× its body length', '3× its body length', '8 to 9× its body length'],
    answerIndex: 0,
    fact: 'Fast-twitch hind leg muscles launch cats up to ~2.4 meters (5–6× their length) from a standstill.',
  },
  {
    id: 'close_focus',
    prompt: 'Why do cats rely on whiskers to grab a treat right in front of their nose?',
    choices: ['They are farsighted under ~25 cm', 'Their muzzle blocks binocular overlap', 'Bright indoor light blurs close edges'],
    answerIndex: 0,
    fact: 'Large cat eyes gather dim light brilliantly but cannot focus sharply closer than ~25–30 cm!',
  },
  {
    id: 'ear_muscles',
    prompt: 'How many muscles control each outer ear of a cat (compared to 6 in humans)?',
    choices: ['32 muscles', '18 muscles', '24 muscles'],
    answerIndex: 0,
    fact: '32 muscles per ear let cats swivel each pinna 180° independently to triangulate tiny rustles.',
  },
  {
    id: 'hearing_range',
    prompt: 'Cats can hear ultrasonic mouse squeaks up to roughly what frequency?',
    choices: ['~64 kHz (3× human range)', '~32 kHz (1.5× human range)', '~100 kHz (like bats)'],
    answerIndex: 0,
    fact: 'Humans top out around 20 kHz, dogs around 45 kHz, and cats hear all the way up to ~64 kHz!',
  },
  {
    id: 'sandpaper_tongue',
    prompt: 'A cat’s tongue hooks (papillae) are hollow scoops that also help…',
    choices: ['Wick saliva to the skin for cooling', 'Scrape plaque off back molars', 'Filter loose grit from water'],
    answerIndex: 0,
    fact: 'High-speed cameras showed each U-shaped spine holds saliva to cool a cat’s skin under thick fur!',
  },
  {
    id: 'collarbone',
    prompt: 'Why can a cat fit its body through almost any opening its head clears?',
    choices: ['Clavicles float in muscle, not bone', 'Cartilage ribs compress by half', 'Ball-and-socket shoulder blades'],
    answerIndex: 0,
    fact: 'Free-floating collarbones let a cat’s shoulders narrow down to the width of its skull.',
  },
  {
    id: 'sweat_glands',
    prompt: 'Where are a cat’s functional eccrine sweat glands located?',
    choices: ['Paw pads, lips & chin', 'Inner ears & belly', 'Along the spine'],
    answerIndex: 0,
    fact: 'Sweat glands sit mainly on hairless paw pads — nervous cats at the vet leave damp paw prints!',
  },
  {
    id: 'walk_style',
    prompt: 'Cats, camels, and giraffes share a rare “pacing” gait, meaning they…',
    choices: ['Move both right legs, then both left', 'Always land hind paws before front', 'Lift three paws off the ground at once'],
    answerIndex: 0,
    fact: 'Cats move both legs on one side together AND step hind paws directly into front paw prints.',
  },
  {
    id: 'orange_cats_gender',
    prompt: 'Roughly what percentage of orange tabby cats are male?',
    choices: ['Around 80%', 'Around 65%', 'Nearly 95%'],
    answerIndex: 0,
    fact: 'Female ginger cats need two X-linked orange genes, while males only need one — making ~80% boys!',
  },
  {
    id: 'calico_gender',
    prompt: 'Why are almost all calico and tortoiseshell cats female?',
    choices: ['Orange + black fur requires two X chromosomes', 'Male kittens shed black patches early', 'The white-spotting gene is female-linked'],
    answerIndex: 0,
    fact: 'Only ~1 in 3,000 calicos is male (carrying an extra XXY chromosome pair).',
  },
  {
    id: 'catnip_response',
    prompt: 'What share of adult cats carry the hereditary sensitivity to catnip?',
    choices: ['About 65–70% of cats', 'About 90–95% of cats', 'About 40% of cats'],
    answerIndex: 0,
    fact: 'Roughly 1 in 3 cats ignores catnip completely — though many non-responders love silvervine!',
  },
  {
    id: 'kitten_eyes',
    prompt: 'Around what age do a kitten’s baby-blue eyes begin shifting to their adult color?',
    choices: ['6 to 7 weeks old', '2 weeks old (right after opening)', '4 to 5 months old'],
    answerIndex: 0,
    fact: 'Melanin production kicks in around 6–7 weeks, turning blue kitten eyes green, copper, or gold.',
  },
  {
    id: 'heart_rate',
    prompt: 'What is a healthy resting heart rate for an adult indoor cat?',
    choices: ['140 to 220 beats/min', '70 to 100 beats/min', '260 to 320 beats/min'],
    answerIndex: 0,
    fact: 'A resting cat’s heart beats roughly twice as fast as a human’s!',
  },
  {
    id: 'spine_vertebrae',
    prompt: 'Excluding the tail, cats have ~30 spinal vertebrae (humans have 24), giving them…',
    choices: ['180° mid-air spine rotation', 'Stronger upright sitting posture', 'Shock absorption only in the neck'],
    answerIndex: 0,
    fact: 'Extra cushioned vertebrae power the famous “righting reflex” so cats twist paws-down mid-air.',
  },

  // ---------------------------------------------------------------------------
  // Cat Care, Nutrition & Household Safety
  // ---------------------------------------------------------------------------
  {
    id: 'taurine',
    prompt: 'Which essential amino acid must cats get from meat to protect heart & eye health?',
    choices: ['Taurine', 'Lysine', 'Tryptophan'],
    answerIndex: 0,
    fact: 'Unlike dogs or humans, cats cannot synthesize enough taurine on their own.',
  },
  {
    id: 'water_near_food',
    prompt: 'Why do many cats drink more when their water fountain is placed away from their food?',
    choices: ['Wild instinct avoids water near prey', 'Food smell masks water’s minerals', 'Whiskers dislike humid steam'],
    answerIndex: 0,
    fact: 'Wild cats avoid water right beside a carcass to dodge contamination — spacing bowls boosts drinking!',
  },
  {
    id: 'cows_milk',
    prompt: 'Why does regular cow’s milk upset most adult cats’ stomachs?',
    choices: ['Lactase enzyme drops after weaning', 'Milk protein curdles in cat saliva', 'High calcium slows cat digestion'],
    answerIndex: 0,
    fact: 'Once weaned from kittenhood, most cats stop producing enough lactase to digest lactose.',
  },
  {
    id: 'unsafe_flowers',
    prompt: 'Which houseplant or bouquet flower can cause acute kidney failure in cats from tiny pollen?',
    choices: ['True lilies (Lilium)', 'Moth orchids (Phalaenopsis)', 'African violets'],
    answerIndex: 0,
    fact: 'Orchids and African violets are non-toxic, whereas even licking lily pollen off fur is an emergency!',
  },
  {
    id: 'unsafe_seasoning',
    prompt: 'Why are onion, garlic, and chives (even powdered in broth) toxic to cats?',
    choices: ['They damage red blood cells', 'They block taurine absorption', 'They spike blood sugar dangerously'],
    answerIndex: 0,
    fact: 'Allium plants cause oxidative damage to feline red blood cells even in small concentrated doses.',
  },
  {
    id: 'whisker_stress',
    prompt: 'Why will a hungry cat sometimes eat only the center of a bowl and leave the edges?',
    choices: ['Bowl walls press sensitive whiskers', 'Edges dry out too fast for scent', 'Shadows hide kibble around rims'],
    answerIndex: 0,
    fact: 'Wide, shallow dishes prevent “whisker stress” from repetitive brushing against steep sides.',
  },
  {
    id: 'scratching_claws',
    prompt: 'What actually comes off when you find a hollow “claw” beside a scratching post?',
    choices: ['Just the shed outer nail sheath', 'A broken claw tip regrowth', 'Dried keratin from paw pads'],
    answerIndex: 0,
    fact: 'Cat claws grow in layers like onions — scratching peels off the worn outer husk to reveal a sharp tip.',
  },
  {
    id: 'hunt_eat_sleep',
    prompt: 'Which play-and-meal order best prevents boredom and nighttime zoomies?',
    choices: ['Active play first, then a meal', 'Meal first, then active play', 'Meal, nap, then late-night play'],
    answerIndex: 0,
    fact: 'Playing right before dinner completes the natural Stalk → Catch → Eat → Groom → Sleep cycle!',
  },
  {
    id: 'crepuscular',
    prompt: 'Cats are “crepuscular” rather than nocturnal, meaning their natural energy peaks at…',
    choices: ['Dawn and dusk twilight', 'Midnight to 3 a.m.', 'Late morning sunbeams'],
    answerIndex: 0,
    fact: 'Twilight matches when both daytime songbirds and nighttime rodents are out and moving.',
  },

  // ---------------------------------------------------------------------------
  // Oli & Ravioli Lore
  // ---------------------------------------------------------------------------
  {
    id: 'oli_city',
    prompt: 'Whose real sunrise, sunset, and rain weather powers Oli’s window and balcony?',
    choices: ['Luxembourg City', 'Brussels', 'Strasbourg'],
    answerIndex: 0,
    fact: 'Oli’s apartment tracks live daylight, golden hour, rain, and snow in Luxembourg City!',
  },
  {
    id: 'oli_treat_limit',
    prompt: 'How many treats in 15 minutes give Oli a tummy ache — and what soothes it?',
    choices: ['More than 3 · brush or belly rub', 'More than 2 · fresh fountain water', 'More than 4 · a quick nap'],
    answerIndex: 0,
    fact: 'Keep treats to 3 per 15 minutes — gentle brushing or belly rubs soothe an upset tummy!',
  },
  {
    id: 'oli_churu_points',
    prompt: 'How many Churu points build 1 tube, and what is the daily earning cap?',
    choices: ['3 points/tube · max 3 tubes/day', '5 points/tube · max 2 tubes/day', '2 points/tube · max 4 tubes/day'],
    answerIndex: 0,
    fact: 'Every 3 Churu points from cravings or 3/3 minigames fills 1 tube (up to 3 tubes per day).',
  },
  {
    id: 'oli_litter_cadence',
    prompt: 'How often does Oli’s corner litter box need scooping after meals?',
    choices: ['Every 2 meals', 'Every 3 meals', 'After every single meal'],
    answerIndex: 0,
    fact: 'Oli visits his enclosed corner litter box every 2 meals — tap it directly for +15 Clean!',
  },
  {
    id: 'oli_life_stages',
    prompt: 'How many healthy days does it take to grow from Newborn to Teen to Forever Adult?',
    choices: ['3d Newborn → 6d Kitten → 9d Teen', '2d Newborn → 4d Kitten → 7d Teen', '5d Newborn → 7d Kitten → 10d Teen'],
    answerIndex: 0,
    fact: 'After 18 healthy days across Newborn (3d), Kitten (6d), and Teen (9d), Oli stays Adult forever!',
  },
  {
    id: 'oli_nap_wake',
    prompt: 'At what Energy level does Oli auto-nap, and what is the earliest you can wake him?',
    choices: ['Auto-naps below 5 · wake at 20+', 'Auto-naps below 10 · wake at 30+', 'Auto-naps at 0 · wake at 25+'],
    answerIndex: 0,
    fact: 'Oli curls up automatically below 5 Energy, can wake early at 20+, and wakes naturally at 100!',
  },
];

const LS_TRIVIA_SEEN = 'ravioli:v1:trivia_seen';

export function loadSeenTriviaIds(): string[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LS_TRIVIA_SEEN);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((id): id is string => typeof id === 'string');
  } catch {
    return [];
  }
}

export function saveSeenTriviaIds(ids: string[]): void {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return;
    window.localStorage.setItem(LS_TRIVIA_SEEN, JSON.stringify(ids));
  } catch {
    // ignore storage errors
  }
}

function shuffleWithRng<T>(items: readonly T[], rng: () => number): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

/**
 * Shuffles a question's 3 choices so players cannot memorize slot positions.
 */
export function prepareTriviaQuestion(
  q: TriviaQuestion,
  rng: () => number = Math.random,
): PreparedTriviaQuestion {
  const indexed = q.choices.map((text, idx) => ({ text, isAnswer: idx === q.answerIndex }));
  const shuffled = shuffleWithRng(indexed, rng);
  const answerIndex = shuffled.findIndex((item) => item.isAnswer) as 0 | 1 | 2;
  return {
    id: q.id,
    prompt: q.prompt,
    choices: [shuffled[0].text, shuffled[1].text, shuffled[2].text],
    answerIndex,
    fact: q.fact,
  };
}

/**
 * Picks `count` fresh trivia questions, avoiding recently seen IDs until the deck is exhausted.
 */
export function pickTriviaQuestions(
  count: number,
  seenIds: readonly string[] = [],
  rng: () => number = Math.random,
): { questions: PreparedTriviaQuestion[]; nextSeenIds: string[] } {
  const seenSet = new Set(seenIds);
  const unseen = CAT_TRIVIA_QUESTIONS.filter((q) => !seenSet.has(q.id));

  let chosen: TriviaQuestion[];
  let resetDeck = false;

  if (unseen.length >= count) {
    chosen = shuffleWithRng(unseen, rng).slice(0, count);
  } else {
    // Use remaining unseen first, then start a fresh cycle from the rest without duplicating this batch
    const firstPart = shuffleWithRng(unseen, rng);
    const chosenIds = new Set(firstPart.map((q) => q.id));
    const refillPool = CAT_TRIVIA_QUESTIONS.filter((q) => !chosenIds.has(q.id));
    const needed = Math.max(0, count - firstPart.length);
    chosen = [...firstPart, ...shuffleWithRng(refillPool, rng).slice(0, needed)];
    resetDeck = true;
  }

  const nextSeenIds = resetDeck
    ? chosen.map((q) => q.id)
    : [...seenIds, ...chosen.map((q) => q.id)];

  return {
    questions: chosen.map((q) => prepareTriviaQuestion(q, rng)),
    nextSeenIds,
  };
}
