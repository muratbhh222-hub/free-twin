export type CommercialUse = 'yes' | 'no' | 'conditional';

/** How a model runs on an Apple Silicon Mac, derived from the appleSilicon note.
 *  native: a documented Apple path (MLX, Metal, native app, Ollama); cpu: runs, but on the CPU only;
 *  untested: the sources do not say; no: the sources say it needs CUDA / Linux. */
export type MacSupport = 'native' | 'cpu' | 'untested' | 'no';

export interface License {
  readonly name: string;
  readonly url: string;
  readonly commercialUse: CommercialUse;
  readonly note: string;
}

export interface Hardware {
  readonly appleSilicon: string;
  readonly nvidia: string;
  readonly minVramGb: number | null;
  readonly cpuOnly: boolean;
  readonly macSupport: MacSupport;
  /** Unified memory the sources name as the minimum on a Mac, or null if not stated. */
  readonly macMinMemoryGb: number | null;
}

export interface Setup {
  readonly via: string;
  readonly commands: readonly string[];
}

export interface Model {
  readonly id: string;
  readonly name: string;
  readonly org: string;
  readonly sourceUrl: string;
  readonly repoUrl: string;
  readonly license: License;
  readonly hardware: Hardware;
  readonly quality: string;
  readonly setup: Setup;
  readonly verified: string;
}

export interface Signals {
  readonly strong: readonly string[];
  readonly weak: readonly string[];
}

export interface Capability {
  readonly id: string;
  readonly name: string;
  readonly description: string;
  readonly signals: Signals;
  readonly models: readonly Model[];
}

export type Catalog = readonly Capability[];
