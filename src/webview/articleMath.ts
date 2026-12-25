import type MarkdownIt from 'markdown-it';

// Keep TeX out of Markdown's heading, emphasis, link and escape rules.
// The webview renders the escaped text with the same KaTeX used for problem statements.
export function articleMath(md: MarkdownIt.MarkdownIt): void {
	md.block.ruler.before(
		'lheading',
		'display_math',
		(state, start, end, silent) => {
			if (!state.env?.article || state.sCount[start] - state.blkIndent >= 4) return false;
			const line = (i: number) =>
				state.src.slice(state.bMarks[i] + state.tShift[i], state.eMarks[i]).trimEnd();
			const first = line(start);
			const open = first.match(/^([$]{6}|[$]{2}(?![$])|\\\[)/)?.[0];
			if (!open) return false;
			const close = open === '\\[' ? '\\]' : open;
			let last = start;
			let rest = first.slice(open.length);
			while (!rest.includes(close)) {
				last++;
				if (last >= end || state.isEmpty(last) || state.sCount[last] < state.blkIndent)
					return false;
				rest = line(last);
			}
			// Two formulas on one line belong to the inline parser.
			if (rest.indexOf(close) + close.length !== rest.length) return false;
			if (silent) return true;
			const token = state.push('display_math', 'div', 0);
			token.content = state
				.getLines(start, last + 1, state.blkIndent, false)
				.trim()
				.slice(open.length, -close.length)
				.trim();
			token.map = [start, last + 1];
			state.line = last + 1;
			return true;
		},
		{ alt: ['paragraph'] },
	);

	md.inline.ruler.before('escape', 'inline_math', (state, silent) => {
		if (!state.env?.article) return false;
		const { src, pos, posMax } = state;
		if (src[pos] !== '$' && src[pos] !== '\\') return false;
		const open = src.slice(pos, pos + 6).match(/^([$]{1,6}|\\[([])/)?.[0];
		if (!open) return false;
		const close = open === '\\(' ? '\\)' : open === '\\[' ? '\\]' : open;
		const start = pos + open.length;
		let end = src.indexOf(close, start);
		while (end !== -1 && src[end - 1] === '\\' && src[end - 2] !== '\\') {
			end = src.indexOf(close, end + close.length);
		}
		if (end <= start || end + close.length > posMax) return false;
		if (open === '$' && /\d/.test(src[end + 1] || '') && /\s/.test(src[end - 1])) return false;
		if (!silent) {
			const token = state.push('inline_math', 'span', 0);
			token.content = src.slice(start, end);
		}
		state.pos = end + close.length;
		return true;
	});

	md.renderer.rules.display_math = md.renderer.rules.inline_math = (tokens, index) => {
		const { tag, content } = tokens[index];
		return `<${tag} class="tex">${md.utils.escapeHtml(content)}</${tag}>`;
	};
}
