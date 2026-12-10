import { describe, expect, it } from 'vitest';
import { findUpcomingFavouriteMatches, isDishMatch } from './messMatcher';
import type { FoodPreference, MessMeal } from '@/types/semly';

describe('Mess Favourite Dish Matcher', () => {
  it('matches dishes cleanly without false positives on short words', () => {
    expect(isDishMatch('Masala Dosa!', 'masala dosa')).toBe(true);
    expect(isDishMatch('Paneer Butter Masala', 'paneer butter')).toBe(true);
    expect(isDishMatch('Steamed Rice', 'tea')).toBe(false);
  });

  it('deduplicates upcoming favourite matches per date, meal, and dish', () => {
    const meals: MessMeal[] = [
      {
        id: 'm1',
        dayOfWeek: 1, // 2026-12-07 is Monday
        category: 'BREAKFAST',
        startTimeMinutes: 450,
        endTimeMinutes: 570,
        items: [
          { name: 'Masala Dosa', isSpecial: false, isVeg: true },
          { name: 'Masala Dosa', isSpecial: false, isVeg: true },
        ],
        updatedAt: 1,
      },
    ];
    const prefs: FoodPreference[] = [
      {
        id: 'fp1',
        dishNameNormalized: 'masala dosa',
        displayName: 'Masala Dosa',
        isFavourite: true,
        notifyOnAppearance: true,
        updatedAt: 1,
      },
    ];

    const matches = findUpcomingFavouriteMatches(meals, prefs, 0, 20261207);
    expect(matches).toHaveLength(1);
    expect(matches[0]?.dishName).toBe('Masala Dosa');
  });
});
