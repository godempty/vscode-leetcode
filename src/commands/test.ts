import * as vscode from 'vscode';
import { handleError } from '../utils/errorUtils';
import { getDescriptionConfiguration } from '../utils/settingUtils';
import { getActiveFilePath } from '../utils/workspaceUtils';
import { leetCodePreviewProvider } from '../webview/leetCodePreviewProvider';
import { readSolution } from './solution';

export async function testSolution(uri?: vscode.Uri): Promise<void> {
	try {
		const filePath = uri?.fsPath ?? (await getActiveFilePath());
		if (!filePath) return;

		const { node } = await readSolution(filePath);
		const question = await leetCodePreviewProvider.getQuestion(node);
		leetCodePreviewProvider.show(question, node, {
			sideMode: true,
			filePath,
			run: true,
			testsOnly: !node.contest && !getDescriptionConfiguration().showInWebview,
		});
	} catch (error) {
		await handleError(error, 'test the solution');
	}
}
