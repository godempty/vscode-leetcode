import type { QuestionDetailQuestion } from '@leetnotion/leetcode-api';
import * as fse from 'fs-extra';
import * as he from 'he';
import * as _ from 'lodash';
import * as path from 'path';
import { globalState } from '../globalState';
import { IProblem, langExt } from '../shared';

export function genFileExt(language: string): string {
	const ext: string | undefined = langExt.get(language);
	if (!ext) {
		throw new Error(`The language "${language}" is not supported.`);
	}
	return ext;
}

export function genFileName(node: IProblem, language: string): string {
	const slug: string = node.slug || _.kebabCase(node.name);
	const ext: string = genFileExt(language);
	return `${node.id}.${slug}.${ext}`;
}

export function buildCodeTemplate(
	problem: Pick<QuestionDetailQuestion, 'codeSnippets' | 'content'>,
	language: string,
	showDescriptionInComment: boolean,
): string {
	const snippet = problem.codeSnippets?.find((s) => s.langSlug === language);
	if (!snippet) {
		throw new Error(`No ${language} template is available for this problem.`);
	}
	const code = snippet.code.trimEnd() + '\n';
	if (!showDescriptionInComment || !problem.content) {
		return code;
	}

	const prefix = ['python', 'python3', 'ruby', 'bash'].includes(language)
		? '#'
		: language === 'mysql'
			? '--'
			: '//';
	const description = he.decode(problem.content.replace(/<sup>/g, '^').replace(/<[^>]+>/g, ''));
	return (
		description
			.trim()
			.split(/\r?\n/)
			.map((line) => `${prefix} ${line}`.trimEnd())
			.join('\n') +
		'\n\n' +
		code
	);
}

interface SolutionInfo {
	id: string;
	lang: string;
}

export function legacySolutionInfo(content: string): SolutionInfo | undefined {
	const match = content.match(
		/^[ \t]*(?:\/\/|#|--|\*)[ \t]*@lc[ \t]+app=\S+[ \t]+id=(\S+)[ \t]+lang=(\S+)/m,
	);
	return match ? { id: match[1], lang: match[2] } : undefined;
}

// Remember custom filenames and languages that share a file extension outside the solution tree.
export async function rememberSolution(filePath: string, info: SolutionInfo): Promise<void> {
	await globalState.update(`solution:${filePath}`, info);
}

export function knownSolution(filePath: string, content: string): SolutionInfo | undefined {
	return (
		legacySolutionInfo(content) ??
		(globalState.get(`solution:${filePath}`) as SolutionInfo | undefined)
	);
}

export function solutionInfo(filePath: string, content: string): SolutionInfo | undefined {
	return knownSolution(filePath, content) ?? infoFromFileName(filePath);
}

export function infoFromFileName(filePath: string): SolutionInfo | undefined {
	const id = path.basename(filePath).match(/^(\d+)\./)?.[1];
	const ext = path.extname(filePath).slice(1);
	const lang = ext === 'py' ? 'python3' : [...langExt].find(([, value]) => value === ext)?.[0];
	return id && lang ? { id, lang } : undefined;
}

export async function getNodeIdFromFile(filePath: string): Promise<string> {
	return solutionInfo(filePath, await fse.readFile(filePath, 'utf8'))?.id || '';
}

export function removeLeetCodeMarkers(content: string): string {
	const info = legacySolutionInfo(content);
	if (!info) {
		return content;
	}
	const eol = content.includes('\r\n') ? '\r\n' : '\n';
	const lines = content.split(/\r?\n/);
	const header = lines.findIndex((line) => legacySolutionInfo(line));
	const title = lines[header + 2]?.match(/^\s*(?:\/\/|#|--)\s+\[(\d+)\]\s+.+$/);
	const hasTitle = /^\s*(?:\/\/|#|--)\s*$/.test(lines[header + 1]) && title?.[1] === info.id;
	lines.splice(header, hasTitle ? 3 : 1);
	if (lines[header] === '') {
		lines.splice(header, 1);
	}
	return lines
		.filter((line) => !/^\s*(?:\/\/|#|--)\s*@lc code=(start|end)\s*$/.test(line))
		.join(eol);
}

export function extractCode(fileContent: string, header = '', footer = ''): string {
	const lines = fileContent.split(/\r?\n/);
	const start = lines.findIndex((x) => /^\s*(?:\/\/|#|--)\s*@lc code=start\s*$/.test(x));
	const end = lines.findIndex((x) => /^\s*(?:\/\/|#|--)\s*@lc code=end\s*$/.test(x));
	if (start !== -1 && start < end) {
		return lines.slice(start + 1, end).join('\n');
	}

	// Keep configured local scaffolding out of the judge, just as the old markers did.
	let code = lines.join('\n');
	header = header.replace(/\r\n/g, '\n');
	footer = footer.replace(/\r\n/g, '\n');
	if (header && code.startsWith(header)) code = code.slice(header.length);
	if (footer && code.endsWith(footer)) code = code.slice(0, -footer.length);
	return code;
}
