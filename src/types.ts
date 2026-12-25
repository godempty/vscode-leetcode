import { List, QuestionOfList } from '@leetnotion/leetcode-api';
import {
	ALL_TIME,
	LAST_30_DAYS,
	LAST_3_MONTHS,
	LAST_6_MONTHS,
	MORE_THAN_6_MONTHS,
	ProblemRating,
} from './shared';

export type Mapping = Record<string, string>;

export type TopicTags = Record<string, string[]>;
export type Lists = Array<List>;
export type QuestionsOfList = Array<QuestionOfList>;

export type Sheets = Record<string, Record<string, string[]>>;
export type ListsWithQuestions = Record<string, string[]>;

export type ContestDetail = {
	slug: string;
	title: string;
	startTime: number; // unix seconds
	duration: number; // seconds
};

export type CompanyProblem = string;

export type CompanyDetails =
	| {
			[LAST_30_DAYS]?: CompanyProblem[];
			[LAST_3_MONTHS]?: CompanyProblem[];
			[LAST_6_MONTHS]?: CompanyProblem[];
			[MORE_THAN_6_MONTHS]?: CompanyProblem[];
			[ALL_TIME]?: CompanyProblem[];
	  }
	| CompanyProblem[];

export type CompanyTags = {
	[key: string]: CompanyDetails;
};

export type QuestionCompanyTags = Record<string, string[]>;

export type LeetCodeTree = {
	All?: string[];
	Difficulty?: {
		Easy: string[];
		Medium: string[];
		Hard: string[];
	};
	Tag?: Record<string, string[]>;
	Company?: CompanyTags;
	Contests?: Record<string, string[]>;
	Favorite?: string[];
	Daily?: string[];
	Sheets?: Sheets;
	Lists?: Record<string, string[]>;
};

export type ProblemRatingMap = Record<string, ProblemRating>;
