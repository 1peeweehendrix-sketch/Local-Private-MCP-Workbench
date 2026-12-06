import { api } from './workbench/api.js';
const $ = selector => document.querySelector(selector);
const status = $('#status');
const profileTask = $('#profile-task');
const setupButton = $('#setup-browser');
let opening = false, computerEnabled = false, activeBrowser = false;
let lastProfiles = '', lastSessions = '', lastJobs = '', noticeSource = '';
const labels = { ready: 'Ready', busy: 'In progress', stopping: 'Stopping', created: 'Created', running: 'Running', succeeded: 'Succeeded', completed: 'Completed', failed: 'Failed', cancelled: 'Cancelled', disconnected: 'Disconnected', unknown: 'Unknown', waiting_input: 'Waiting for input', waiting_user: 'Waiting for user', queued: 'Queued', paused: 'Paused' };
const formatDate = value => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? 'No timestamp' : date.toLocaleString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' });
};
function notice(message = '', source = 'action') { status.textContent = message; status.hidden = !message; noticeSource = source; }
function badge(element, text, tone = '') { element.textContent = text; element.dataset.tone = tone; }
function updateSetupButton() {
  setupButton.disabled = opening || !computerEnabled || !profileTask.value || activeBrowser;
  setupButton.textContent = opening ? 'Opening Chrome…' : activeBrowser ? 'Chrome is open' : 'Open Chrome';
}
profileTask.onchange = updateSetupButton;
setupButton.onclick = async () => {
  if (setupButton.disabled) return;
  opening = true; updateSetupButton(); notice();
  try {
    const result = await api('/api/workbench/computer/setup', { method: 'POST', body: { task_id: profileTask.value } });
    if (result.isError || result.status === 'approval_required') throw new Error(result.error || result.message || 'Approval is pending in Workbench.');
    await refresh();
  } catch (error) { notice(error.message); }
  finally { opening = false; updateSetupButton(); }
};
function element(tag, className, text) {
  const node = document.createElement(tag); node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}
function card(title, state, detail) {
  const item = element('article', 'item-card');
  const heading = element('div', 'card-heading');
  const pill = element('span', 'badge');
  badge(pill, labels[state] || state, ['ready', 'running', 'succeeded', 'completed'].includes(state) ? 'good' : ['disconnected', 'failed', 'unknown'].includes(state) ? 'warning' : '');
  heading.append(element('strong', '', title), pill);
  item.append(heading, element('p', 'card-meta', detail));
  return item;
}
function empty(container, title, description) {
  const box = element('div', 'empty-state');
  box.append(element('strong', '', title), element('p', '', description)); container.append(box);
}
function renderSessions(items) {
  const container = $('#sessions'); container.replaceChildren();
  $('#session-count').textContent = items.length;
  for (const session of items) {
    const browser = session.backend === 'browser';
    const item = card(browser ? 'Shared Chrome' : 'Windows', session.desktop_paused ? 'Waiting for Windows session to end' : session.manual_setup ? 'Manual setup' : session.state,
      `${session.controller_count ?? 1} chats · ${session.task_count ?? 1} tasks · Expires ${formatDate(session.expires_at)}`);
    const stop = element('button', 'danger', browser ? (session.manual_setup ? 'Save & close Chrome' : 'Close Chrome for all chats') : 'Stop Windows session');
    stop.type = 'button';
    stop.onclick = async () => {
      stop.disabled = true; notice();
      try { await api(`/api/workbench/computer/sessions/${encodeURIComponent(session.session_id)}/stop`, { method: 'POST', body: {} }); await refresh(); }
      catch (error) { notice(error.message); stop.disabled = false; }
    };
    item.append(stop); container.append(item);
  }
  if (!items.length) empty(container, 'No active control sessions', 'Open Chrome above to sign in and get started.');
}
function renderJobs(items) {
  const container = $('#jobs'); container.replaceChildren(); $('#job-count').textContent = items.length;
  for (const job of items) {
    const name = { colab: 'Google Colab', facebook: 'Facebook', browser: 'Browser' }[job.workflow] || job.workflow;
    const item = card(name, job.state, `${job.monitoring ? 'Monitoring · ' : ''}Updated ${formatDate(job.updated_at)}`);
    const detail = element('details', ''); detail.append(element('summary', '', 'View details'));
    detail.append(element('code', '', job.expected_url || 'No URL'), element('p', 'card-meta', `ID: ${job.id}`));
    item.append(detail); container.append(item);
  }
  if (!items.length) empty(container, 'No jobs yet', 'Computer Use tasks created through ChatGPT will appear here.');
}
async function refresh() {
  try {
    const data = await api('/api/workbench/computer');
    if (noticeSource === 'connection') notice();
    computerEnabled = Boolean(data.enabled);
    badge($('#browser-status'), computerEnabled ? 'Chrome · enabled' : 'Chrome · disabled', computerEnabled ? 'good' : '');
    badge($('#windows-status'), data.windows_enabled ? 'Windows · enabled' : 'Windows · disabled', data.windows_enabled ? 'good' : '');
    const profiles = data.profiles || [], sessions = data.sessions || [], jobs = data.jobs || [];
    $('#shared-profile').textContent = data.shared_profile?.path || profiles[0]?.path || 'No shared profile information.';
    const profileKey = JSON.stringify(profiles);
    if (profileKey !== lastProfiles) {
      const selected = profileTask.value;
      profileTask.replaceChildren(...profiles.map(profile => {
        const option = document.createElement('option'); option.value = profile.task_id;
        option.textContent = `${profile.title} · ${profile.task_id.slice(0, 8)}`; return option;
      }));
      if (!profiles.length) { const option = document.createElement('option'); option.value = ''; option.textContent = 'No eligible tasks'; profileTask.append(option); }
      if ([...profileTask.options].some(option => option.value === selected)) profileTask.value = selected;
      lastProfiles = profileKey;
    }
    activeBrowser = sessions.some(session => session.backend === 'browser');
    badge($('#chrome-state'), activeBrowser ? 'Open' : 'Not open', activeBrowser ? 'good' : '');
    updateSetupButton();
    const sessionKey = JSON.stringify(sessions), jobKey = JSON.stringify(jobs);
    if (sessionKey !== lastSessions) { renderSessions(sessions); lastSessions = sessionKey; }
    if (jobKey !== lastJobs) { renderJobs(jobs); lastJobs = jobKey; }
    $('#last-updated').textContent = `Updated ${new Date().toLocaleTimeString('en-US')} · Auto-refresh every 5 seconds`;
  } catch (error) {
    computerEnabled = false; updateSetupButton();
    badge($('#browser-status'), 'Disconnected', 'warning'); badge($('#windows-status'), 'Unknown');
    badge($('#chrome-state'), 'Unknown');
    $('#last-updated').textContent = 'Connection lost · Retrying';
    notice(`Unable to read status: ${error.message}. Open Workbench to check the connection.`, 'connection');
  }
}
async function poll() { await refresh(); setTimeout(poll, 5000); }
void poll();
