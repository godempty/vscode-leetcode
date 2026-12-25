import * as vscode from 'vscode';
import { explorerNodeManager } from '../explorer/explorerNodeManager';
import { IProblem } from '../shared';
import {
	extractCode,
	legacySolutionInfo,
	rememberSolution,
	removeLeetCodeMarkers,
	solutionInfo,
} from '../utils/problemUtils';
import { getCodeFooter, getCodeHeader } from '../utils/settingUtils';

export async function readSolution(filePath: string) {
	const document = await vscode.workspace.openTextDocument(vscode.Uri.file(filePath));
	const source = document.getText();
	const info = solutionInfo(filePath, source);
	const node: IProblem | undefined =
		info?.contestProblem ?? (info && explorerNodeManager.getNodeById(info.id));
	if (!node?.slug || !node.questionId || !info?.lang) {
		throw new Error('Could not identify the solution. Open the file from the Leetcode explorer.');
	}
	const lang = info.lang;
	const code = extractCode(source, getCodeHeader(lang), getCodeFooter(lang));
	return { node, lang, code };
}

export async function cleanSolution(editor: vscode.TextEditor): Promise<void> {
	const document = editor.document;
	const source = document.getText();
	const info = legacySolutionInfo(source);
	if (!info) {
		vscode.window.showInformationMessage('No LeetCode markers found in this file.');
		return;
	}
	const range = new vscode.Range(document.positionAt(0), document.positionAt(source.length));
	await rememberSolution(document.uri.fsPath, solutionInfo(document.uri.fsPath, source) ?? info);
	if (
		document.getText() !== source ||
		!(await editor.edit((edit) => edit.replace(range, removeLeetCodeMarkers(source))))
	) {
		vscode.window.showWarningMessage('The solution changed. Try removing the markers again.');
	}
}
