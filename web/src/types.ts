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
export interface MatchResult {
  profile: Profile;
  questions: MatchQuestion[];
}
