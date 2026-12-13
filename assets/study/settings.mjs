import { preferenceKey, study } from './progress.mjs?v=3.2.0';

const header = document.querySelector('.quiz-header-nav, .study-home .header-inner');
const trigger = document.createElement('button');
trigger.type = 'button';
trigger.className = 'settings-trigger';
trigger.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" width="19" height="19" stroke="currentColor" fill="none" stroke-width="1.8"><path d="M10 2h4l.7 2.6 2 .9 2.5-1.1 2.2 3.5-2 2v4l2 2-2.2 3.5-2.5-1.1-2 .9L14 22h-4l-.7-2.8-2-.9-2.5 1.1-2.2-3.5 2-2v-4l-2-2 2.2-3.5 2.5 1.1 2-.9Z"/><circle cx="12" cy="12" r="3"/></svg>Settings';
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
  if (!window.confirm('End active quizzes and clear all saved attempts and mastery history on this device?')) return;
  const cleared = study.clearAll();
  status.textContent = cleared ? 'Saved study progress was cleared.' : 'Saved study progress could not be cleared.';
  if (cleared) {
    notifyStudyChange();
    if (document.querySelector('#quizScreen')) location.replace(location.pathname);
  }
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

// Keep the unit link as the fallback for bookmarks and new tabs.
if (!document.body.classList.contains('study-home')) {
  const library = new URL('../../',import.meta.url);
  try {
    const previous = new URL(document.referrer);
    if (previous.origin === library.origin &&
        [library.pathname,library.pathname + 'index.html'].includes(previous.pathname) &&
        sessionStorage.getItem('rvhs-return')) {
      for (const link of document.querySelectorAll('.all-quizzes-link, .quiz-library-action[href*="#unit-"]')) {
        link.hash = 'return';
      }
    }
  } catch { /* Empty referrer or unavailable session storage. */ }
}
