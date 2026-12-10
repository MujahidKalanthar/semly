import type { FoodPreference, MealCategory, MessMeal } from '@/types/semly';
import { dateKeyOffsetDays, dayOfWeekForDateKey, todayDateKey } from '@/utils/date';

export interface UpcomingFavouriteMatch {
  dateKey: number;
  dayOfWeek: number;
  category: MealCategory;
  startTimeMinutes: number;
  dishName: string;
  preference: FoodPreference;
}

export function normalizeDishName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Matches a favourite dish against a menu item safely:
 * - Exact normalized match
 * - Or substring match when the shorter string is at least 5 characters
 *   (prevents false positives like "tea" matching "steamed rice")
 */
export function isDishMatch(menuDish: string, favNormalized: string): boolean {
  const a = normalizeDishName(menuDish);
  const b = normalizeDishName(favNormalized);
  if (!a || !b) return false;
  if (a === b) return true;
  const shorter = a.length <= b.length ? a : b;
  const longer = a.length <= b.length ? b : a;
  if (shorter.length < 5) return false;
  return longer.includes(shorter);
}

/**
 * Scans today and the next `daysAhead` days (default 2) for favourite dish appearances,
 * deduplicating by (dateKey, category, normalizedDishName).
 */
export function findUpcomingFavouriteMatches(
  meals: MessMeal[],
  preferences: FoodPreference[],
  daysAhead = 2,
  baseDateKey = todayDateKey()
): UpcomingFavouriteMatch[] {
  const activeFavs = preferences.filter((p) => p.isFavourite);
  if (activeFavs.length === 0 || meals.length === 0) return [];

  const matches: UpcomingFavouriteMatch[] = [];
  const seen = new Set<string>();

  for (let offset = 0; offset <= daysAhead; offset++) {
    const dKey = dateKeyOffsetDays(offset, baseDateKey);
    const dow = dayOfWeekForDateKey(dKey);
    const dayMeals = meals
      .filter((m) => m.dayOfWeek === dow)
      .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

    for (const meal of dayMeals) {
      for (const item of meal.items) {
        for (const pref of activeFavs) {
          if (isDishMatch(item.name, pref.dishNameNormalized)) {
            const dedupKey = `${dKey}_${meal.category}_${normalizeDishName(item.name)}`;
            if (!seen.has(dedupKey)) {
              seen.add(dedupKey);
              matches.push({
                dateKey: dKey,
                dayOfWeek: dow,
                category: meal.category,
                startTimeMinutes: meal.startTimeMinutes,
                dishName: item.name,
                preference: pref,
              });
            }
            break;
          }
        }
      }
    }
  }

  return matches;
}
