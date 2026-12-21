// Generic warmup and cooldown drills (placeholder wording: every drill gets its own page, and the
// real drills come later). The session list and the drill page both read from here.
export const WARMUP = [
  { id: 'arm-circles', title: 'Arm circles', dose: '10 each direction', steps: ['Stand tall, arms out to your sides.', 'Make small circles, then bigger ones.', 'Go forward 10, then backward 10.'], tip: 'Keep your shoulders down and relaxed. It should feel loose, not forced.' },
  { id: 'band-pull-aparts', title: 'Band pull-aparts', dose: '2 x 15', steps: ['Hold a light band at chest height, arms straight.', 'Pull the band apart by squeezing your shoulder blades together.', 'Return slowly. Do 15, rest, then 15 more.'], tip: 'Use a light band. If your shoulders shrug up, the band is too heavy.' },
  { id: 'wrist-flicks', title: 'Wrist flicks', dose: 'at 30 ft, 20 throws', steps: ['Stand 30 ft from your partner or a net.', 'Hold the ball in your fingertips and flick it with your wrist only.', 'Throw 20, nice and easy.'], tip: 'This is just to wake up your hand. No effort from the legs or body.' },
  { id: 'easy-toss', title: 'Easy toss', dose: 'at 45 ft, 10 throws', steps: ['Back up to 45 ft.', 'Throw at an easy pace, turning your body but not pushing.', 'Make 10 throws, then you are ready.'], tip: 'The throws should feel smooth. Save your hard effort for the work.' },
];
export const COOLDOWN = [
  { id: 'band-external-rotation', title: 'Band external rotation', dose: '2 x 15', steps: ['Tie a light band at elbow height. Stand sideways to it.', 'Keep your elbow at your side, bent to 90 degrees.', 'Rotate your forearm outward, then slowly back. Do 15, rest, then 15 more.'], tip: 'Go slow on the way back. A towel under your elbow helps keep it in place.' },
  { id: 'sleeper-stretch', title: 'Sleeper stretch', dose: '2 x 30 sec each side', steps: ['Lie on your side with your arm under you, elbow bent to 90 degrees.', 'With your other hand, gently press your forearm toward the floor.', 'Hold 30 seconds, rest, and repeat. Then switch sides.'], tip: 'You should feel a stretch, not pain. If it hurts, ease off.' },
  { id: 'cross-body-stretch', title: 'Cross-body stretch', dose: '2 x 30 sec each side', steps: ['Bring one arm across your chest.', 'Use your other arm to hold it close, just above the elbow.', 'Hold 30 seconds, rest, and repeat. Then switch sides.'], tip: 'Keep your shoulders down and breathe out as you hold.' },
];
export const COOLDOWN_NOTE = 'Ice if soreness is above 3/10';
export const drillById = (id) => {
  const w = WARMUP.findIndex((d) => d.id === id);
  if (w >= 0) return { kind: 'WARMUP', index: w, total: WARMUP.length, drill: WARMUP[w] };
  const c = COOLDOWN.findIndex((d) => d.id === id);
  if (c >= 0) return { kind: 'COOLDOWN', index: c, total: COOLDOWN.length, drill: COOLDOWN[c] };
  return null;
};
export const drillLine = (d) => `${d.title}, ${d.dose}`;
