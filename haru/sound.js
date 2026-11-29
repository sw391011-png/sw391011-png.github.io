let context, source, master, modulation, deadline, scheduled, active;
export function stop() {
  clearTimeout(scheduled);
  if (source) source.stop();
  if (modulation) modulation.stop();
  source = modulation = active = null;
}
export function volume(level) {
  if (master) master.gain.setTargetAtTime(level / 100 * 0.65, context.currentTime, 0.035);
}
export function timer(minutes, finish) {
  clearTimeout(scheduled);
  deadline = minutes ? Date.now() + minutes * 60000 : null;
  if (active && deadline) scheduled = setTimeout(() => { stop(); finish(); }, deadline - Date.now());
}
export function playing() { return active; }
export async function play(type, level) {
  stop();
  context ??= new (window.AudioContext || window.webkitAudioContext)();
  const pending = context.resume();
  const length = context.sampleRate * 5;
  const buffer = context.createBuffer(1, length, context.sampleRate);
  const samples = buffer.getChannelData(0);
  let brown = 0, crackle = 0;
  for (let i=0; i<length; i++) {
    const white = Math.random()*2-1;
    brown = (brown + .027*white) / 1.027;
    if (Math.random() < .00055) crackle = Math.random()*.45;
    crackle *= .975;
    samples[i] = type === 'rain' ? white*.23 + brown*.8 :
      type === 'fire' ? brown*.9 + white*crackle : white*.12 + brown*2.5;
  }
  const filter = context.createBiquadFilter();
  filter.type = type === 'rain' ? 'bandpass' : 'lowpass';
  filter.frequency.value = {rain:1600,fire:1150,wave:430}[type];
  source = context.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  master = context.createGain();
  master.gain.value = level/100*.65;
  const envelope = context.createGain();
  envelope.gain.value = type === 'wave' ? .58 : 1;
  source.connect(filter).connect(envelope).connect(master).connect(context.destination);
  if (type === 'wave') {
    modulation = context.createOscillator();
    modulation.frequency.value = .16;
    const depth = context.createGain();
    depth.gain.value = .38;
    modulation.connect(depth).connect(envelope.gain);
    modulation.start();
  }
  source.start();
  active = type;
  await pending;
}
