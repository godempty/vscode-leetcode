import * as vscode from 'vscode';
import { leetCodeTreeDataProvider } from '../explorer/LeetCodeTreeDataProvider';
import { leetCodeTreeItemDecorationProvider } from '../explorer/LeetCodeTreeItemDecorationProvider';
import { globalState } from '../globalState';
import { leetCodeChannel } from '../leetCodeChannel';
import { leetcodeClient } from '../leetCodeClient';
import { sessionManager } from '../sessionManager';
import { ProblemState } from '../shared';
import { handleError } from '../utils/errorUtils';
import { getActiveFilePath } from '../utils/workspaceUtils';
import { leetCodePreviewProvider } from '../webview/leetCodePreviewProvider';
import { leetCodeSubmissionProvider } from '../webview/leetCodeSubmissionProvider';
import { readSolution } from './solution';

export async function submitSolution(uri?: vscode.Uri, expectedSlug?: string): Promise<void> {
	const filePath = uri?.fsPath ?? (await getActiveFilePath());
	if (!filePath) {
		return;
	}

	try {
		const { node, lang, code } = await readSolution(filePath);
		const { slug, questionId, id: nodeId } = node;
		if (expectedSlug && slug !== expectedSlug) {
			throw new Error('This file belongs to another problem. Reopen the matching solution.');
		}

		leetCodeChannel.appendLine(`[Submit] file: ${filePath}`);
		leetCodeChannel.appendLine(`[Submit] slug: ${slug}, lang: ${lang}, questionId: ${questionId}`);

		const result = await vscode.window.withProgress(
			{ location: vscode.ProgressLocation.Notification, title: 'Submitting to LeetCode...' },
			() => leetcodeClient.submitCode(slug, lang, questionId, code),
		);

		if (!leetCodePreviewProvider.showSubmission(filePath, slug, result, code)) {
			leetCodeSubmissionProvider.show(result, false, undefined, code, slug, node.name);
		}
		if (result.ok && nodeId === globalState.getDailyProblem()) {
			await globalState.markDailyChallengeCompleted();
			leetCodeTreeItemDecorationProvider.refresh();
		}

		// Update session-local status
		if (!sessionManager.isDefaultSession()) {
			await sessionManager.updateProblemStatus(
				nodeId,
				result.ok ? ProblemState.AC : ProblemState.NotAC,
			);
		}
	} catch (error) {
		await handleError(error, 'submit the solution');
		return;
	}

	leetCodeTreeDataProvider.refresh();
}
