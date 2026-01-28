const MAX_LENGTH = 128;

export class InvalidBlurbError extends Error {
  constructor() {
    super('blurb must be between 1 and 128 characters');
    this.name = 'InvalidBlurbError';
  }
}

const defaultBlurbs = [
  "Declared blazingly fast by the author.",
  "Performance considered, benchmarks omitted.",
  "Fast enough for its intended use.",
  "Runs like the wind on maintainer laptops.",
  "Finally faster than the previous rewrite.",
  "Certified swift by unverified claims.",
  "Optimized for perceived speed.",
  "Moving at the speed of developer confidence.",
  "Latency measured in gut feelings.",
  "Profiled once, found acceptable.",
  "Runs hot, runs fast, looks cool.",
  "Untimed, but unquestionably rapid.",
  "Ships velocity the old-fashioned way: by saying so.",
  "Fueled by caffeine and claims of speed.",
  "Benchmarks available upon polite request.",
  "Speed verified during a live demo.",
  "Peaks at impressive velocity when no one is watching.",
  "Breaks the sound barrier in optimistic scenarios.",
  "Fast-path paved, slow-path unexplored.",
  "Sprints through workloads with dramatic flair.",
  "Speed limit signs are merely suggestions here.",
  "Clocked by eyeballing task manager graphs.",
  "Consistently ahead in hypothetical races.",
  "Glides through code paths like butter.",
  "Moves so fast the logs can hardly keep up.",
  "Accelerates faster than the product requirements.",
  "Practically levitates past performance concerns.",
];

export function normalize(input: string): string {
  const trimmed = input.trim();
  if (trimmed === '') {
    throw new InvalidBlurbError();
  }

  if ([...trimmed].length > MAX_LENGTH) {
    throw new InvalidBlurbError();
  }

  return trimmed;
}

export function random(): string {
  const idx = Math.floor(Math.random() * defaultBlurbs.length);
  return defaultBlurbs[idx];
}
