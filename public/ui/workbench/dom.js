import { currentTask } from './state.js';

export const $ = id => document.getElementById(id);

const ICON_PATHS = {
  folder: '<path d="M3 7.5A1.5 1.5 0 0 1 4.5 6H9l2 2h8.5A1.5 1.5 0 0 1 21 9.5v7a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 16.5z"/><path d="M3.5 10h17"/>',
  branch: '<circle cx="7" cy="5" r="2"/><circle cx="17" cy="19" r="2"/><circle cx="7" cy="19" r="2"/><path d="M7 7v10M17 17v-2a4 4 0 0 0-4-4H11a4 4 0 0 1-4-4"/>',
  terminal: '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="m7 9 3 3-3 3m6 0h4"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1 1.9-1.8 1.8-1.9-1.1-.1-.1a8 8 0 0 1-1.6.7l-.5 2.2h-2.6l-.5-2.2a8 8 0 0 1-1.6-.7l-.1.1-1.9 1.1-1.8-1.8 1.1-1.9.1-.1a8 8 0 0 1-.7-1.6L4.5 13v-2.6l2.2-.5a8 8 0 0 1 .7-1.6l-.1-.1-1.1-1.9L8 4.5l1.9 1.1.1.1a8 8 0 0 1 1.6-.7l.5-2.2h2.6l.5 2.2a8 8 0 0 1 1.6.7l.1-.1 1.9-1.1 1.8 1.8-1.1 1.9-.1.1a8 8 0 0 1 .7 1.6l2.2.5V13l-2.2.5a8 8 0 0 1-.7 1.5Z"/>',
  refresh: '<path d="M20 7v5h-5M4 17v-5h5"/><path d="M5.6 9a7 7 0 0 1 11.6-2L20 12M4 12l2.8 5a7 7 0 0 0 11.6-2"/>',
  edit: '<path d="m14 5 5 5M4 20l4.2-.9L19 8.3a2.1 2.1 0 0 0-3-3L5.2 16.1 4 20Z"/>',
  code: '<path d="m8 8-4 4 4 4m8-8 4 4-4 4m-2-11-4 14"/>',
  task: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4.5h6M9 10h6M9 14h6"/>',
};

export function icon(name, className = 'ui-icon') {
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('fill', 'none');
  svg.setAttribute('stroke', 'currentColor');
  svg.setAttribute('stroke-width', '1.65');
  svg.setAttribute('stroke-linecap', 'round');
  svg.setAttribute('stroke-linejoin', 'round');
  svg.setAttribute('aria-hidden', 'true');
  if (className) svg.setAttribute('class', className);
  svg.innerHTML = ICON_PATHS[name] || ICON_PATHS.code;
  return svg;
}

export function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined && text !== null) node.textContent = String(text);
  if (className) node.className = className;
  return node;
}

export function basename(value) {
  const normalized = String(value || '').replace(/\\/g, '/').replace(/\/$/, '');
  return normalized.split('/').filter(Boolean).pop() || normalized || 'Workspace';
}

export function joinPath(base, name) {
  return `${base === '.' ? '' : String(base).replace(/\\/g, '/').replace(/\/$/, '') + '/'}${name}`;
}

export function parentPath(value) {
  const parts = String(value || '.').replace(/\\/g, '/').split('/').filter(Boolean);
  parts.pop();
  return parts.length ? parts.join('/') : '.';
}

export function taskRelative(value) {
  const task = currentTask();
  if (!task || !value) return String(value || '');
  const root = (task.execution?.path || task.workspace).replace(/\\/g, '/').replace(/\/$/, '');
  const normalized = String(value).replace(/\\/g, '/');
  return normalized.toLowerCase().startsWith(`${root.toLowerCase()}/`)
    ? normalized.slice(root.length + 1)
    : normalized;
}

export function setStatus(message) {
  $('status-message').textContent = message || 'Ready';
}

export function renderCode(target, text) {
  target.replaceChildren();
  const lines = String(text || '').split('\n');
  lines.forEach((line, index) => {
    const row = el('div', undefined, 'code-line');
    row.append(el('span', index + 1, 'line-number'), el('span', line || ' ', 'line-code'));
    target.append(row);
  });
  return lines.length;
}

export function renderUnifiedDiff(target, text) {
  target.replaceChildren();
  let oldLine = null;
  let newLine = null;
  for (const raw of String(text || '').split('\n')) {
    const hunk = raw.match(/^@@\s+-(\d+)(?:,\d+)?\s+\+(\d+)(?:,\d+)?\s+@@/);
    if (hunk) {
      oldLine = Number(hunk[1]);
      newLine = Number(hunk[2]);
    }
    const added = raw.startsWith('+') && !raw.startsWith('+++');
    const removed = raw.startsWith('-') && !raw.startsWith('---');
    const header = raw.startsWith('@@') || raw.startsWith('diff ') || raw.startsWith('index ') || raw.startsWith('---') || raw.startsWith('+++');
    const row = el('div', undefined, `diff-line${added ? ' add' : removed ? ' remove' : header ? ' header' : ''}`);
    let oldNumber = '';
    let newNumber = '';
    if (!header && oldLine !== null && newLine !== null) {
      if (added) newNumber = newLine++;
      else if (removed) oldNumber = oldLine++;
      else {
        oldNumber = oldLine++;
        newNumber = newLine++;
      }
    }
    const marker = added ? '+' : removed ? '-' : header ? '·' : ' ';
    const codeText = header ? raw : raw.slice(1);
    row.dataset.diffType = added ? 'add' : removed ? 'remove' : header ? 'header' : 'context';
    if (oldNumber !== '') row.dataset.oldLine = String(oldNumber);
    if (newNumber !== '') row.dataset.newLine = String(newNumber);
    row.append(
      el('span', oldNumber, 'line-number diff-old-line'),
      el('span', newNumber, 'line-number diff-new-line'),
      el('span', marker, 'diff-marker'),
      el('span', codeText || ' ', 'line-code'),
    );
    target.append(row);
  }
}