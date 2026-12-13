// Free Twin web: same matcher and catalog as the CLI, fully client-side.
// Pasted text never leaves the browser and is never rendered as HTML.
// State: picks live in the URL hash (shareable), the machine choice in localStorage.
import { extractPageText } from './lib/extract/html.js';
import { filterModels, matchCapabilities } from './lib/match/matcher.js';
import { machineFit } from './lib/studio/fit.js';
import { decodeStudio, encodeStudio, togglePick } from './lib/studio/share.js';
import { buildSetupScript, resolvePicks, summarizeStudio } from './lib/studio/script.js';

const COMMERCIAL_LABEL = { yes: 'Commercial use: yes', conditional: 'Commercial use: conditional', no: 'Commercial use: NO' };
const FIT_LABEL = { good: 'Runs on your machine', maybe: 'Maybe on your machine', no: "Won't run on your machine" };
const MACHINE_KEY = 'free-twin.machine';
const COPY_RESET_MS = 1800;

const state = { catalog: [], picks: [], machineValue: 'mac:16', lastMatches: null, browsedId: null };

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function parseMachine(value) {
  const [kind, gb] = value.split(':');
  const size = Number(gb);
  if (kind === 'mac' && size > 0) return { kind: 'mac', memoryGb: size };
  if (kind === 'nvidia' && size > 0) return { kind: 'nvidia', vramGb: size };
  return { kind: 'cpu' };
}

function guessMachine() {
  const platform = navigator.userAgentData?.platform ?? navigator.platform ?? '';
  return /mac/i.test(platform) ? 'mac:16' : 'nvidia:12';
}

function flash(button, text) {
  const original = button.textContent;
  button.textContent = text;
  setTimeout(() => { button.textContent = original; }, COPY_RESET_MS);
}

function copyButton(text, label = 'Copy setup') {
  const button = el('button', { type: 'button', class: 'copy', text: label });
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      flash(button, 'Copied');
    } catch {
      flash(button, 'Select and copy manually');
    }
  });
  return button;
}

const isPicked = (pick) => state.picks.some((p) => p.capabilityId === pick.capabilityId && p.modelId === pick.modelId);

function studioButton(capability, model) {
  const pick = { capabilityId: capability.id, modelId: model.id };
  const picked = isPicked(pick);
  const button = el('button', { type: 'button', class: `add${picked ? ' added' : ''}`, 'aria-pressed': String(picked), text: picked ? '✓ In studio' : '+ Studio' });
  button.addEventListener('click', () => setPicks(togglePick(state.picks, pick)));
  return button;
}

function modelCard(capability, model) {
  const fit = machineFit(model, parseMachine(state.machineValue));
  const commands = model.setup.commands.join('\n');
  const hw = el('dl', {}, [
    el('dt', { text: 'Mac' }), el('dd', { text: model.hardware.appleSilicon }),
    el('dt', { text: 'NVIDIA' }), el('dd', { text: model.hardware.nvidia }),
    el('dt', { text: 'Quality' }), el('dd', { text: model.quality }),
  ]);
  return el('article', { class: `model fit-${fit.level}-card` }, [
    el('div', { class: 'model-top' }, [el('h4', { text: model.name }), studioButton(capability, model)]),
    el('span', { class: 'org', text: `${model.org} · ${model.license.name}` }),
    el('div', { class: 'badges' }, [
      el('span', { class: `fit fit-${fit.level}`, title: fit.reason, text: FIT_LABEL[fit.level] }),
      el('span', { class: `lic lic-${model.license.commercialUse}`, text: COMMERCIAL_LABEL[model.license.commercialUse] }),
    ]),
    el('p', { class: 'fit-reason', text: fit.reason }),
    ...(model.license.note ? [el('p', { class: 'note', text: model.license.note })] : []),
    hw,
    el('pre', { text: commands }),
    copyButton(commands),
    el('a', { href: model.sourceUrl, rel: 'noopener noreferrer', target: '_blank', text: `Source, checked ${model.verified}` }),
  ]);
}

function capabilityBlock(capability, models, meta) {
  const head = el('div', { class: 'cap-head' }, [el('h3', { text: capability.name })]);
  if (meta) head.append(el('span', { class: 'conf', text: `${meta.confidence} confidence · score ${meta.score}` }));
  const parts = [head, el('p', { class: 'cap-desc', text: capability.description })];
  if (meta) {
    const why = el('p', { class: 'why', text: 'Why: ' });
    for (const e of meta.evidence) why.append(el('span', { text: e.inHeadline ? `${e.phrase} ★` : e.phrase }));
    parts.push(why);
  }
  parts.push(models.length
    ? el('div', { class: 'models' }, models.map((m) => modelCard(capability, m)))
    : el('p', { class: 'empty', text: 'No model left after the commercial filter.' }));
  return el('section', { class: 'cap' }, parts);
}

const commercialOnly = () => document.getElementById('commercial-only').checked;
const visibleModels = (capability) => filterModels(capability.models, { commercialOnly: commercialOnly() });

function renderResults() {
  if (state.lastMatches === null) return;
  document.getElementById('results').replaceChildren(
    ...(state.lastMatches.length
      ? state.lastMatches.map((m) => capabilityBlock(m.capability, visibleModels(m.capability), m))
      : [el('p', { class: 'empty', text: 'No known capability found. Try words like "text to video", "voice cloning" or "remove background".' })]),
  );
}

function renderBrowse() {
  const capability = state.catalog.find((c) => c.id === state.browsedId);
  document.getElementById('browse').replaceChildren(...(capability ? [capabilityBlock(capability, visibleModels(capability))] : []));
}

function download(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/x-shellscript' }));
  const link = el('a', { href: url, download: name });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 0);
}

function studioRow(capability, model, machine) {
  const fit = machineFit(model, machine);
  const remove = el('button', { type: 'button', class: 'remove', 'aria-label': `Remove ${model.name}`, text: '×' });
  remove.addEventListener('click', () => setPicks(togglePick(state.picks, { capabilityId: capability.id, modelId: model.id })));
  return el('li', {}, [
    el('span', { class: `dot dot-${fit.level}`, title: fit.reason }),
    el('span', { class: 'row-cap', text: capability.name }),
    el('strong', { text: model.name }),
    el('span', { class: `lic lic-${model.license.commercialUse}`, text: model.license.commercialUse === 'yes' ? 'commercial ok' : model.license.commercialUse === 'no' ? 'non-commercial' : 'conditional' }),
    remove,
  ]);
}

function renderStudio() {
  const body = document.getElementById('studio-body');
  const pill = document.getElementById('studio-pill');
  const machine = parseMachine(state.machineValue);
  const resolved = resolvePicks(state.picks, state.catalog);
  if (resolved.length === 0) {
    body.replaceChildren(el('p', { class: 'empty', text: 'Empty. Find a twin above and press + Studio.' }));
    pill.hidden = true;
    return;
  }
  const summary = summarizeStudio(state.picks, state.catalog, machine);
  const script = buildSetupScript(state.picks, state.catalog);
  const stats = el('div', { class: 'stats' }, [
    el('p', {}, [el('b', { text: String(summary.total) }), el('span', { text: 'models' })]),
    el('p', {}, [el('b', { class: 'good', text: String(summary.fit.good) }), el('span', { text: 'run here' })]),
    el('p', {}, [el('b', { class: 'maybe', text: String(summary.fit.maybe) }), el('span', { text: 'maybe' })]),
    el('p', {}, [el('b', { class: 'no', text: String(summary.fit.no) }), el('span', { text: "won't run" })]),
    el('p', {}, [el('b', { class: summary.commercial.no ? 'no' : 'good', text: String(summary.commercial.no) }), el('span', { text: 'non-commercial' })]),
  ]);
  const downloadButton = el('button', { type: 'button', text: 'Download setup.sh' });
  downloadButton.addEventListener('click', () => download('free-twin-studio.sh', script));
  const shareButton = el('button', { type: 'button', class: 'ghost', text: 'Copy share link' });
  shareButton.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(location.href);
      flash(shareButton, 'Link copied');
    } catch {
      flash(shareButton, 'Copy the address bar');
    }
  });
  body.replaceChildren(
    stats,
    el('ul', { class: 'picks' }, resolved.map((r) => studioRow(r.capability, r.model, machine))),
    el('div', { class: 'actions' }, [downloadButton, copyButton(script, 'Copy script'), shareButton]),
    el('pre', { class: 'script', text: script }),
  );
  pill.hidden = false;
  pill.textContent = `Studio · ${summary.total} · ${summary.fit.good} run here`;
}

function renderAll() {
  renderResults();
  renderBrowse();
  renderStudio();
}

function setPicks(picks) {
  state.picks = picks;
  history.replaceState(null, '', encodeStudio(picks) || location.pathname + location.search);
  renderAll();
}

function setupMachine() {
  const select = document.getElementById('machine');
  const stored = localStorage.getItem(MACHINE_KEY);
  const values = [...select.options].map((o) => o.value);
  state.machineValue = values.includes(stored) ? stored : guessMachine();
  select.value = state.machineValue;
  select.addEventListener('change', () => {
    state.machineValue = select.value;
    localStorage.setItem(MACHINE_KEY, select.value);
    renderAll();
  });
}

function setupFind() {
  document.getElementById('find-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = document.getElementById('page-text').value;
    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
    const page = looksLikeHtml ? extractPageText(raw) : { title: '', description: '', headings: [], body: raw };
    state.lastMatches = matchCapabilities(page, state.catalog);
    renderResults();
  });
  document.getElementById('commercial-only').addEventListener('change', renderAll);
}

function setupBrowse() {
  const chips = document.getElementById('chips');
  for (const capability of state.catalog) {
    const chip = el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: capability.name });
    chip.addEventListener('click', () => {
      for (const other of chips.children) other.setAttribute('aria-pressed', 'false');
      chip.setAttribute('aria-pressed', 'true');
      state.browsedId = capability.id;
      renderBrowse();
    });
    chips.append(chip);
  }
}

async function boot() {
  const res = await fetch('catalog.json');
  if (!res.ok) throw new Error(`catalog.json: HTTP ${res.status}`);
  state.catalog = await res.json();
  state.picks = decodeStudio(location.hash, state.catalog);
  setupMachine();
  setupFind();
  setupBrowse();
  document.getElementById('studio-pill').addEventListener('click', () => {
    document.getElementById('studio').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  });
  window.addEventListener('hashchange', () => {
    state.picks = decodeStudio(location.hash, state.catalog);
    renderAll();
  });
  renderStudio();
}

boot().catch((error) => {
  document.getElementById('results').replaceChildren(el('p', { class: 'empty', text: `Could not load the catalog: ${error.message}` }));
});
