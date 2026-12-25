import { basename } from 'path';
import * as vscode from 'vscode';
import { explorerNodeManager } from '../explorer/explorerNodeManager';
import { genFileName, infoFromFileName, knownSolution } from '../utils/problemUtils';
import { getEditorShortcuts } from '../utils/settingUtils';

export class CustomCodeLensProvider implements vscode.CodeLensProvider {
	private onDidChangeCodeLensesEmitter: vscode.EventEmitter<void> = new vscode.EventEmitter<void>();

	get onDidChangeCodeLenses(): vscode.Event<void> {
		return this.onDidChangeCodeLensesEmitter.event;
	}

	public refresh(): void {
		this.onDidChangeCodeLensesEmitter.fire();
	}

	public provideCodeLenses(
		document: vscode.TextDocument,
	): vscode.ProviderResult<vscode.CodeLens[]> {
		const shortcuts: string[] = getEditorShortcuts();
		if (!shortcuts.length) {
			return;
		}

		const filePath = document.uri.fsPath;
		const source = document.getText();
		const known = knownSolution(filePath, source);
		const info = known ?? infoFromFileName(filePath);
		if (!info || info.contestProblem?.contest?.live) return;

		const node = explorerNodeManager.getNodeById(info.id);
		// Avoid showing LeetCode actions on unrelated files with a numeric prefix.
		if (!known && (!node || basename(filePath) !== genFileName(node, info.lang))) return;

		let codeLensLine: number = document.lineCount - 1;
		for (let i: number = document.lineCount - 1; i >= 0; i--) {
			const lineContent: string = document.lineAt(i).text;
			if (lineContent.indexOf('@lc code=end') >= 0) {
				codeLensLine = i;
				break;
			}
		}

		const range: vscode.Range = new vscode.Range(codeLensLine, 0, codeLensLine, 0);
		const codeLens: vscode.CodeLens[] = [];

		if (shortcuts.indexOf('star') >= 0 && node) {
			codeLens.push(
				new vscode.CodeLens(range, {
					title: node.isFavorite ? 'Unstar' : 'Star',
					command: node.isFavorite ? 'leetnotion.removeFavorite' : 'leetnotion.addFavorite',
					arguments: [node],
				}),
			);
		}

		if (shortcuts.indexOf('solution') >= 0) {
			codeLens.push(
				new vscode.CodeLens(range, {
					title: 'Solution',
					command: 'leetnotion.showSolution',
					arguments: [document.uri],
				}),
			);
		}

		if (shortcuts.indexOf('description') >= 0) {
			codeLens.push(
				new vscode.CodeLens(range, {
					title: 'Description',
					command: 'leetnotion.previewProblem',
					arguments: [document.uri],
				}),
			);
		}

		return codeLens;
	}
}

export const customCodeLensProvider: CustomCodeLensProvider = new CustomCodeLensProvider();
