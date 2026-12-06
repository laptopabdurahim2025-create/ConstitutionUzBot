import React from 'react';
import { describe, expect, it, beforeEach } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BrandLogo } from '@/components/BrandLogo';
import { ArticleCard, Button, SearchInput } from '@/components/ui';
import { HomePage } from '@/pages/HomePage';
import { AdminPage } from '@/pages/AdminPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { useAppStore } from '@/stores/appStore';
import { getTranslations, tInterpolate } from '@/locales';

const wrapRouter = (ui: React.ReactNode) => render(<MemoryRouter>{ui}</MemoryRouter>);

describe('Constitution UZ Frontend UI & Localization', () => {
  beforeEach(() => {
    useAppStore.setState({
      initialized: true,
      loading: false,
      error: null,
      isTelegram: false,
      resolvedTheme: 'light',
      user: {
        id: 1,
        tgId: 12345,
        username: 'tester',
        firstName: 'Aziza',
        lastName: null,
        totalPoints: 140,
        articlesReadCount: 12,
        quizzesCompletedCount: 3,
        streakDays: 4,
      },
      preferences: {
        uiLanguage: 'uz',
        readingLanguage: 'uz',
        theme: 'light',
        fontSize: 'md',
        dailyGoal: 3,
        notificationsEnabled: true,
      },
      admin: null,
      overview: {
        preamble: { titleUz: 'Muqaddima', titleRu: 'Преамбула', titleEn: 'Preamble', bodyUz: 'Biz...', bodyRu: 'Мы...', bodyEn: 'We...' },
        metadata: {
          sourceUrlUz: 'https://lex.uz/docs/-6445145',
          sourceUrlRu: 'https://lex.uz/docs/6445147',
          sourceUrlEn: 'https://constitution.gov.uz/en',
          sourceVersion: '25.07.2026',
          editionDate: '2026-07-25',
          lastVerifiedAt: '2026-12-06T00:00:00Z',
          articleCount: 155,
          sectionCount: 6,
          chapterCount: 27,
        },
        counts: { sections: 6, chapters: 27, articles: 155 },
      },
      stats: {
        totalPoints: 140,
        articlesReadCount: 12,
        totalArticles: 155,
        readingProgressPct: 8,
        quizzesCompletedCount: 3,
        streakDays: 4,
        favoritesCount: 2,
        bookmarksCount: 1,
        unlockedAchievementsCount: 2,
        totalAchievementsCount: 9,
        dailyChallengeCompletedToday: false,
        quizStats: { attempts: 3, avgScore: 85, bestScore: 100, totalCorrect: 13, totalAnswered: 15 },
        recentDaily: [],
      },
    });
  });

  it('renders BrandLogo with wordmark and emblem', () => {
    render(<BrandLogo variant="horizontal" />);
    expect(screen.getByLabelText('Constitution UZ emblem')).toBeInTheDocument();
    expect(screen.getByText('CONSTITUTION')).toBeInTheDocument();
    expect(screen.getByText('UZ')).toBeInTheDocument();
  });

  it('supports multilingual translation bundles (uz, ru, en)', () => {
    expect(getTranslations('uz').nav.home).toBe('Bosh sahifa');
    expect(getTranslations('ru').nav.home).toBe('Главная');
    expect(getTranslations('en').nav.home).toBe('Home');
    expect(tInterpolate(getTranslations('uz').home.welcome, { name: 'Aziza' })).toContain('Aziza');
  });

  it('renders HomePage with user greeting and 6 / 27 / 155 Constitution stats', () => {
    wrapRouter(<HomePage />);
    expect(screen.getByText(/Assalomu alaykum, Aziza/)).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('27')).toBeInTheDocument();
    expect(screen.getByText('155')).toBeInTheDocument();
  });

  it('renders ArticleCard with search match highlighting', () => {
    render(
      <ArticleCard
        article={{
          id: 15,
          articleNumber: 15,
          sectionId: 1,
          chapterId: 3,
          titleUz: '15-modda',
          titleRu: 'Статья 15',
          titleEn: 'Article 15',
          bodyUz: 'Oʻzbekiston Respublikasida Konstitutsiya va qonunlarning ustunligi tan olinadi.',
          bodyRu: '',
          bodyEn: '',
        }}
        lang="uz"
        highlight="ustunligi"
        onClick={() => {}}
      />,
    );
    expect(screen.getByText('15-modda')).toBeInTheDocument();
    expect(screen.getByText('ustunligi').tagName).toBe('MARK');
  });

  it('blocks non-admin users on AdminPage', () => {
    wrapRouter(<AdminPage />);
    expect(screen.getByText('403 — Access Restricted')).toBeInTheDocument();
  });

  it('handles SearchInput clear and Button disabled state', () => {
    let val = '15';
    const onChange = (v: string) => {
      val = v;
    };
    render(<SearchInput value={val} onChange={onChange} placeholder="Search" />);
    const clearBtn = screen.getByLabelText('Clear search');
    fireEvent.click(clearBtn);
    expect(val).toBe('');

    render(<Button loading>Saving</Button>);
    expect(screen.getByRole('button', { name: 'Saving' })).toBeDisabled();
  });

  it('renders SettingsPage language and theme controls', () => {
    wrapRouter(<SettingsPage />);
    expect(screen.getByText('Interfeys tili')).toBeInTheDocument();
    expect(screen.getByText('Mavzu (Tema)')).toBeInTheDocument();
  });
});
