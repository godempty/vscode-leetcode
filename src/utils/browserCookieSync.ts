import { randomUUID } from 'node:crypto';
import { createServer } from 'node:http';
import { getuid } from 'node:process';
import * as vscode from 'vscode';
import { urls } from '../shared';
import { extractCookie } from './toolUtils';

export function receiveBrowserCookie(token: vscode.CancellationToken): Promise<string | undefined> {
	if (token.isCancellationRequested) {
		return Promise.resolve(undefined);
	}

	const uid = getuid?.();
	if (uid === undefined) {
		return Promise.reject(new Error('Browser sync requires a local Linux session.'));
	}

	// The Linux user runtime directory is accessible only to its owner.
	const socketPath = `/run/user/${uid}/leetnotion-browser-${randomUUID()}.sock`;
	return new Promise((resolve, reject) => {
		let received = false;
		const server = createServer(async (request, response) => {
			const size = Number(request.headers['content-length']);
			if (request.method !== 'POST' || request.url !== '/sync' || !(size > 0 && size <= 8192)) {
				response.writeHead(400).end();
				return;
			}

			try {
				const chunks: Buffer[] = [];
				for await (const chunk of request) {
					chunks.push(chunk);
				}
				const cookie = Buffer.concat(chunks).toString('utf8');
				const { csrf, session } = extractCookie(cookie);
				if (!csrf || !session || /[\r\n]/.test(cookie)) {
					response.writeHead(400).end();
					return;
				}
				if (received) {
					response.writeHead(409).end();
					return;
				}
				received = true;
				response.writeHead(204).end(() => {
					cleanup();
					resolve(cookie);
				});
			} catch {
				response.destroy();
			}
		});
		server.setTimeout(5000, (socket) => socket.destroy());

		const cleanup = () => {
			clearTimeout(timeout);
			cancellation.dispose();
			server.close();
			server.closeAllConnections();
		};
		const fail = (error: unknown) => {
			cleanup();
			reject(error);
		};
		const timeout = setTimeout(
			() => fail(new Error('Browser sync timed out. Start sign-in again.')),
			300_000,
		);
		const cancellation = token.onCancellationRequested(() => {
			cleanup();
			resolve(undefined);
		});

		server.once('error', fail);
		server.listen(socketPath, async () => {
			try {
				const opened = await vscode.env.openExternal(vscode.Uri.parse(urls.login));
				if (!opened) {
					vscode.window.showWarningMessage('Open leetcode.com in Zen to complete sign-in.');
				}
			} catch (error) {
				fail(error);
			}
		});
	});
}
