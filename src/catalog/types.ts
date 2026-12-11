export type CommercialUse = 'yes' | 'no' | 'conditional';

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
