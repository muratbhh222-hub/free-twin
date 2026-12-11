// Free Twin web: same matcher and catalog as the CLI, fully client-side.
// Pasted text never leaves the browser and is never rendered as HTML.
import { extractPageText } from './lib/extract/html.js';
import { filterModels, matchCapabilities } from './lib/match/matcher.js';

const COMMERCIAL_LABEL = { yes: 'Commercial use: yes', conditional: 'Commercial use: conditional', no: 'Commercial use: NO' };

function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (key === 'text') node.textContent = value;
    else node.setAttribute(key, value);
  }
  for (const child of children) node.append(child);
  return node;
}

function copyButton(text) {
  const button = el('button', { type: 'button', class: 'copy', text: 'Copy setup' });
  button.addEventListener('click', async () => {
    try {
      await navigator.clipboard.writeText(text);
      button.textContent = 'Copied';
    } catch {
      button.textContent = 'Select and copy manually';
    }
  });
  return button;
}

function modelCard(model) {
  const commands = model.setup.commands.join('\n');
  const hw = el('dl', {}, [
    el('dt', { text: 'Mac' }), el('dd', { text: model.hardware.appleSilicon }),
    el('dt', { text: 'NVIDIA' }), el('dd', { text: model.hardware.nvidia }),
    el('dt', { text: 'Quality' }), el('dd', { text: model.quality }),
  ]);
  return el('article', { class: 'model' }, [
    el('h4', { text: model.name }),
    el('span', { class: 'org', text: `${model.org} · ${model.license.name}` }),
    el('span', { class: `lic lic-${model.license.commercialUse}`, text: COMMERCIAL_LABEL[model.license.commercialUse] }),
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
  parts.push(models.length ? el('div', { class: 'models' }, models.map(modelCard)) : el('p', { class: 'empty', text: 'No model left after the commercial filter.' }));
  return el('section', { class: 'cap' }, parts);
}

async function boot() {
  const res = await fetch('catalog.json');
  if (!res.ok) throw new Error(`catalog.json: HTTP ${res.status}`);
  const catalog = await res.json();
  const results = document.getElementById('results');
  const commercial = document.getElementById('commercial-only');

  document.getElementById('find-form').addEventListener('submit', (event) => {
    event.preventDefault();
    const raw = document.getElementById('page-text').value;
    const looksLikeHtml = /<[a-z][\s\S]*>/i.test(raw);
    const page = looksLikeHtml ? extractPageText(raw) : { title: '', description: '', headings: [], body: raw };
    const matches = matchCapabilities(page, catalog);
    results.replaceChildren(
      ...(matches.length
        ? matches.map((m) => capabilityBlock(m.capability, filterModels(m.capability.models, { commercialOnly: commercial.checked }), m))
        : [el('p', { class: 'empty', text: 'No known capability found. Try words like "text to video", "voice cloning" or "remove background".' })]),
    );
  });

  const chips = document.getElementById('chips');
  const browse = document.getElementById('browse');
  for (const capability of catalog) {
    const chip = el('button', { type: 'button', class: 'chip', 'aria-pressed': 'false', text: capability.name });
    chip.addEventListener('click', () => {
      for (const other of chips.children) other.setAttribute('aria-pressed', 'false');
      chip.setAttribute('aria-pressed', 'true');
      browse.replaceChildren(capabilityBlock(capability, filterModels(capability.models, { commercialOnly: commercial.checked })));
    });
    chips.append(chip);
  }
}

boot().catch((error) => {
  document.getElementById('results').replaceChildren(el('p', { class: 'empty', text: `Could not load the catalog: ${error.message}` }));
});
