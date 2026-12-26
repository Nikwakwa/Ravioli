export interface ReleaseEntry {
  version: `v${number}.${number}.${number}`;
  date: string;
  title: string;
  changes: string[];
}

export const CHANGELOG: ReleaseEntry[] = [
  {
    version: 'v1.8.5',
    date: '2026-12-26',
    title: 'Shop Previews 👀',
    changes: [
      'Tap any Closet outfit you can afford to try it on Oli before buying.',
      'Preview unlocked Room Decor items right in the Living Room or Balcony before spending Churus.',
    ],
  },
  {
    version: 'v1.8.4',
    date: '2026-12-24',
    title: 'Windowsill & Bubble Polish 🪟',
    changes: [
      'Oli and his speech bubbles now stay clearly visible below the top bar on the windowsill.',
      'Aligned floating bubbles above baby Oli’s head and tidied small-screen cards.',
    ],
  },
  {
    version: 'v1.8.3',
    date: '2026-12-23',
    title: 'Tidier Menu 🧹',
    changes: [
      'Removed the feedback card from the Menu.',
    ],
  },
  {
    version: 'v1.8.2',
    date: '2026-12-23',
    title: 'Christmas Polish 🎄',
    changes: [
      'Fairy String Lights now glow along the windowsill, no longer hidden behind the top bar.',
      'Oli’s growth stage is no longer cut off on smaller phones.',
      'iPhone players now see how to add Oli to the Home Screen before starting.',
    ],
  },
  {
    version: 'v1.8.1',
    date: '2026-12-12',
    title: 'Snappier Taps & Clearer Fountain 💧',
    changes: [
      'Furballs and messes now only appear on clear floor spots, never in front of the water fountain or other tapable items.',
      'Removed the wait between taps so you can scoop, refill water, and care for Oli back-to-back right away.',
    ],
  },
  {
    version: 'v1.8.0',
    date: '2026-12-07',
    title: 'Daily Moods & Nap Dreams 💭😴',
    changes: [
      'Oli now wakes up with a fresh Daily Mood (like Extra Cuddly, Snack Hunter, or Sleepy Loaf) — match what he’s into for +4 bonus Joy.',
      'Dream bubbles now float up while Oli naps — tap one to watch his paws twitch or hear him purr in his sleep (+3 Joy).',
    ],
  },
  {
    version: 'v1.7.8',
    date: '2026-12-05',
    title: 'Polish & Fixes 🧹',
    changes: [
      'Surprise moments now pop up on their own again while you hang out in the living room.',
      'Fixed badge farming, a Vacation streak bug, and the craving timer showing an extra minute.',
      'Cleaner top bar and shop cards on small phones, plus clearer alerts and hints.',
    ],
  },
  {
    version: 'v1.7.7',
    date: '2026-12-05',
    title: 'Small Fixes & Polish ✨',
    changes: [
      'Minor under-the-hood improvements and small UI fixes.',
    ],
  },
  {
    version: 'v1.7.6',
    date: '2026-12-04',
    title: 'Balanced Minigames ⚖️',
    changes: [
      'Dialed back Active minigame speeds and widened catch zones slightly so 3/3 feels crisp and fair on mobile.',
      'Smoothed out Brain minigames: 4th box only in Round 3 of Box Shuffle, 4 → 5 → 6 Paw Pattern steps, more time & flips in Snack Match, and 12s on Cat Trivia.',
    ],
  },
  {
    version: 'v1.7.5',
    date: '2026-12-04',
    title: 'Spicier Minigames 🎯',
    changes: [
      'Tightened Active minigames: smaller shifting pounce zones, faster spins and laser jukes, plus instant-fail decoy mice in Peek-a-Boo.',
      'Ramped up Brain minigames: 4-box fast shuffles, 4 → 5 → 7 Paw Pattern steps, and 3 → 4 → 6 Snack Match pairs with limited wrong flips.',
      'Rewrote Cat Trivia with realistic choices and a 10s timer so 3/3 takes real cat smarts.',
    ],
  },
  {
    version: 'v1.7.4',
    date: '2026-12-04',
    title: 'Seasonal Decor & Coffee Table Cleanup 🎄',
    changes: [
      'Seasonal Room Decor items (Christmas tree, pumpkins, spring tulips) are now only available and displayed during their real season.',
      'Seasonal props no longer appear on the coffee table on their own — unlock them in the Room Decor shop.',
      'Removed the coffee-table knock-over surprise.',
    ],
  },
  {
    version: 'v1.7.3',
    date: '2026-12-03',
    title: 'Android Push Reconnect & Status 🔔',
    changes: [
      'Automatically replaces expired Android push connections so phones that dropped off start getting alerts again.',
      'Added a live connection indicator in Menu → Alerts to confirm your phone is linked for closed-app alerts.',
      'Added a 5-second Closed-App Test button so you can lock your phone and verify lock-screen banners.',
    ],
  },
  {
    version: 'v1.7.2',
    date: '2026-12-02',
    title: 'Android Closed-App Alerts 🔔',
    changes: [
      'Fixed a bug where overlapping syncs accidentally cancelled your Android push connection.',
      'Added on-device background checks for Android so care alerts still arrive even when server checks are delayed.',
    ],
  },
  {
    version: 'v1.7.1',
    date: '2026-11-30',
    title: 'Notification Fixes 🔔',
    changes: [
      'Fixed background alerts stopping after app updates or expired phone push subscriptions.',
      'Care actions now save to background alerts right away even if you close the app immediately.',
    ],
  },
  {
    version: 'v1.7.0',
    date: '2026-11-28',
    title: 'Cozy Room Customization 🪴✨',
    changes: [
      'Added the 🪴 Room Decor shop: spend Churus to swap living room rugs, drape fairy string lights, add silly stickers to Oli’s box, and plant lavender or cat grass on the balcony.',
      'Seasonal table decor (Cozy Pumpkins, Spring Tulip Vase, and Mini Christmas Tree) can now be unlocked and displayed year-round.',
    ],
  },
  {
    version: 'v1.6.0',
    date: '2026-11-27',
    title: 'Seasonal Weather & Outfits ❄️☔',
    changes: [
      'Added winter snowfall on cold or snowy days and floating spring blossoms outside the window and balcony.',
      'The apartment now gets subtle festive props automatically: little pumpkins in October and a cozy mini tree with warm twinkling lights in December.',
      'Added two new cozy Closet outfits: the Knit Beanie and Yellow Raincoat.',
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-11-27',
    title: 'Surprise Moments & Petting Spots 😼🐾',
    changes: [
      'Added Surprise Cat Moments in the Living Room: catch Oli peeking out of his box, zooming across the rug, or nudging items off the coffee table.',
      'Petting different spots on Oli now gives unique reactions: chin purrs, nose-boop sneezes, big back stretches, and playful belly paw traps.',
    ],
  },
  {
    version: 'v1.4.4',
    date: '2026-11-25',
    title: 'Reliable Care Alerts 🔔',
    changes: [
      'Fixed notifications turning off after a game reset and automatically re-enable alerts when your browser already allows them.',
      'Rebuilt background push delivery and immediate sync when closing the app so low-need and wake-up alerts arrive reliably.',
    ],
  },
  {
    version: 'v1.4.3',
    date: '2026-11-24',
    title: 'Polish & Bug Fixes ✨',
    changes: [
      'Smoother Oli animations with hearts and sparkles appearing right where he sits, plus dark styling for Nap Mode at night.',
      'Fixed Daily Quest streak previews, minigame skip rewards, overlapping floor messes, and balcony visitor recovery after switching tabs.',
      'Hardened save validation and background push notification security.',
    ],
  },
  {
    version: 'v1.4.2',
    date: '2026-11-22',
    title: 'Daily Quests Stage Fix 📋',
    changes: [
      'Fixed Daily Quests so Newborn Oli never gets locked challenges like Brain games, and automatically swaps any locked quest already on today’s list.',
    ],
  },
  {
    version: 'v1.4.1',
    date: '2026-11-22',
    title: 'Calmer Balcony Visitors 🦋',
    changes: [
      'Fixed butterfly and moth wings so they hinge cleanly at the body with a smooth flap-and-glide rhythm.',
      'Slowed down balcony visits so birds and butterflies drop by occasionally instead of back-to-back.',
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-11-22',
    title: 'Balcony Visitors & Daily Quests 🕊️📋',
    changes: [
      'Pigeons, robins, doves, butterflies, and evening moths now visit the balcony — tap one to watch Oli wiggle and pounce.',
      'Added Daily Quests (📋): finish 3 quick daily goals to claim bonus Churus and grow your Care Streak.',
    ],
  },
  {
    version: 'v1.3.5',
    date: '2026-11-22',
    title: 'Peek-a-Boo Tweak 🙈',
    changes: [
      'Peek-a-Boo now requires 3 boops in every round.',
    ],
  },
  {
    version: 'v1.3.4',
    date: '2026-11-22',
    title: 'How to Play Intros ❓',
    changes: [
      'Each minigame now opens with a quick, skippable How to Play card on your first try before the timer starts.',
      'Tap the ? button anytime during a game if you want to double-check the rules.',
    ],
  },
  {
    version: 'v1.3.3',
    date: '2026-11-22',
    title: 'Snappier Peek-a-Boo & Paw Pattern 🐾',
    changes: [
      'Moved Peek-a-Boo into Active (replacing Red Ball) and cranked up the challenge with 6 hiding spots, faster multi-boop rounds, and decoy toy mice.',
      'Added Paw Pattern as the 4th Brain game — watch Oli tap the pillows and repeat the sequence back.',
    ],
  },
  {
    version: 'v1.3.2',
    date: '2026-11-22',
    title: 'Tidier Care Tab 🛏️',
    changes: [
      'Removed Calming Mist.',
      'Nap Mode moved into Care, so the Rest tab is gone.',
      'Chin scratches now leave Oli zen and relaxed for a few minutes.',
    ],
  },
  {
    version: 'v1.3.1',
    date: '2026-11-22',
    title: 'Happier Oli Icon 😊',
    changes: [
      'The app icon now shows Oli smiling with rosy cheeks instead of looking sad.',
    ],
  },
  {
    version: 'v1.3.0',
    date: '2026-11-22',
    title: 'Brain Games & Newborn Play 🧠',
    changes: [
      'Split Play into two tidy tabs: Active (4 reflex games) and Brain (4 new cozy, puzzle, and trivia games).',
      'Newborn Oli can now play Peek-a-Boo from day one, with Box Shuffle, Snack Match, and Cat Trivia unlocking as he grows.',
      'Cat Trivia includes 54 cat and Oli questions that cycle without repeating back-to-back.',
    ],
  },
  {
    version: 'v1.2.4',
    date: '2026-11-20',
    title: 'Warm Amber Baby Eyes 🧡',
    changes: [
      'Newborn and kitten Oli now have his warm amber eyes instead of pale blue.',
    ],
  },
  {
    version: 'v1.2.3',
    date: '2026-11-20',
    title: 'Clearer Menu Dot ✨',
    changes: [
      'Closing a badge celebration pop-up now clears the Menu dot so it never lingers after you already saw it.',
      'Unseen badges are pinned to the top of the Badges tab with a bright ✨ NEW tag.',
      'Tapping Menu when an update dot is showing now jumps straight to the Updates tab.',
    ],
  },
  {
    version: 'v1.2.2',
    date: '2026-11-20',
    title: 'Clean Room Taps ✨',
    changes: [
      'Removed the black focus bars that appeared when tapping Oli or spots in the living room.',
    ],
  },
  {
    version: 'v1.2.1',
    date: '2026-11-19',
    title: 'Polish, Stability & Alerts Fix 🛠️',
    changes: [
      'Fixed background push alerts so they send reliably and match Oli’s current life stage.',
      'Fixed badge progress tracking, minigame double-taps, and Oli moving off his spot when refusing an action.',
      'Made pop-ups scroll smoothly on smaller phones and kept push alerts connected across app updates.',
    ],
  },
  {
    version: 'v1.2.0',
    date: '2026-11-19',
    title: 'Growing Up: Baby to Adult Oli 🍼',
    changes: [
      'New games start Oli as a Newborn kitten and raise him through Kitten and Teen into Adult Oli forever (he never dies of old age).',
      'Newborns drink warm Kitten Milk and nap, with meals and minigames unlocking as he grows.',
      'Track growth with a live progress bar and confetti celebration pop-ups at each new stage (existing Olis stay Adult).',
    ],
  },
  {
    version: 'v1.1.2',
    date: '2026-11-15',
    title: 'Background Alerts Fix 🔔',
    changes: [
      'Devices with alerts already turned on now connect to background push automatically.',
      'Opening the app after time away no longer spams all missed notifications at once.',
    ],
  },
  {
    version: 'v1.1.1',
    date: '2026-11-13',
    title: 'Clean Fortune Cookie Slip 🥠',
    changes: [
      'Removed keyword tags from the fortune slip to keep the focus on the message.',
    ],
  },
  {
    version: 'v1.1.0',
    date: '2026-11-11',
    title: 'Celebration Animation & Badges Polish 🏆',
    changes: [
      'Big animated celebration pop-up whenever you unlock or level up a badge.',
      'Notification dot on the Menu button when you have a new badge to check out.',
      'Simplified naming: discovery badges are now simply called Badges.',
    ],
  },
  {
    version: 'v1.0.0',
    date: '2026-11-11',
    title: 'Welcome to Ravioli v1.0! 🐾',
    changes: [
      'New welcome screen to introduce Oli to first-time caretakers.',
      'Personalized caretaker name with easy editing in the menu.',
      'Beta feedback and quick game reset buttons to make testing easy.',
    ],
  },
  {
    version: 'v0.26.0',
    date: '2026-11-11',
    title: 'Tiered Medals & Closet Polish 🥇',
    changes: [
      'Badges now have Bronze, Silver, and Gold tiers with rewards at each level.',
      'Track your progress toward next tiers and view earned medals on the Trophy Shelf.',
      'Removed duplicate cookie banner from the closet to keep it focused on outfits.',
    ],
  },
  {
    version: 'v0.25.0',
    date: '2026-11-11',
    title: 'Secret Discovery Badges 🏆',
    changes: [
      'Unlock 12 secret badges by discovering Oli’s quirky habits and routines.',
      'Earn +1 Churu tube each time you unlock a new badge.',
      'Check out your collection and hints on the new Trophy Shelf in the Menu.',
    ],
  },
  {
    version: 'v0.24.0',
    date: '2026-11-11',
    title: 'Daily Fortune Cookie 🥠',
    changes: [
      'Unlock Oli’s Daily Fortune Cookie in the closet shop for 5 Churus.',
      'Crack open a fresh cat fortune and cute thought every morning.',
      'Tap the cookie icon on the screen anytime to re-read today’s fortune.',
    ],
  },
  {
    version: 'v0.23.0',
    date: '2026-11-11',
    title: 'Closet Shop & Fancy Suit 🤵',
    changes: [
      'Closet items are now bought with Churus (what you already had stays yours).',
      'New Fancy Suit: the priciest item at 20 Churus.',
      'Nicer sounds for scooping the litter box and sweeping fur.',
    ],
  },
  {
    version: 'v0.22.1',
    date: '2026-11-10',
    title: 'Quieter Balcony 🌿',
    changes: ['Removed the wind sound on the balcony.'],
  },
  {
    version: 'v0.22.0',
    date: '2026-11-10',
    title: 'Oli’s Closet 🎀',
    changes: [
      'Oli has a closet: tap the hanger to dress him up.',
      'Bowtie is free. Earn Churus to unlock 4 more accessories.',
      'Accessories show in every room and pose.',
    ],
  },
  {
    version: 'v0.21.0',
    date: '2026-11-10',
    title: 'Purrs, Chirps & Cozy Sounds 🐾🔊',
    changes: [
      'Oli now purrs when petted and chirps when he moves or wants something.',
      'Eating, drinking, brushing and the balcony wind all have gentle sounds.',
      'New sound button next to Menu mutes everything in one tap.',
    ],
  },
  {
    version: 'v0.20.8',
    date: '2026-11-10',
    title: 'Daytime Naps Stay Sunny ☀️😴',
    changes: [
      'Daytime naps no longer turn the screen dark: the light follows the real clock.',
      'At night the whole balcony goes dark now, not just the sky.',
    ],
  },
  {
    version: 'v0.20.7',
    date: '2026-11-09',
    title: 'Weather & Bug Fixes 🌦️',
    changes: [
      'Live Luxembourg weather and sunset now actually work in the app.',
      'One tap on Oli now counts as one pet (no more double Joy).',
      'Skip no longer erases a finished minigame score.',
    ],
  },
  {
    version: 'v0.20.6',
    date: '2026-11-09',
    title: 'Security & Stability Hardening 🛡️',
    changes: [
      'Hardened app security policy against plugin and injection risks.',
      'Added timeout protection to prevent hanging network requests.',
      'Protected solar and weather calculations against corrupted timestamps.',
    ],
  },
  {
    version: 'v0.20.5',
    date: '2026-11-09',
    title: 'UX & Design Polish 🌟',
    changes: [
      'Connected live weather permissions so rain sync works in all browsers.',
      'Balanced menu tabs so all 4 buttons fill the bar evenly.',
      'Improved nighttime contrast and low-need alert animations.',
    ],
  },
  {
    version: 'v0.20.4',
    date: '2026-11-09',
    title: 'Clean & Simple Updates 📝',
    changes: [
      'Shortened all update notes so they are quick and easy to read.',
    ],
  },
  {
    version: 'v0.20.3',
    date: '2026-11-09',
    title: 'Automatic Sunlight & Sunset 🌅',
    changes: [
      'Room lighting now matches real sunrise and sunset in Luxembourg.',
      'Removed the Ambience menu to keep things simple.',
    ],
  },
  {
    version: 'v0.20.2',
    date: '2026-11-09',
    title: 'Automatic Weather 🌧️',
    changes: [
      'Rain on Oli’s window now matches the real weather in Luxembourg.',
      'Updates automatically whenever you open the app.',
    ],
  },
  {
    version: 'v0.20.1',
    date: '2026-11-09',
    title: 'Weather Sync 🌦️',
    changes: [
      'Added outside weather sync so rain on the window matches real weather.',
    ],
  },
  {
    version: 'v0.20.0',
    date: '2026-11-09',
    title: 'Real-Time Atmosphere & Rain 🌅🌧️',
    changes: [
      'The room and balcony now change lighting with the time of day.',
      'The windowsill lamp lights up at sunset and night.',
      'Added gentle rain on the window.',
    ],
  },
  {
    version: 'v0.19.2',
    date: '2026-11-08',
    title: 'Clean Room Animations 💧🐾',
    changes: [
      'Fixed bowls and toys reappearing after Oli moves to a new spot.',
      'The water fountain only bubbles faster while Oli is drinking.',
    ],
  },
  {
    version: 'v0.19.1',
    date: '2026-11-08',
    title: 'Room View Polish 🛋️',
    changes: [
      'Restored full-size room views across all phone screens.',
      'Oli is never hidden behind buttons on smaller screens.',
    ],
  },
  {
    version: 'v0.19.0',
    date: '2026-11-08',
    title: 'Churu Points & Calmer Cravings 🍬🐾',
    changes: [
      'Earn Churu tubes by completing cravings and minigames.',
      'Cravings now appear every 12–20 minutes instead of every 30 seconds.',
      'Cleaned up button layout on smaller phones.',
    ],
  },
  {
    version: 'v0.18.5',
    date: '2026-11-08',
    title: 'Smoother Petting 🐾🧹',
    changes: [
      'Petting Oli no longer triggers surprise messes.',
    ],
  },
  {
    version: 'v0.18.4',
    date: '2026-11-08',
    title: 'Cuter Balcony Poses 🐾💕',
    changes: [
      'Redrew Oli watching the street, with a happy turn when petted.',
      'Redrew the belly-up roll on the warm terrace tiles.',
      'Fixed furniture overlap on the balcony.',
    ],
  },
  {
    version: 'v0.18.3',
    date: '2026-11-07',
    title: 'Street Watch & Belly Rolls ☀️🐾',
    changes: [
      'Added street watching in the left balcony corner.',
      'Added a cozy belly-up roll on the sunny floor.',
    ],
  },
  {
    version: 'v0.18.2',
    date: '2026-11-07',
    title: 'Balcony 3D Perspective & Café Set 🌿🪑',
    changes: [
      'Matched balcony perspective to the living room.',
      'Added wooden bistro table and chairs with flower planters.',
    ],
  },
  {
    version: 'v0.18.1',
    date: '2026-11-07',
    title: 'Balcony Polish 🌿🐾',
    changes: [
      'Fixed Oli positioning so furniture never overlaps him.',
      'Cleaned up railing, planters, and floor tiles.',
    ],
  },
  {
    version: 'v0.18.0',
    date: '2026-11-07',
    title: 'New Room: The Balcony 🌿🌼',
    changes: [
      'Added the outdoor balcony with street views and bistro seating.',
      'Quick switch between Living Room and Balcony.',
      'New spots for Oli to explore outside.',
    ],
  },
  {
    version: 'v0.17.1',
    date: '2026-11-06',
    title: 'Red Ball Rally & Tail Spin Fix 🛋️🐾',
    changes: [
      'Redesigned Red Ball into a paw-sliding rally game.',
      'Fixed animation glitch in Tail Spin.',
    ],
  },
  {
    version: 'v0.17.0',
    date: '2026-11-06',
    title: 'New Minigames: Tail Spin & Red Ball 🌀🔴',
    changes: [
      'Added two new minigames: Tail Spin and Red Ball.',
      'Updated Play menu into a 2×2 game grid.',
    ],
  },
  {
    version: 'v0.16.17',
    date: '2026-11-06',
    title: 'Living Room Makeover 🛋️🌿',
    changes: [
      'Updated living room furniture and decor to match the real apartment.',
      'Added cat tree, bookcase, Roman blind, and windowsill lamp.',
    ],
  },
  {
    version: 'v0.16.15',
    date: '2026-11-06',
    title: 'Laser Zoomies Balance & Tap Limit 🔴🐾',
    changes: [
      'Added a 3-pounce limit per round to Laser Zoomies to prevent effortless tap spamming.',
      'Reduced Laser Zoomies round timer to 5 seconds for a snappy, exciting reflex challenge.',
      'Added a live Pounces Left counter so you can easily track your remaining attempts.',
    ],
  },
  {
    version: 'v0.16.14',
    date: '2026-11-06',
    title: 'Punchy & Human Text 📝✨',
    changes: [
      'Streamlined pop-ups, toast notices, and action refusals so they are quick and easy to read at a glance.',
      'Crisp, simplified care guide rules and minigame instructions.',
      'Shorter, clearer thought bubbles and alert labels.',
    ],
  },
  {
    version: 'v0.16.13',
    date: '2026-11-06',
    title: 'Full App Audit, Security & Polish 🛡️✨',
    changes: [
      'Protected emergency revival from old messes right after waking up.',
      'Aligned all care rules and Churu rewards across the app and menu.',
      'Strengthened app security and cleaned up unused code.',
    ],
  },
  {
    version: 'v0.16.12',
    date: '2026-11-05',
    title: 'Small-Screen Polish & Clearer Labels 📱✨',
    changes: [
      'Care buttons use compact icons matching top meters.',
      'Renamed hunger meter to Food so a full bar means full tummy.',
      'Craving bubbles stay neatly centered over Oli on all screen sizes.',
      'Tidier menu, alerts, and night-time text readability.',
    ],
  },
  {
    version: 'v0.16.11',
    date: '2026-11-05',
    title: 'Peaceful Sleep & Fluffy Fur Makeover 😴✨',
    changes: [
      'Peaceful Sleep: Oli will no longer shed fur, throw up, or dirty his litter box while he is sleeping.',
      'Fluffy Fur Makeover: Redesigned shed fur into a light, airy puff of cream and ginger fuzz so it clearly looks like soft cat hair.',
    ],
  },
  {
    version: 'v0.16.10',
    date: '2026-11-04',
    title: '10-Second Minigame Timers ⏱️🐾',
    changes: [
      'Extended the round countdown timer from 4 to 10 seconds for more relaxed, comfortable play.',
      'Adjusted the low-time warning so you still get a clear heads-up in the final 3 seconds.',
    ],
  },
  {
    version: 'v0.16.9',
    date: '2026-11-04',
    title: 'Laser Zoomies & Minigame Timers 🔴⏱️',
    changes: [
      'Rebuilt Laser Zoomies into an active chase where you tap a fast darting red dot across the rug.',
      'Added a 4-second countdown timer to each round so minigames stay quick, exciting, and snappy.',
      'Balanced Feather Pounce with a fair target zone that rewards good timing.',
    ],
  },
  {
    version: 'v0.16.8',
    date: '2026-11-03',
    title: 'Clean Room & Design Polish 🛋️✨',
    changes: [
      'Removed the extra plate next to the water fountain for a cleaner, modern look.',
      'Simplified update notes so they are quick, clear, and easy to read.',
      'Refined header buttons, touch targets, and menu navigation for a smoother feel.',
    ],
  },
  {
    version: 'v0.16.7',
    date: '2026-11-03',
    title: 'Main Screen Update Alerts 🚀',
    changes: [
      'New version alerts now appear right on the main screen for instant 1-tap reloading.',
      'Smart version check ensures you only get alerted for truly newer updates.',
      'Removed the extra spots menu so you can interact with Oli directly in the room.',
    ],
  },
  {
    version: 'v0.16.6',
    date: '2026-11-03',
    title: 'Airy Living Room & Menu Page 📖',
    changes: [
      'Removed the floating spot bar to give the living room more breathing room.',
      'Moved rules, vacation pause, and settings into a clean dedicated menu.',
      'Simplified the top header to keep the focus on Oli.',
    ],
  },
  {
    version: 'v0.16.5',
    date: '2026-11-02',
    title: 'Bolster Bed & Room Touch-Ups 🛋️',
    changes: [
      'Grounded Oli’s bolster bed flush onto the sofa cushion for natural perspective.',
      'Tidied up the coffee table and gave the corner litter box a symmetrical look.',
    ],
  },
  {
    version: 'v0.16.4',
    date: '2026-11-02',
    title: 'Vacation Protection & Faster Loading ✈️',
    changes: [
      'Paused stats safely freeze in time with zero surprise messes when returning.',
      'Faster game loading and smoother room roaming animations.',
    ],
  },
  {
    version: 'v0.16.3',
    date: '2026-11-01',
    title: 'Mobile Screen Polish 📱',
    changes: [
      'Ensured all room items and furniture stay comfortably in view on narrow phone screens.',
      'Added automated visual tests to guarantee clean layer ordering.',
    ],
  },
  {
    version: 'v0.16.2',
    date: '2026-11-01',
    title: 'Water Fountain Foreground 💧',
    changes: [
      'Brought the fresh water fountain to the front of the room with its glowing blue light.',
    ],
  },
  {
    version: 'v0.16.1',
    date: '2026-11-01',
    title: 'Cozy Nestling in Bed & Box 📦',
    changes: [
      'Oli now curls up naturally inside his bolster bed and peeks over his delivery box.',
      'Thought bubbles now point directly to the top of his head on all screen sizes.',
    ],
  },
  {
    version: 'v0.16.0',
    date: '2026-11-01',
    title: 'Room Roaming & Cozy Spots 🐾',
    changes: [
      'Oli can now lounge across the rug, sofa bed, cardboard box, and windowsill.',
      'Tap any spot or tap Oli directly to give him cuddles and hear unique purrs.',
    ],
  },
  {
    version: 'v0.15.2',
    date: '2026-11-01',
    title: 'Clear Churu Treat Rules 🍬',
    changes: [
      'Start with 1 Churu tube and collect up to 99 in your treat stash.',
      'Earn bonus Churus by fulfilling craving bubbles and acing minigames.',
    ],
  },
  {
    version: 'v0.15.0',
    date: '2026-11-01',
    title: 'Corner Litter Box & Fur Tumbleweeds 📦',
    changes: [
      'Added Oli’s modern enclosed corner litter box — tap it anytime to scoop.',
      'Shed fur tumbleweeds appear naturally on the rug to sweep up.',
    ],
  },
  {
    version: 'v0.14.0',
    date: '2026-10-31',
    title: 'Vacation Mode & 9 Lives ✈️🐾',
    changes: [
      'Pause the care clock anytime you travel or study to freeze Oli’s needs safely.',
      'Oli has 9 lives with emergency revival if left unattended for several days.',
    ],
  },
  {
    version: 'v0.13.0',
    date: '2026-10-31',
    title: 'Play Micro-Minigames 🎮',
    changes: [
      'Play Feather Pounce (timing reflexes) and Laser Zoomies (guess which paw).',
      'Score 3/3 for bonus Joy, confetti, and extra Churu treats!',
    ],
  },
  {
    version: 'v0.12.0',
    date: '2026-10-31',
    title: 'Craving Thought Bubbles 💭',
    changes: [
      'Oli periodically thinks of a snack, game, or cuddle he wants.',
      'Tap his craving before time runs out for double Joy and a free Churu tube.',
    ],
  },
  {
    version: 'v0.10.0',
    date: '2026-10-31',
    title: 'Direct Petting & Fullness Rules 🐾',
    changes: [
      'Tap Oli directly on the rug anytime for chin scratches (+12 Joy).',
      'Oli shakes his head when full and gets tummy aches if fed too many treats.',
    ],
  },
  {
    version: 'v0.9.0',
    date: '2026-10-31',
    title: 'Smart Care Notifications 🔔',
    changes: [
      'Choose which alerts you want to receive when needs drop low or Oli wakes up.',
    ],
  },
  {
    version: 'v0.5.0',
    date: '2026-10-30',
    title: 'Oli’s Favourite Treat: Churu 🐾',
    changes: [
      'Feed Oli creamy lickable Churu treats with happy heart reactions.',
    ],
  },
  {
    version: 'v0.1.0',
    date: '2026-10-30',
    title: 'Hello Oli! 🐱',
    changes: [
      'Meet Oli — complete with ginger coat and golden eyes.',
      'Feed, brush, cuddle, and care for Oli together.',
    ],
  },
];

export const APP_VERSION = CHANGELOG[0].version;
