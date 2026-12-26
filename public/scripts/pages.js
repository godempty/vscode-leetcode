function element(tag, className, text) {
	const el = document.createElement(tag);
	if (className) el.className = className;
	if (text != null) el.textContent = text;
	return el;
}

function action(text, handler, className = '') {
	const el = element('button', className, text);
	el.type = 'button';
	el.onclick = handler;
	return el;
}

function picker(label, choices, current) {
	const select = element('select');
	select.setAttribute('aria-label', label);
	for (const { name, id } of choices) select.add(new Option(name, id, false, id === current));
	return select;
}

function authorLine({ author, avatar }, stats) {
	const name = author?.trim() || 'Anonymous';
	const line = element('small', stats ? 'solution-author' : 'solution-author byline');
	const icon = element('span', 'author-avatar');
	icon.setAttribute('aria-hidden', 'true');
	const initial = Array.from(name)[0].toUpperCase();
	if (avatar) {
		const image = element('img');
		image.alt = '';
		image.loading = 'lazy';
		image.decoding = 'async';
		image.referrerPolicy = 'no-referrer';
		image.onerror = () => image.replaceWith(initial);
		image.src = avatar;
		icon.append(image);
	} else {
		icon.textContent = initial;
	}
	const label = element('span', 'author-name', name);
	label.title = name;
	line.append(icon, label);
	if (stats) line.append(element('span', 'solution-counts', ' · ' + stats));
	return line;
}

function localTime(timestamp) {
	return new Date(Number(timestamp) * 1000).toLocaleString(undefined, {
		dateStyle: 'medium',
		timeStyle: 'short',
	});
}

export function setupPages(main, config, send, request, setReading, { state, save }) {
	const description = document.getElementById('description');
	const reader = document.getElementById('reader');
	const tabs = document.querySelectorAll('header [data-page]');
	const languageName = (id) => config.languages.find((lang) => lang.id === id)?.name || id;
	const views = new Map([['description', description]]);
	const scroll = new Map();
	let current = 'description';
	let requestId = 0;
	const pending = new Map();

	function load(query, target, render) {
		const id = ++requestId;
		const loading = element('div', 'page-note', 'Loading…');
		loading.setAttribute('role', 'status');
		target.replaceChildren(loading);
		pending.set(id, (data) => {
			if (!loading.parentNode) return;
			if (data.error) {
				loading.textContent = data.error;
				loading.append(action('Retry', () => load(query, target, render), 'text-action'));
				return;
			}
			loading.remove();
			render(data);
		});
		request({ ...query, requestId: id });
	}

	function open(page) {
		if (config.live && page !== 'description' && !(page === 'submission' && views.has(page)))
			return;
		if (
			!['description', 'editorial', 'solutions', 'submissions', 'solution', 'submission'].includes(
				page,
			)
		)
			return;
		const section = config.live
			? page
			: page === 'solution'
				? 'solutions'
				: page === 'submission'
					? 'submissions'
					: page;
		scroll.set(current, main.scrollTop);
		current = page;
		for (const tab of tabs) tab.setAttribute('aria-pressed', String(tab.dataset.page === section));
		if (description.hidden !== (page !== 'description')) setReading(page !== 'description');
		description.hidden = page !== 'description';
		reader.hidden = !description.hidden;
		if (page !== 'description') {
			if (!views.has(page)) {
				const view = element('div', 'reader-page');
				views.set(page, view);
				if (page === 'editorial') load({ page }, view, (data) => article(view, data.article, true));
				else list(view, page);
			}
			reader.replaceChildren(views.get(page));
			updateCodeStyle();
		}
		main.scrollTop = scroll.get(page) || 0;
	}

	function detail(page, id, submitted, source) {
		const parent = config.live ? 'description' : page === 'solution' ? 'solutions' : 'submissions';
		const view = element('div', 'reader-page');
		view.append(
			action(
				config.live
					? '← Description'
					: parent === 'solutions'
						? '← All solutions'
						: '← All submissions',
				() => open(parent),
				'back',
			),
		);
		const body = element('div');
		view.append(body);
		views.set(page, view);
		scroll.delete(page);
		open(page);
		if (submitted) submission(body, submitted, true);
		else
			load({ page, id: String(id), source }, body, (data) =>
				page === 'solution'
					? article(body, data.article, false)
					: submission(body, data.detail, false),
			);
	}

	function list(view, page) {
		const community = page === 'solutions';
		const head = element('div', 'page-head');
		const title = element('h2', null, community ? 'Solutions' : 'Submissions');
		const rows = element('div', 'entries');
		const more = element('div', 'more');
		const filters = element('form', 'filters');
		const language = picker(
			'Language',
			[{ id: '', name: 'All languages' }, ...config.languages],
			config.language,
		);
		const source = picker(
			'Solutions source',
			[
				{ id: 'cn', name: '力扣中國站' },
				{ id: 'global', name: 'LeetCode.com' },
			],
			'cn',
		);
		const sort = picker('Sort solutions', [
			{ id: 'votes', name: 'Recommended' },
			{ id: 'recent', name: 'Newest' },
		]);
		const search = element('input');
		search.type = 'search';
		search.placeholder = 'Search solutions';
		search.setAttribute('aria-label', search.placeholder);
		const reload = () => {
			rows.replaceChildren();
			next();
		};
		function next() {
			const offset = rows.childElementCount;
			const query = { page, offset };
			if (community)
				Object.assign(query, {
					source: source.value,
					language: language.value,
					recent: sort.value === 'recent',
					search: search.value.trim(),
				});
			load(query, more, ({ items, hasNext }) => {
				if (!offset && !items.length) {
					const empty = element(
						'div',
						'page-note',
						community ? 'No solutions found.' : 'No submissions for this problem yet.',
					);
					if (community && (language.value || search.value))
						empty.append(
							action(
								'Show all languages',
								() => {
									language.value = '';
									search.value = '';
									reload();
								},
								'text-action',
							),
						);
					more.append(empty);
				}
				for (const item of items) {
					const row = action(
						'',
						() => detail(community ? 'solution' : 'submission', item.id, undefined, query.source),
						'entry',
					);
					if (community) {
						row.append(element('strong', null, item.title));
						const tags = element('div', 'chips');
						for (const tag of item.tags.slice(0, 5)) tags.append(element('span', null, tag));
						if (tags.childElementCount) row.append(tags);
						const votes = item.votes + (item.votes === 1 ? ' vote' : ' votes');
						const views = item.views + (item.views === 1 ? ' view' : ' views');
						row.append(authorLine(item, votes + ' · ' + views));
					} else {
						const status = element(
							'strong',
							item.statusDisplay === 'Accepted' ? 'passed' : 'failed',
							item.statusDisplay,
						);
						row.append(status, element('small', null, localTime(item.timestamp)));
						row.append(
							element(
								'span',
								'metrics',
								[languageName(item.lang), item.runtime, item.memory]
									.filter((value) => value && value !== 'N/A')
									.join('  ·  '),
							),
						);
					}
					rows.append(row);
				}
				if (hasNext) more.append(action('Load more', next, 'text-action'));
			});
		}
		head.append(title);
		if (community) {
			source.onchange = () => {
				search.value = '';
				sort.options[0].text = source.value === 'cn' ? 'Recommended' : 'Most votes';
				reload();
			};
			head.append(source);
		}
		head.append(action('↻ Refresh', reload));
		view.append(head);
		if (community) {
			filters.append(search, language, sort);
			filters.onsubmit = (event) => {
				event.preventDefault();
				reload();
			};
			language.onchange = sort.onchange = reload;
			search.onsearch = () => {
				if (!search.value) reload();
			};
			view.append(filters);
		}
		view.append(rows, more);
		reload();
	}

	// Use one row per source line so a wrapped continuation keeps its indent.
	// Keep newlines and whitespace in the DOM so Copy gets the exact source.
	function prepareCode(pre) {
		const code = pre.querySelector('code');
		if (!code || code.classList.contains('lined')) return;
		const walker = document.createTreeWalker(code, NodeFilter.SHOW_TEXT);
		const rows = document.createDocumentFragment();
		let content;
		let count = 0;
		for (let node = walker.nextNode(); node; node = walker.nextNode()) {
			const parts = node.data.split('\n');
			for (let i = 0; i < parts.length; i++) {
				if (i) {
					rows.append('\n');
					content = null;
				}
				if (!content && (parts[i] || i < parts.length - 1)) {
					const row = element('span', 'source-line');
					row.dataset.line = ++count;
					content = element('span', 'line-text');
					row.append(content);
					rows.append(row);
					const indent = parts[i].match(/^[ \t]+/)?.[0];
					if (indent) {
						content.style.setProperty('--indent', indent.replace(/\t/g, '    ').length);
						content.append(element('span', 'indent', indent));
						parts[i] = parts[i].slice(indent.length);
					}
				}
				if (!parts[i]) continue;
				// Prefer breaking at argument boundaries before splitting an identifier.
				let token = document.createDocumentFragment();
				for (const part of parts[i].split(/(?<=[,(])/)) {
					token.append(part);
					if (/[,(]$/.test(part)) token.append(element('wbr'));
				}
				// A highlight token (such as a block comment) may span several rows.
				for (let owner = node.parentElement; owner !== code; owner = owner.parentElement) {
					const span = owner.cloneNode(false);
					span.append(token);
					token = span;
				}
				content.append(token);
			}
		}
		code.classList.add('lined');
		if (count > 10) code.classList.add('numbered');
		code.replaceChildren(rows);
	}

	const narrow = window.matchMedia('(max-width: 480px)');
	narrow.addEventListener('change', updateCodeStyle);
	const wraps = () => state.codeWrap ?? narrow.matches;
	function codeFont() {
		const editorSize =
			parseFloat(getComputedStyle(reader).getPropertyValue('--vscode-editor-font-size')) || 16;
		const article = current === 'solution' || current === 'editorial';
		const key = article ? 'articleCodeSize' : 'codeSize';
		const base = Math.max(16, article ? Math.min(editorSize, 18) : editorSize);
		return { key, base, size: state[key] ?? base };
	}

	function updateCodeStyle() {
		const { size, base } = codeFont();
		reader.style.setProperty('--code-size', size + 'px');
		reader.classList.toggle('wrap-code', wraps());
		for (const bar of reader.querySelectorAll('.code-bar')) {
			bar.querySelector('.size-down').disabled = size <= 12;
			bar.querySelector('.size-up').disabled = size >= Math.max(32, base);
			bar.querySelector('.size-reset').textContent = size;
			bar.querySelector('.wrap').setAttribute('aria-pressed', wraps());
		}
	}

	function addCodeTools(blocks, switches) {
		const wrap = element('div', 'snippet');
		const bar = element('div', 'code-bar');
		const adjust = (step) => {
			const { key, size } = codeFont();
			state[key] = step ? size + step : undefined;
			updateCodeStyle();
			save();
		};
		const control = (label, tooltip, handler, cls) => {
			const button = action(label, handler, cls);
			button.title = tooltip;
			button.setAttribute('aria-label', tooltip);
			return button;
		};
		const size = element('div', 'code-size');
		size.append(
			control('−', 'Decrease code font size', () => adjust(-1), 'size-down'),
			control('', 'Reset code font size', () => adjust(0), 'size-reset'),
			control('+', 'Increase code font size', () => adjust(1), 'size-up'),
		);
		const toggle = control(
			'',
			'Wrap lines',
			() => {
				state.codeWrap = !wraps();
				updateCodeStyle();
				save();
			},
			'wrap',
		);
		const copy = control(
			'',
			'Copy code',
			() => {
				send('copy', blocks.find((block) => !block.hidden).textContent);
				copy.classList.add('copied');
				copy.lastElementChild.textContent = 'Copied';
				setTimeout(() => {
					copy.classList.remove('copied');
					copy.lastElementChild.textContent = 'Copy';
				}, 1400);
			},
			'copy',
		);
		const icon = (path) =>
			`<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"><path d="${path}"/></svg>`;
		toggle.innerHTML = icon('M3 5h18M3 11h14a4 4 0 0 1 0 8h-4m3-3-3 3 3 3M3 17h4');
		copy.innerHTML = icon('M9 9h12v12H9zM15 6V3H3v12h3') + '<span>Copy</span>';
		for (const pre of blocks) pre.tabIndex = 0;
		if (blocks.length === 1) prepareCode(blocks[0]);
		bar.append(switches, size, toggle, copy);
		blocks[0].before(wrap);
		wrap.append(bar, ...blocks);
	}

	function article(body, doc, official) {
		if (!doc?.html) {
			body.append(
				element(
					'div',
					'page-note',
					doc?.locked
						? 'This article is restricted for your LeetCode account.'
						: 'No written article available.',
				),
			);
			if (official)
				body.append(action('Browse community solutions', () => open('solutions'), 'text-action'));
			return;
		}
		body.append(element('h1', null, doc.title || 'Editorial'));
		if (!official || doc.author) body.append(authorLine(doc));
		const text = element('div', 'article-text');
		// Only insert HTML produced by our Markdown renderer with raw HTML disabled.
		text.innerHTML = doc.html;
		body.append(text);
		for (const math of text.querySelectorAll('.tex')) {
			window.katex.render(math.textContent, math, {
				displayMode: math.tagName === 'DIV',
				throwOnError: false,
				maxSize: 20,
			});
		}
		const langOf = (pre) =>
			pre?.querySelector('code')?.className.match(/language-([^ ]+)/)?.[1] || '';
		for (const pre of text.querySelectorAll('pre')) {
			if (pre.closest('.snippet')) continue;
			const blocks = [pre];
			const langs = [langOf(pre)];
			let next = pre.nextElementSibling;
			while (langs[0] && next?.tagName === 'PRE' && langOf(next) && !langs.includes(langOf(next))) {
				blocks.push(next);
				langs.push(langOf(next));
				next = next.nextElementSibling;
			}
			const labels = langs.map((lang) => {
				const id = lang.toLowerCase();
				if (id === 'py') return 'Python3';
				if (id === 'c++') return 'C++';
				if (id === 'go') return 'Go';
				return languageName(id) || 'Code';
			});
			if (blocks.length === 1) {
				addCodeTools(blocks, element('span', null, labels[0]));
				continue;
			}
			const preferred = languageName(config.language)?.toLowerCase();
			const selected = Math.max(
				0,
				labels.findIndex((label) => label.toLowerCase() === preferred),
			);
			const select = picker(
				'Code language',
				labels.map((name, i) => ({ id: String(i), name })),
				String(selected),
			);
			addCodeTools(blocks, select);
			select.onchange = () =>
				blocks.forEach((block, i) => {
					block.hidden = i !== select.selectedIndex;
					if (!block.hidden) prepareCode(block);
				});
			select.onchange();
		}
		updateCodeStyle();
	}

	function submission(body, item, latest) {
		const passed = item.statusDisplay === 'Accepted';
		const heading = element('div', 'verdict');
		heading.append(element('h2', passed ? 'passed' : 'failed', item.statusDisplay));
		if (item.totalTestcases)
			heading.append(
				element('span', null, item.totalCorrect + ' / ' + item.totalTestcases + ' cases passed'),
			);
		body.append(
			heading,
			element(
				'small',
				'byline',
				[languageName(item.lang), localTime(item.timestamp)].join('  ·  '),
			),
		);
		const stats = element('div', 'performance');
		for (const [label, value, percent] of [
			['Runtime', item.runtime, item.runtimePercentile],
			['Memory', item.memory, item.memoryPercentile],
		]) {
			if (!value || value === 'N/A') continue;
			const stat = element('div');
			stat.append(element('small', null, label), element('strong', null, value));
			if (Number(percent) > 0)
				stat.append(element('small', null, 'Beats ' + Number(percent).toFixed(2) + '%'));
			stats.append(stat);
		}
		if (stats.children.length) body.append(stats);
		if (config.live)
			body.append(
				element(
					'small',
					'byline',
					'Contest submission #' + item.id + ' · Verify the official standings on LeetCode.',
				),
			);
		if (latest && !config.live)
			body.append(action('Full report', () => send('submissionReport'), 'text-action'));
		const fields = [
			['Compile error', item.compileError],
			['Runtime error', item.runtimeError],
			['Last input', item.lastTestcase],
			['Stdout', item.stdOutput],
			['Output', item.codeOutput],
			['Expected', item.expectedOutput],
		];
		for (const [label, value] of passed ? [] : fields) {
			const str = Array.isArray(value) ? value.join('\n') : value;
			if (str == null || str === '') continue;
			body.append(element('h3', null, label), element('pre', 'diagnostic', str));
		}
		if (item.code != null) {
			const pre = element('pre');
			const code = element('code');
			if (item.highlighted) code.innerHTML = item.highlighted;
			else code.textContent = item.code;
			pre.append(code);
			body.append(pre);
			addCodeTools([pre], element('span', null, languageName(item.lang) || 'Code'));
			updateCodeStyle();
		}
	}

	for (const tab of tabs) tab.onclick = () => open(tab.dataset.page);
	main.addEventListener('click', (event) => {
		const link = event.target.closest('a[href]');
		if (!link) return;
		if (config.live) return event.preventDefault();
		const href = link.getAttribute('href');
		if (!URL.canParse(href, 'https://leetcode.com/')) return event.preventDefault();
		const url = new URL(href, 'https://leetcode.com/');
		if (!['https:', 'http:'].includes(url.protocol)) return event.preventDefault();
		if (!/(^|\.)leetcode\.(com|cn)$/.test(url.hostname)) return;
		event.preventDefault();
		const match = url.pathname.match(
			/^\/problems\/([^/]+)(?:\/(editorial|solutions|submissions))?/,
		);
		if (match?.[1] === config.slug) open(match[2] || 'description');
		else if (match) send('question', match[1]);
		else if (url.hash) document.getElementById(url.hash.slice(1))?.scrollIntoView();
	});
	open(config.page || 'description');
	return {
		open,
		receive(data) {
			if (data.command === 'navigate') open(data.page);
			if (data.command === 'page') {
				const done = pending.get(data.requestId);
				pending.delete(data.requestId);
				done?.(data);
			}
			if (data.command === 'submitted') {
				if (config.live) document.querySelector('header [data-page="submission"]').hidden = false;
				views.delete('submissions');
				scroll.delete('submissions');
				detail('submission', data.detail.id, data.detail);
			}
		},
	};
}
