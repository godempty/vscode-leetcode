const vscode = acquireVsCodeApi();

for (const command of ['analyze', 'debug']) {
	document.getElementById(`${command}Button`)?.addEventListener('click', () => {
		vscode.postMessage({ command });
	});
}
