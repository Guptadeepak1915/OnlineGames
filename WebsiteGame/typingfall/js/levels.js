/**
 * Typing Fall - Levels & Word Pools Configuration
 */
(function (global) {
  "use strict";

  const WORD_POOLS = {
    easy: [
      "apple", "cloud", "dream", "happy", "light", "lemon", "magic", "music",
      "ocean", "paper", "pixel", "river", "robot", "smile", "space", "sugar",
      "tiger", "train", "water", "world", "amber", "beach", "chair", "dance",
      "earth", "flame", "grape", "heart", "jelly", "kite", "mango", "night"
    ],
    medium: [
      "bright", "bridge", "button", "camera", "castle", "cheese", "coffee",
      "cookie", "dragon", "energy", "flower", "forest", "garden", "guitar",
      "island", "jungle", "letter", "orange", "pencil", "planet", "purple",
      "rocket", "school", "silver", "summer", "sunset", "window", "winter",
      "breeze", "canyon", "meadow", "mirror", "nature", "puzzle", "stream"
    ],
    hard: [
      "balance", "compass", "crystal", "dolphin", "feather", "galaxy",
      "harvest", "horizon", "lantern", "machine", "monster", "mystery",
      "neutron", "octopus", "pyramid", "rainbow", "science", "thunder",
      "tornado", "treasure", "unicorn", "village", "volcano", "whisper"
    ],
    expert: [
      "adventure", "algorithm", "astronaut", "butterfly", "challenge",
      "champion", "chocolate", "crocodile", "discovery", "education",
      "evolution", "fantastic", "lightning", "landscape", "microchip",
      "nightmare", "parachute", "pineapple", "prototype", "satellite",
      "signature", "spaceship", "sunflower", "telescope", "waterfall"
    ]
  };

  // Words required to complete each level (last level is endless mastery)
  const LEVELS = [
    {
      id: 1,
      name: "Breeze",
      subtitle: "Calm start",
      speed: 30,
      interval: 1750,
      maxWords: 3,
      wordsToNext: 8,
      multiplier: 1,
      pools: ["easy"]
    },
    {
      id: 2,
      name: "Drift",
      subtitle: "Steady pace",
      speed: 42,
      interval: 1450,
      maxWords: 4,
      wordsToNext: 10,
      multiplier: 1.25,
      pools: ["easy", "medium"]
    },
    {
      id: 3,
      name: "Rush",
      subtitle: "Faster flow",
      speed: 55,
      interval: 1180,
      maxWords: 5,
      wordsToNext: 12,
      multiplier: 1.5,
      pools: ["medium", "hard"]
    },
    {
      id: 4,
      name: "Storm",
      subtitle: "Quick fingers",
      speed: 68,
      interval: 940,
      maxWords: 6,
      wordsToNext: 14,
      multiplier: 1.75,
      pools: ["medium", "hard", "expert"]
    },
    {
      id: 5,
      name: "Turbo",
      subtitle: "Endless master",
      speed: 82,
      interval: 740,
      maxWords: 7,
      wordsToNext: Infinity,
      multiplier: 2,
      pools: ["hard", "expert"]
    }
  ];

  global.TypingFallData = { WORD_POOLS, LEVELS };
})(window);
