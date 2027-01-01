import React, { useState } from 'react';
import { Bell, Clock, Coffee, Heart, Moon, Pencil, Plus, Sun, Sunrise, Utensils, X } from 'lucide-react';
import { ContextualTip } from '@/components/ContextualTip';
import {
  Badge,
  Button,
  Card,
  EmptyState,
  InputField,
  Modal,
  SectionHeader,
  SegmentedTabs,
  ToggleSwitch,
} from '@/components/ui/Primitives';
import { findUpcomingFavouriteMatches } from '@/domain/messMatcher';
import { MessAiWorkflow } from '@/features/mess/MessAiWorkflow';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type { FoodItem, MealCategory, MessMeal } from '@/types/semly';
import { dayName, formatDateKey, formatMinutes, todayDateKey, todayDayOfWeek } from '@/utils/date';

type MessSubTab = 'menu' | 'favourites' | 'upload';

function minsToTime(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function timeToMins(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

function MealCategoryIcon({ category }: { category: MealCategory }) {
  switch (category) {
    case 'BREAKFAST':
      return <Sunrise className="h-4 w-4 text-clay" />;
    case 'LUNCH':
      return <Sun className="h-4 w-4 text-warning" />;
    case 'SNACKS':
      return <Coffee className="h-4 w-4 text-accent-text" />;
    case 'DINNER':
      return <Moon className="h-4 w-4 text-info" />;
    default:
      return <Utensils className="h-4 w-4 text-accent-text" />;
  }
}

export function MessPage() {
  const {
    messMeals,
    foodPreferences,
    updateMessMeal,
    addDishToMessMeal,
    removeDishFromMessMeal,
    toggleFavouriteDish,
    setFoodAlertEnabled,
  } = useSemlyStore();

  const [subTab, setSubTab] = useState<MessSubTab>('menu');
  const [selectedDay, setSelectedDay] = useState<number>(todayDayOfWeek());
  const todayDow = todayDayOfWeek();

  // Add/Edit Dish modal
  const [dishModalMeal, setDishModalMeal] = useState<MessMeal | null>(null);
  const [editingDishOriginalName, setEditingDishOriginalName] = useState<string | null>(null);
  const [dishName, setDishName] = useState('');
  const [dishVeg, setDishVeg] = useState(true);
  const [dishSpecial, setDishSpecial] = useState(false);

  // Edit Meal Timings modal
  const [timingMeal, setTimingMeal] = useState<MessMeal | null>(null);
  const [startTime, setStartTime] = useState('07:30');
  const [endTime, setEndTime] = useState('09:30');

  const todayKey = todayDateKey();
  const favSet = new Set(foodPreferences.map((f) => f.dishNameNormalized));
  const dayMeals = messMeals
    .filter((m) => m.dayOfWeek === selectedDay)
    .sort((a, b) => a.startTimeMinutes - b.startTimeMinutes);

  const upcomingMatches = findUpcomingFavouriteMatches(messMeals, foodPreferences, 2, todayKey);

  const openAddDish = (meal: MessMeal) => {
    setDishModalMeal(meal);
    setEditingDishOriginalName(null);
    setDishName('');
    setDishVeg(true);
    setDishSpecial(false);
  };

  const openEditDish = (meal: MessMeal, item: FoodItem) => {
    setDishModalMeal(meal);
    setEditingDishOriginalName(item.name);
    setDishName(item.name);
    setDishVeg(item.isVeg);
    setDishSpecial(item.isSpecial);
  };

  const handleSaveDish = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!dishModalMeal || !dishName.trim()) return;
    const nextItem: FoodItem = {
      name: dishName.trim(),
      isVeg: dishVeg,
      isSpecial: dishSpecial,
    };

    if (editingDishOriginalName) {
      await updateMessMeal({
        ...dishModalMeal,
        items: dishModalMeal.items.map((it) =>
          it.name === editingDishOriginalName ? nextItem : it
        ),
      });
    } else {
      await addDishToMessMeal(dishModalMeal, nextItem);
    }
    setDishModalMeal(null);
  };

  const openEditTiming = (meal: MessMeal) => {
    setTimingMeal(meal);
    setStartTime(minsToTime(meal.startTimeMinutes));
    setEndTime(minsToTime(meal.endTimeMinutes));
  };

  const handleSaveTiming = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!timingMeal) return;
    await updateMessMeal({
      ...timingMeal,
      startTimeMinutes: timeToMins(startTime),
      endTimeMinutes: timeToMins(endTime),
    });
    setTimingMeal(null);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[1.85rem]">
            Mess Menu
          </h1>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            Daily &amp; weekly hostel meals, favourite dishes, and menu uploads
          </p>
        </div>

        <SegmentedTabs
          ariaLabel="Mess sections"
          value={subTab}
          onChange={setSubTab}
          items={[
            ['menu', 'Menu'],
            ['favourites', `Favourites (${foodPreferences.length})`],
            ['upload', 'Upload'],
          ] as const}
        />
      </header>

      <ContextualTip
        id="mess"
        title="Personalise your mess menu"
        body="Browse today's and weekly meals or upload your hostel menu. Tap the heart on any dish to save it to your favourites for upcoming alerts."
      />

      {/* Upcoming Favourite Dish Alert Strip */}
      {subTab === 'menu' && upcomingMatches.length > 0 && (
        <div className="shadow-semly-card space-y-2.5 rounded-[22px] border border-accent/20 bg-tint-accent/80 p-4">
          <div className="flex items-center gap-2 text-[12px] font-semibold text-accent-text">
            <Bell className="h-4 w-4" /> Upcoming Favourite Dishes (Next 48 Hours)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {upcomingMatches.map((m) => (
              <Badge key={`${m.dateKey}-${m.category}-${m.dishName}`} tone="accent">
                <Heart className="h-3 w-3 fill-current" />
                {m.dishName} · {m.dateKey === todayKey ? 'Today' : formatDateKey(m.dateKey)}{' '}
                {m.category.toLowerCase()}
              </Badge>
            ))}
          </div>
        </div>
      )}

      {subTab === 'menu' && (
        <div className="space-y-5">
          {/* Vertical Rounded Day Pill Strip */}
          <div
            role="group"
            aria-label="Select day of week"
            className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
          >
            {[1, 2, 3, 4, 5, 6, 7].map((d) => {
              const selected = selectedDay === d;
              const isToday = d === todayDow;
              return (
                <button
                  key={d}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => setSelectedDay(d)}
                  className={`shadow-semly-card flex min-w-[66px] shrink-0 cursor-pointer flex-col items-center justify-center gap-1 rounded-[20px] border px-3 py-3 transition-[background-color,color,transform,border-color] duration-150 ease-out active:scale-[0.95] sm:min-w-[78px] ${
                    selected
                      ? 'border-accent bg-accent text-on-accent'
                      : 'border-border-subtle/80 bg-surface text-ink hover:border-border-default'
                  }`}
                >
                  <span
                    className={`text-[10.5px] font-medium ${
                      selected ? 'text-on-accent/80' : 'text-muted'
                    }`}
                  >
                    {isToday ? 'Today' : 'Menu'}
                  </span>
                  <span className="font-display text-[15px] font-bold">{dayName(d, true)}</span>
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      isToday
                        ? selected
                          ? 'bg-on-accent'
                          : 'bg-accent'
                        : 'bg-transparent'
                    }`}
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>

          {dayMeals.length === 0 ? (
            <EmptyState
              icon={<Utensils className="h-6 w-6" />}
              title={`No menu for ${dayName(selectedDay)}`}
              description="Upload a mess menu document or add meals manually."
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {dayMeals.map((meal) => (
                <Card key={meal.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2 border-b border-border-subtle pb-3">
                    <div className="flex items-center gap-3">
                      <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[14px] bg-subtle">
                        <MealCategoryIcon category={meal.category} />
                      </span>
                      <div>
                        <h3 className="font-display text-[17px] font-bold capitalize text-ink">
                          {meal.category.toLowerCase()}
                        </h3>
                        <button
                          type="button"
                          onClick={() => openEditTiming(meal)}
                          aria-label={`Edit ${meal.category.toLowerCase()} timings`}
                          className="font-mono-data mt-0.5 inline-flex min-h-[26px] cursor-pointer items-center gap-1.5 text-[12px] text-muted tabular-nums-data hover:text-accent-text"
                        >
                          <Clock className="h-3.5 w-3.5" />
                          {formatMinutes(meal.startTimeMinutes)} – {formatMinutes(meal.endTimeMinutes)}
                          <Pencil className="h-3 w-3" />
                        </button>
                      </div>
                    </div>
                    <Button size="sm" variant="secondary" onClick={() => openAddDish(meal)}>
                      <Plus className="h-3.5 w-3.5" /> Add
                    </Button>
                  </div>

                  {meal.items.length === 0 ? (
                    <p className="py-2 text-[13px] text-muted">No dishes listed for this meal.</p>
                  ) : (
                    <ul className="divide-y divide-border-subtle">
                      {meal.items.map((item) => {
                        const isFav = favSet.has(item.name.toLowerCase());
                        return (
                          <li
                            key={item.name}
                            className="flex min-h-[44px] items-center justify-between gap-2 py-1.5 text-[14px]"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <button
                                type="button"
                                aria-pressed={isFav}
                                aria-label={
                                  isFav
                                    ? `Remove ${item.name} from favourites`
                                    : `Add ${item.name} to favourites`
                                }
                                onClick={() => void toggleFavouriteDish(item.name)}
                                className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full transition-colors duration-120 hover:bg-subtle active:scale-[0.9]"
                              >
                                <Heart
                                  className={`h-4 w-4 ${
                                    isFav ? 'fill-current text-accent-text' : 'text-muted'
                                  }`}
                                />
                              </button>
                              <button
                                type="button"
                                onClick={() => openEditDish(meal, item)}
                                className="min-w-0 cursor-pointer truncate text-left font-medium text-ink hover:text-accent-text hover:underline"
                              >
                                {item.name}
                              </button>
                              {item.isSpecial && <Badge tone="clay">Special</Badge>}
                            </div>

                            <button
                              type="button"
                              onClick={() => void removeDishFromMessMeal(meal, item.name)}
                              aria-label={`Remove ${item.name}`}
                              className="inline-flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'favourites' && (
        <div className="space-y-4">
          <SectionHeader
            title="Favourite Dishes"
            count={foodPreferences.length}
            subtitle="Tap the heart icon on any dish in the menu to add or remove it"
          />
          {foodPreferences.length === 0 ? (
            <EmptyState
              icon={<Heart className="h-6 w-6" />}
              title="No favourite dishes yet"
              description="Mark dishes as favourites to highlight them on your Home dashboard."
            />
          ) : (
            <div className="space-y-2.5">
              {foodPreferences.map((pref) => (
                <Card key={pref.id} className="p-4">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-accent-subtle text-accent-text">
                        <Heart className="h-4 w-4 fill-current" />
                      </span>
                      <span className="font-display text-[15px] font-semibold text-ink">
                        {pref.displayName}
                      </span>
                    </div>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => void toggleFavouriteDish(pref.displayName)}
                    >
                      Remove
                    </Button>
                  </div>
                  <div className="mt-2 border-t border-border-subtle pt-1">
                    <ToggleSwitch
                      label={`Alert when ${pref.displayName} is on menu`}
                      checked={pref.notifyOnAppearance}
                      onChange={(v) => void setFoodAlertEnabled(pref, v)}
                    />
                  </div>
                </Card>
              ))}
            </div>
          )}
        </div>
      )}

      {subTab === 'upload' && <MessAiWorkflow onSaved={() => setSubTab('menu')} />}

      {/* Add/Edit Dish Modal */}
      <Modal
        open={Boolean(dishModalMeal)}
        title={
          editingDishOriginalName
            ? 'Edit Dish'
            : dishModalMeal
              ? `Add Dish to ${dishModalMeal.category.toLowerCase()}`
              : ''
        }
        onClose={() => setDishModalMeal(null)}
      >
        <form onSubmit={(e) => void handleSaveDish(e)} className="space-y-4">
          <InputField
            label="Dish Name"
            value={dishName}
            onChange={(e) => setDishName(e.target.value)}
            placeholder="e.g. Paneer Tikka"
            required
          />
          <div className="flex flex-wrap items-center gap-5 text-sm text-ink">
            <label className="flex min-h-[38px] cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={dishVeg}
                onChange={(e) => setDishVeg(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent-solid)]"
              />
              Vegetarian
            </label>
            <label className="flex min-h-[38px] cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={dishSpecial}
                onChange={(e) => setDishSpecial(e.target.checked)}
                className="h-4 w-4 accent-[var(--color-accent-solid)]"
              />
              Special Dish
            </label>
          </div>
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={() => setDishModalMeal(null)}>
              Cancel
            </Button>
            <Button type="submit">{editingDishOriginalName ? 'Save Changes' : 'Add Dish'}</Button>
          </div>
        </form>
      </Modal>

      {/* Edit Meal Timings Modal */}
      <Modal
        open={Boolean(timingMeal)}
        title={timingMeal ? `Edit ${timingMeal.category.toLowerCase()} Timings` : ''}
        onClose={() => setTimingMeal(null)}
      >
        <form onSubmit={(e) => void handleSaveTiming(e)} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Start Time"
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
            />
            <InputField
              label="End Time"
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
            />
          </div>
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={() => setTimingMeal(null)}>
              Cancel
            </Button>
            <Button type="submit">Save Timings</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
