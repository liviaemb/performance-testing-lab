const ramp = (...steps) => ({
  vus: 1,
  stages: steps.map(([duration, target]) => ({ duration, target })),
});
const profiles = {
  smoke: { vus: 1, duration: '10s' },
  load: ramp(['10s', 4], ['30s', 4], ['5s', 1]),
  stress: ramp(['15s', 4], ['15s', 12], ['15s', 24], ['15s', 1]),
  spike: ramp(['10s', 2], ['1s', 24], ['10s', 24], ['1s', 2], ['15s', 2]),
  soak: { vus: 3, duration: '30m' },
};
for (const vus of [4, 8, 16, 24, 32, 48, 64, 96, 128]) {
  profiles["capacity-" + vus] = { vus, duration: "30s" };
}
const profile = __ENV.PROFILE || 'smoke';
if (!Object.keys(profiles).includes(profile)) throw new Error('Unknown profile');
export const workload = profiles[profile];
