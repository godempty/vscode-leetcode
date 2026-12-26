import {
	CredentialCN,
	type JudgeResult,
	type LeetCodeAdvanced,
	LeetCodeCN,
} from '@leetnotion/leetcode-api';

export type ProblemTab = 'description' | 'editorial' | 'solutions' | 'submissions';

export interface PageRequest {
	requestId: number;
	page: Exclude<ProblemTab, 'description'> | 'solution' | 'submission';
	id?: string;
	language?: string;
	source?: 'cn' | 'global';
	recent?: boolean;
	search?: string;
	offset?: number;
}

interface Submission {
	id: string;
	statusDisplay: string;
	lang: string;
	runtime: string;
	memory: string;
	timestamp: number;
}

interface Article {
	topicId: number | string;
	title: string;
	author?: {
		userName: string;
		userAvatar?: string | null;
		profile?: { realName?: string; userAvatar?: string | null };
	} | null;
	hitCount: number;
	reactions?: { count: number; reactionType: string }[];
	tags?: { name: string; nameTranslated?: string }[];
}

export function solutionAuthor(user: Article['author']) {
	const author = user?.profile?.realName || user?.userName;
	const avatar = user?.profile?.userAvatar || user?.userAvatar;
	if (avatar && /^https:\/\/assets\.leetcode\.(?:cn|com)\//i.test(avatar)) {
		return { author, avatar };
	}
	return { author };
}

const pageSize = 20;
const editorial = `query editorial($slug: String!) {
	ugcArticleOfficialSolutionArticle(questionSlug: $slug) { title canSee content }
}`;

const solutions = `query solutions($slug: String!, $tags: [String!], $search: String, $order: ArticleOrderByEnum, $offset: Int) {
	ugcArticleSolutionArticles(questionSlug: $slug, tagSlugs: $tags, orderBy: $order,
		userInput: $search, first: ${pageSize}, skip: $offset) {
		totalNum
		edges {
			node {
				topicId title hitCount author { userName userAvatar } tags { name }
				reactions { reactionType count }
			}
		}
	}
}`;

const solution = `query solution($id: ID!) {
	ugcArticleSolutionArticle(topicId: $id) { title canSee content author { userName userAvatar } }
}`;

// The Chinese site identifies a solution by its slug rather than a topic number.
const chinaSolutions = `query chinaSolutions($slug: String!, $tags: [String!], $search: String, $order: SolutionArticleOrderBy, $offset: Int) {
    ugcArticleSolutionArticles: questionSolutionArticles(questionSlug: $slug, tagSlugs: $tags, orderBy: $order,
        userInput: $search, first: ${pageSize}, skip: $offset) {
        totalNum
        edges {
            node {
                topicId: slug title hitCount author { userName: username profile { realName userAvatar } }
                tags { name nameTranslated } reactions: reactionsV2 { reactionType count }
            }
        }
    }
}`;

const chinaSolution = `query chinaSolution($id: String!) {
    ugcArticleSolutionArticle: solutionArticle(slug: $id) {
        title canSee content author { userName: username profile { realName userAvatar } }
    }
}`;

const submissions = `query submissions($slug: String!, $offset: Int!, $lastKey: String) {
	submissionList(questionSlug: $slug, offset: $offset, limit: ${pageSize}, lastKey: $lastKey) {
		hasNext lastKey
		submissions { id statusDisplay lang runtime memory timestamp }
	}
}`;

const submission = `query submissionDetails($id: Int!) {
	submissionDetails(submissionId: $id) {
		code totalCorrect totalTestcases runtimePercentile memoryPercentile
		lastTestcase codeOutput expectedOutput stdOutput runtimeError compileError
	}
}`;

export function submissionResult(result: JudgeResult, code: string) {
	return {
		id: result.submission_id,
		statusDisplay: result.ok
			? 'Accepted'
			: result.state && result.state !== 'Accepted'
				? result.state
				: 'Wrong Answer',
		timestamp: Date.now() / 1000,
		lang: result.lang,
		runtime: result.runtime,
		memory: result.memory,
		runtimePercentile: result.runtime_percentile,
		memoryPercentile: result.memory_percentile,
		totalCorrect: result.passed,
		totalTestcases: result.total,
		lastTestcase: result.testcase,
		codeOutput: result.answer,
		expectedOutput: result.expected_answer,
		stdOutput: result.stdout,
		compileError: result.state === 'Runtime Error' ? undefined : result.error,
		runtimeError: result.state === 'Runtime Error' ? result.error : undefined,
		code,
	};
}

// Lists are scoped to the current problem. A webview can only open entries it was shown.
export class ProblemPages {
	private readonly topics = new Set<string>();
	private readonly history = new Map<string, Submission>();
	private lastKey?: string;

	constructor(
		private readonly slug: string,
		private china?: Pick<LeetCodeCN, 'graphql'>,
	) {}

	public async load(api: LeetCodeAdvanced, request: PageRequest) {
		const { page, id, language, offset = 0 } = request;
		const china = (page === 'solution' || page === 'solutions') && request.source === 'cn';
		const query = async (text: string, variables: Record<string, unknown>) => {
			// Await anonymous initialization so a failed connection can be retried.
			// Never send the signed-in .com session to .cn.
			const client = china ? (this.china ??= new LeetCodeCN(await new CredentialCN().init())) : api;
			const { data } = await client.graphql({ query: text, variables });
			if (!data) throw new Error('No response from LeetCode.');
			return data;
		};
		switch (page) {
			case 'editorial':
				return {
					article: (await query(editorial, { slug: this.slug })).ugcArticleOfficialSolutionArticle,
				};
			case 'solutions': {
				const { ugcArticleSolutionArticles: list } = await query(
					china ? chinaSolutions : solutions,
					{
						slug: this.slug,
						offset,
						search: request.search || '',
						tags: language ? [language] : [],
						order: china
							? request.recent
								? 'NEWEST_TO_OLDEST'
								: undefined
							: request.recent
								? 'MOST_RECENT'
								: 'MOST_VOTES',
					},
				);
				if (!Array.isArray(list?.edges)) throw new Error('Could not load solutions.');
				const items = list.edges.map(({ node }: { node: Article }) => {
					this.topics.add((china ? 'cn:' : 'global:') + node.topicId);
					return {
						id: node.topicId,
						title: node.title,
						...solutionAuthor(node.author),
						tags: node.tags?.map((tag) => tag.nameTranslated || tag.name) ?? [],
						votes: node.reactions?.find((r) => r.reactionType === 'UPVOTE')?.count ?? 0,
						views: node.hitCount,
					};
				});
				return { items, hasNext: items.length > 0 && offset + items.length < list.totalNum };
			}
			case 'solution': {
				if (!id || !this.topics.has((china ? 'cn:' : 'global:') + id))
					throw new Error('Unknown solution.');
				const { ugcArticleSolutionArticle: article } = await query(
					china ? chinaSolution : solution,
					{ id },
				);
				return { article };
			}
			case 'submissions': {
				const { submissionList: list } = await query(submissions, {
					slug: this.slug,
					offset,
					lastKey: offset ? this.lastKey : null,
				});
				if (!Array.isArray(list?.submissions))
					throw new Error('Could not load submission history.');
				const items: Submission[] = list.submissions;
				for (const item of items) this.history.set(String(item.id), item);
				this.lastKey = list.lastKey;
				return { items, hasNext: items.length > 0 && list.hasNext };
			}
			case 'submission': {
				const item = id && this.history.get(id);
				if (!item) throw new Error('Unknown submission.');
				const { submissionDetails } = await query(submission, { id: Number(id) });
				if (!submissionDetails) throw new Error('This submission is unavailable.');
				return { detail: { ...item, ...submissionDetails } };
			}
			default:
				throw new Error('Unknown page.');
		}
	}
}
