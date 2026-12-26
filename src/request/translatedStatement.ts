import sanitizeHtml from 'sanitize-html';

interface ChineseQuestion {
	titleSlug: string;
	translatedTitle?: string;
	translatedContent?: string;
}

let toTraditional: (text: string) => string;

export async function translatedStatement(question: ChineseQuestion | null, slug: string) {
	if (question?.titleSlug !== slug || !question.translatedContent?.trim()) return null;
	// Load the dictionary only when someone requests a Chinese statement.
	toTraditional ??= (await import('opencc-js/cn2t')).Converter({ from: 'cn', to: 'twp' });
	const html = sanitizeHtml(question.translatedContent, {
		allowedTags: [
			'p',
			'br',
			'hr',
			'div',
			'span',
			'em',
			'i',
			'strong',
			'b',
			'u',
			's',
			'sub',
			'sup',
			'pre',
			'code',
			'var',
			'blockquote',
			'ul',
			'ol',
			'li',
			'table',
			'thead',
			'tbody',
			'tfoot',
			'th',
			'tr',
			'td',
			'a',
			'img',
		],
		allowedClasses: { '*': ['example', 'example-io', 'example-block'] },
		allowedAttributes: {
			a: ['href', 'title'],
			img: ['src', 'alt', 'width', 'height'],
			td: ['colspan', 'rowspan'],
			th: ['colspan', 'rowspan'],
			ol: ['start'],
		},
		allowedSchemes: ['https', 'http'],
		allowProtocolRelative: false,
		textFilter: (text, tag) =>
			tag === 'code' ? text : toTraditional(text).replace(/示例(?=\s*\d)/g, '範例'),
	});
	if (!html.trim()) return null;
	return { title: toTraditional(question.translatedTitle || ''), html };
}
