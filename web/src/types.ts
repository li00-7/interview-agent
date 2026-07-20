export interface Profile {
  years: number;
  domain: string;
  skills: string[];
  projects: string[];
  level: number;
}
export interface MatchQuestion {
  id: number;
  category: string;
  title: string;
  difficulty: number;
  keywords: string[];
  reason: string;
  answer: string;
}
export type DeepDiveType = "项目深挖" | "技能深挖" | "场景设计" | "追问引导";
export interface DeepDiveQuestion {
  question: string;
  type: DeepDiveType;
  focusPoint: string;
  referencePoints: string[];
}
export interface MatchResult {
  profile: Profile;
  questions: MatchQuestion[];
  deepDiveQuestions?: DeepDiveQuestion[];
}
