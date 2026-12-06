/// <reference types="vite/client" />

declare module '@tgdata/constitution.js' {
  export const CONSTITUTION_METADATA: import('@/types').ConstitutionMetadata;
  export const CONSTITUTION_PREAMBLE: import('@/types').PreambleData;
  export const CONSTITUTION_SECTIONS: Array<{
    sectionNumber: number;
    romanNumeral: string;
    titleUz: string;
    titleRu: string;
    titleEn: string;
    sortOrder: number;
  }>;
  export const CONSTITUTION_CHAPTERS: Array<{
    chapterNumber: number;
    sectionNumber: number;
    romanNumeral: string;
    titleUz: string;
    titleRu: string;
    titleEn: string;
    sortOrder: number;
  }>;
  export const CONSTITUTION_ARTICLES: Array<{
    articleNumber: number;
    sectionNumber: number;
    chapterNumber: number | null;
    titleUz: string;
    titleRu: string;
    titleEn: string;
    bodyUz: string;
    bodyRu: string;
    bodyEn: string;
    searchTextUz: string;
    searchTextRu: string;
    searchTextEn: string;
    amendmentNote: string | null;
    sourceUrl: string;
    sourceVersion: string;
    lastVerifiedAt: string;
  }>;
}

declare module '@tgdata/quizzes.js' {
  export const QUIZZES_DATA: Array<{
    slug: string;
    category: string;
    difficulty: 'easy' | 'medium' | 'hard';
    titleUz: string;
    titleRu: string;
    titleEn: string;
    descriptionUz: string;
    descriptionRu: string;
    descriptionEn: string;
    questionCount: number;
    timeLimitSeconds: number;
    isDaily: boolean;
  }>;
  export const QUESTIONS_DATA: Array<{
    quizSlug: string;
    sectionId: number;
    articleNumber: number;
    difficulty: 'easy' | 'medium' | 'hard';
    promptUz: string;
    promptRu: string;
    promptEn: string;
    explanationUz: string;
    explanationRu: string;
    explanationEn: string;
    options: Array<{ uz: string; ru: string; en: string; correct: boolean }>;
  }>;
}

declare module '@tgdata/achievements.js' {
  export const ACHIEVEMENTS_DATA: Array<{
    code: string;
    iconName: string;
    titleUz: string;
    titleRu: string;
    titleEn: string;
    descriptionUz: string;
    descriptionRu: string;
    descriptionEn: string;
    pointsReward: number;
    criteriaType: string;
    criteriaValue: number;
  }>;
}
