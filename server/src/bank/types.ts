export type Difficulty = 1 | 2 | 3 | 4 | 5;

export type Category =
  | "基础概念"
  | "记忆与检索"
  | "框架与工程"
  | "系统设计"
  | "开放讨论";

export interface Question {
  id: number;
  category: Category;
  title: string;
  difficulty: Difficulty;
  keywords: string[];
  answer: string;
}
