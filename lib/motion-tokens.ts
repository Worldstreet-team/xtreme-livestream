export const duration = {
  fast: 0.15,
  standard: 0.2,
  slow: 0.3,
  considered: 0.5,
  spin: 1,
  pulse: 2,
} as const;

export const ease = {
  standard: [0.22, 1, 0.36, 1],
  exit: [0.7, 0, 0.84, 0],
  inOut: [0.65, 0, 0.35, 1],
} as const;

export const spring = {
  snappy: { type: "spring", visualDuration: 0.25, bounce: 0.1 },
  smooth: { type: "spring", visualDuration: 0.4, bounce: 0 },
  bouncy: { type: "spring", visualDuration: 0.4, bounce: 0.3 },
} as const;
