const button = document.querySelector('#sync');
const label = button.querySelector('.label');
const statusBox = document.querySelector('#status');
const statusText = document.querySelector('#status-text');

const IDLE_LABEL = '同步到 Leetcode';
const GRANT_LABEL = '授權存取 leetcode.com';

// Firefox treats MV3 host permissions as optional, so an installed (not
// temporary) add-on must ask for leetcode.com access before it can read cookies.
const leetcodeAccess = { origins: ['https://leetcode.com/*'] };

// Replies from scripts/install-browser-sync.py, shortened to fit the button.
const hostMessages = {
	'Session sent. Return to VS Code to finish signing in.': ['ok', '已送出，回到 VS Code'],
	'Start Sync from Browser in VS Code and try again.': ['err', 'VS Code 未在等待同步'],
	'Leave only one VS Code window waiting for browser sync, then try again.': [
		'err',
		'多個 VS Code 視窗在等待',
	],
	'VS Code could not accept the session. Start sign-in again.': ['err', 'VS Code 未接受，請重試'],
	'Could not send the session to VS Code. Start sign-in again.': ['err', '傳送失敗，請重試'],
};

let hasAccess = false;
let session; // cookie string when the active tab is a signed-in leetcode.com tab
let resetTimer;

function setStatus(state, text) {
	statusBox.dataset.state = state;
	statusText.textContent = text;
}

async function readSession() {
	const [tab] = await browser.tabs.query({ active: true, currentWindow: true });
	if (!tab?.url || new URL(tab.url).origin !== 'https://leetcode.com') {
		return { state: 'off', text: '不是 leetcode.com 分頁' };
	}
	const cookieOptions = { url: 'https://leetcode.com/', storeId: tab.cookieStoreId };
	const [csrf, leetcodeSession] = await Promise.all([
		browser.cookies.get({ ...cookieOptions, name: 'csrftoken' }),
		browser.cookies.get({ ...cookieOptions, name: 'LEETCODE_SESSION' }),
	]);
	if (!csrf?.value || !leetcodeSession?.value) {
		return { state: 'warn', text: 'leetcode.com · 未登入' };
	}
	return {
		state: 'ok',
		text: 'leetcode.com · 已登入',
		cookie: `csrftoken=${csrf.value}; LEETCODE_SESSION=${leetcodeSession.value}`,
	};
}

async function refresh() {
	hasAccess = await browser.permissions.contains(leetcodeAccess).catch(() => false);
	if (!hasAccess) {
		session = undefined;
		setStatus('warn', '需要 leetcode.com 存取權');
		label.textContent = GRANT_LABEL;
		button.disabled = false;
		return;
	}
	const result = await readSession().catch(() => ({ state: 'off', text: '無法讀取分頁' }));
	session = result.cookie;
	setStatus(result.state, result.text);
	label.textContent = IDLE_LABEL;
	button.disabled = !session;
}

function flash(kind, text) {
	clearTimeout(resetTimer);
	button.dataset.result = kind;
	label.textContent = text;
	resetTimer = setTimeout(() => {
		delete button.dataset.result;
		label.textContent = IDLE_LABEL;
	}, 3000);
}

button.addEventListener('click', async () => {
	if (!hasAccess) {
		// Must be the first call in the click handler to count as a user action.
		await browser.permissions.request(leetcodeAccess).catch(() => false);
		await refresh();
		return;
	}
	if (!session) {
		return;
	}

	button.disabled = true;
	button.classList.add('busy');
	label.textContent = '同步中…';
	let outcome = ['err', '找不到 native host'];
	try {
		const result = await browser.runtime.sendNativeMessage('leetnotion_browser_sync', {
			cookie: session,
		});
		outcome = hostMessages[result?.message] ?? ['err', '同步失敗'];
	} catch {
		// Keep the native host error.
	} finally {
		button.disabled = false;
		button.classList.remove('busy');
		flash(...outcome);
	}
});

refresh();
