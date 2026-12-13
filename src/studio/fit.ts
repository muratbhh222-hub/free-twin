// Does a model fit the machine the user says they have? Pure function, no browser APIs.
// It only uses the structured hardware fields from the catalog; when the sources are silent
// the answer is "maybe", never a guess dressed up as "good".
import type { Model } from '../catalog/types.ts';

export type Machine =
  | { readonly kind: 'mac'; readonly memoryGb: number }
  | { readonly kind: 'nvidia'; readonly vramGb: number }
  | { readonly kind: 'cpu' };

export type FitLevel = 'good' | 'maybe' | 'no';

export interface Fit {
  readonly level: FitLevel;
  readonly reason: string;
}

function macFit(model: Model, memoryGb: number): Fit {
  const { macSupport, macMinMemoryGb } = model.hardware;
  if (macSupport === 'no') return { level: 'no', reason: 'Sources say it needs an NVIDIA GPU (CUDA).' };
  if (macMinMemoryGb !== null && macMinMemoryGb > memoryGb) {
    return { level: 'no', reason: `Needs a Mac with at least ${macMinMemoryGb} GB memory.` };
  }
  if (macSupport === 'native') return { level: 'good', reason: 'Documented Apple Silicon route.' };
  if (macSupport === 'cpu') return { level: 'good', reason: 'Runs on the CPU, slower than a GPU.' };
  return { level: 'maybe', reason: 'No Mac route documented. It may work, nobody promises it.' };
}

function nvidiaFit(model: Model, vramGb: number): Fit {
  const { minVramGb, cpuOnly } = model.hardware;
  if (minVramGb === null) {
    return cpuOnly
      ? { level: 'good', reason: 'Small enough to run even without the GPU.' }
      : { level: 'maybe', reason: 'VRAM need is not stated by the sources.' };
  }
  return minVramGb <= vramGb
    ? { level: 'good', reason: `Needs about ${minVramGb} GB VRAM, you have ${vramGb} GB.` }
    : { level: 'no', reason: `Needs about ${minVramGb} GB VRAM, you have ${vramGb} GB.` };
}

export function machineFit(model: Model, machine: Machine): Fit {
  if (machine.kind === 'mac') return macFit(model, machine.memoryGb);
  if (machine.kind === 'nvidia') return nvidiaFit(model, machine.vramGb);
  return model.hardware.cpuOnly
    ? { level: 'good', reason: 'Usable without a GPU.' }
    : { level: 'no', reason: 'Needs a GPU.' };
}
