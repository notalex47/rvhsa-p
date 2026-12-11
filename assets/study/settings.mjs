import { preferenceKey, study } from './progress.mjs?v=2.1.0-settings';

const header = document.querySelector('.quiz-header-nav, .study-home .header-inner');
const trigger = document.createElement('button');
trigger.type = 'button';
trigger.className = 'settings-trigger';
trigger.textContent = 'Settings';
trigger.setAttribute('aria-haspopup', 'dialog');
trigger.setAttribute('aria-controls', 'siteSettings');
header.append(trigger);

const dialog = document.createElement('dialog');
dialog.id = 'siteSettings';
dialog.className = 'settings-dialog';
dialog.setAttribute('aria-labelledby', 'settingsTitle');
dialog.innerHTML = `
  <form method="dialog" class="settings-heading">
    <h2 id="settingsTitle">Settings</h2>
    <button class="study-button" type="submit">Done</button>
  </form>
  <label class="settings-row" for="themePreference">
    <span>Appearance</span>
    <select id="themePreference">
      <option value="system">System</option>
      <option value="light">Light</option>
      <option value="dark">Dark</option>
    </select>
  </label>
  <label class="settings-row" for="saveStudyProgress">
    <span>Save study progress on this device</span>
    <input id="saveStudyProgress" type="checkbox">
  </label>
  <button class="study-button" type="button" id="clearStudyProgress">Clear saved progress</button>
  <p class="study-status" id="studySaveStatus" role="status"></p>
`;
document.body.append(dialog);

const theme = dialog.querySelector('#themePreference');
const remember = dialog.querySelector('#saveStudyProgress');
const status = dialog.querySelector('#studySaveStatus');
const themePreference = globalThis.rvhsTheme;
theme.disabled = !themePreference;
let lastEnabled = study.enabled();

function refreshSettings() {
  theme.value = themePreference?.preference ?? 'system';
  remember.checked = study.enabled();
}

function notifyStudyChange() {
  const enabled = study.enabled();
  window.dispatchEvent(new CustomEvent('study-settings-change', {
    detail: { enabledChanged: enabled !== lastEnabled }
  }));
  lastEnabled = enabled;
}

trigger.addEventListener('click', () => {
  status.textContent = '';
  refreshSettings();
  dialog.showModal();
  theme.focus();
});
dialog.addEventListener('close', () => trigger.focus());
theme.addEventListener('change', () => {
  status.textContent = themePreference.set(theme.value)
    ? '' : 'The theme will apply on this page. This browser couldn’t save it.';
});
remember.addEventListener('change', () => {
  const saved = study.setEnabled(remember.checked);
  status.textContent = saved ? (remember.checked ? 'Study progress saving is on.' : 'Study progress saving is off.')
    : 'Study progress saving is unavailable in this browser.';
  refreshSettings();
  if (saved) notifyStudyChange();
});
dialog.querySelector('#clearStudyProgress').addEventListener('click', () => {
  if (!window.confirm('Clear saved quiz attempts and mastery history on this device?')) return;
  const cleared = study.clearAll();
  status.textContent = cleared ? 'Saved study progress was cleared.' : 'Saved study progress could not be cleared.';
  if (cleared) notifyStudyChange();
});
window.addEventListener('storage', event => {
  refreshSettings();
  if (event.key === preferenceKey || event.key === null) notifyStudyChange();
});
window.addEventListener('pageshow', event => {
  if (!event.persisted) return;
  refreshSettings();
  notifyStudyChange();
});
refreshSettings();
