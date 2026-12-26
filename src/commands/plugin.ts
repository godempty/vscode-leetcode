import { chmod, copy } from 'fs-extra';
import { execFile } from 'node:child_process';
import * as path from 'node:path';
import { promisify } from 'node:util';
import * as vscode from 'vscode';
import { leetCodeTreeDataProvider } from '../explorer/LeetCodeTreeDataProvider';
import { IQuickItemEx, SortingStrategy } from '../shared';
import { handleError } from '../utils/errorUtils';

const SORT_ORDER: SortingStrategy[] = [
	SortingStrategy.None,
	SortingStrategy.AcceptanceRateAsc,
	SortingStrategy.AcceptanceRateDesc,
];

export async function switchSortingStrategy(): Promise<void> {
	const currentStrategy: SortingStrategy = getSortingStrategy();
	const picks: Array<IQuickItemEx<string>> = [];
	picks.push(
		...SORT_ORDER.map((s: SortingStrategy) => {
			return {
				label: `${currentStrategy === s ? '$(check)' : '    '} ${s}`,
				value: s,
			};
		}),
	);

	const choice: IQuickItemEx<string> | undefined = await vscode.window.showQuickPick(picks);
	if (!choice || choice.value === currentStrategy) {
		return;
	}

	const leetCodeConfig: vscode.WorkspaceConfiguration =
		vscode.workspace.getConfiguration('leetnotion');
	await leetCodeConfig.update('problems.sortStrategy', choice.value, true);
	await leetCodeTreeDataProvider.refresh();
}

export function getSortingStrategy(): SortingStrategy {
	const leetCodeConfig: vscode.WorkspaceConfiguration =
		vscode.workspace.getConfiguration('leetnotion');
	return leetCodeConfig.get<SortingStrategy>('problems.sortStrategy', SortingStrategy.None);
}

export async function setupBrowserSync(context: vscode.ExtensionContext): Promise<void> {
	if (process.platform !== 'linux' || vscode.env.remoteName) {
		vscode.window.showWarningMessage(
			'Open a local VS Code window on Linux to set up Browser Sync.',
		);
		return;
	}

	const action = 'Set Up and Copy Path';
	const choice = await vscode.window.showInformationMessage(
		'Set up Leetcode Browser Sync for Zen or Firefox?',
		{
			modal: true,
			detail:
				'This registers the local helper in ~/.mozilla/native-messaging-hosts and copies the browser add-on manifest path to your clipboard.',
		},
		action,
	);
	if (choice !== action) return;

	try {
		// The browser needs stable paths when VS Code replaces a versioned extension directory.
		const storage = context.globalStorageUri.fsPath;
		const addon = path.join(storage, 'browser-sync');
		const helper = path.join(storage, 'install-browser-sync.py');
		await copy(context.asAbsolutePath('browser-sync'), addon);
		await copy(context.asAbsolutePath('scripts/install-browser-sync.py'), helper);
		await chmod(helper, 0o700);
		await promisify(execFile)('python3', ['-I', helper, '--install'], { cwd: storage });
		await vscode.env.clipboard.writeText(path.join(addon, 'manifest.json'));
		vscode.window.showInformationMessage(
			'Path copied. Open about:debugging#/runtime/this-firefox in Zen or Firefox, choose “Load Temporary Add-on” and paste the path.',
		);
	} catch (error) {
		const failure = error as NodeJS.ErrnoException;
		if (failure?.code === 'ENOENT' && failure.path === 'python3') {
			vscode.window.showErrorMessage(
				'Install Python 3, then run Leetcode: Set Up Browser Sync again.',
			);
			return;
		}
		await handleError(error, 'set up Browser Sync');
	}
}
