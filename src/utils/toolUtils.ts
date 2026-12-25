import { ICredential } from '@leetnotion/leetcode-api';

export function sleep(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

export function extractCookie(cookie: string): ICredential {
	const cookies = cookie.split(';');
	let csrf = '';
	let session = '';

	cookies.forEach((individualCookie) => {
		const [key, value] = individualCookie.trim().split('=');
		if (key === 'csrftoken') {
			csrf = value;
		} else if (key === 'LEETCODE_SESSION') {
			session = value;
		}
	});
	return { csrf, session };
}

export function repeatAction(fn: () => void, time = 180000): NodeJS.Timeout {
	fn();
	return setInterval(fn, time);
}

export function clearIntervals(intervals: NodeJS.Timeout[]) {
	intervals.forEach((interval) => {
		clearInterval(interval);
	});
	return [];
}
