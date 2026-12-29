import React, { useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bell,
  CalendarX2,
  Check,
  CheckCircle2,
  FileUp,
  ShieldCheck,
  Sparkles,
  Utensils,
} from 'lucide-react';
import { Button, ProgressBar } from '@/components/ui/Primitives';

interface CarouselSlide {
  image: string;
  imageAlt: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel?: string;
}

const SLIDES: CarouselSlide[] = [
  {
    image: '/carousel/slide-0.webp',
    imageAlt: 'Student relaxed inside a green safe-zone shield above 75% attendance',
    eyebrow: 'Your Campus Companion',
    title: 'Never Hit the Short Attendance List.',
    description:
      'Stay comfortably above 75%, see your real attendance buffer at a glance, and get pinged when your favourite mess meal drops.',
    ctaLabel: 'Explore SEMLY',
  },
  {
    image: '/carousel/slide-1.webp',
    imageAlt: 'Student snapping a photo of a paper timetable to digitise classes',
    eyebrow: '75% Attendance. Without the Daily Stress.',
    title: 'One Upload. Your Entire Schedule.',
    description:
      'Drop any timetable—even messy tables, multiple sections, or handwritten notes. SEMLY builds your digital schedule automatically so you never type a class manually.',
  },
  {
    image: '/carousel/slide-2.webp',
    imageAlt: 'Student walking on campus with lecture reminders and mess meal alerts',
    eyebrow: 'Classes & Mess Favourites',
    title: 'Your College Life, On Autopilot.',
    description:
      'Get smart nudges for upcoming lectures and missed classes so your 75% stays safe. Plus, star your favourite mess meals and get pinged whenever they are on the menu.',
  },
  {
    image: '/carousel/slide-3.webp',
    imageAlt: 'Balanced scale showing holidays, cancelled lectures, and real attendance',
    eyebrow: 'Beyond Fixed Timetables',
    title: 'Real College Life. Real Attendance.',
    description:
      'Holidays, cancelled lectures, or classes where the professor skips roll call—SEMLY adapts to how college actually works so you know where you truly stand against 75%.',
  },
  {
    image: '/carousel/slide-4.webp',
    imageAlt: 'Student completing a quick evening attendance check-in on their phone',
    eyebrow: '2-Minute Evening Check-In',
    title: 'Your Day Ends. Your Attendance Updates.',
    description:
      'One gentle end-of-day reminder, a few quick taps, and your records stay spotless. No more guessing which lectures you attended weeks later.',
  },
  {
    image: '/carousel/slide-5.webp',
    imageAlt: 'Confident student surrounded by timetable, attendance gauge, alerts, and meals',
    eyebrow: 'Stay Above 75%. Stay Ahead of College Life.',
    title: 'College, Finally Under Control.',
    description:
      'Timetable, real-world attendance, smart reminders, and favourite mess meals—everything you need to avoid last-minute exam surprises.',
    ctaLabel: 'Get Started',
  },
];

export function OnboardingCarousel({ onComplete }: { onComplete: () => void }) {
  const [index, setIndex] = useState(0);
  const [demoChecked, setDemoChecked] = useState<[boolean, boolean]>([true, true]);
  const touchStartX = useRef<number | null>(null);
  const touchDeltaX = useRef(0);

  const isLast = index === SLIDES.length - 1;
  const slide = SLIDES[index];

  const goNext = () => {
    if (isLast) {
      onComplete();
    } else {
      setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
    }
  };

  const goPrev = () => {
    setIndex((i) => Math.max(0, i - 1));
  };

  const handleTouchStart = (e: React.TouchEvent) => {
    touchStartX.current = e.touches[0]?.clientX ?? null;
    touchDeltaX.current = 0;
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    if (touchStartX.current === null) return;
    touchDeltaX.current = (e.touches[0]?.clientX ?? 0) - touchStartX.current;
  };

  const handleTouchEnd = () => {
    if (touchStartX.current === null) return;
    const dx = touchDeltaX.current;
    touchStartX.current = null;
    touchDeltaX.current = 0;
    if (dx < -50) {
      setIndex((i) => Math.min(SLIDES.length - 1, i + 1));
    } else if (dx > 50) {
      setIndex((i) => Math.max(0, i - 1));
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowRight') goNext();
    if (e.key === 'ArrowLeft') goPrev();
  };

  return (
    <div
      tabIndex={0}
      onKeyDown={handleKeyDown}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      className="flex min-h-dvh flex-col bg-canvas px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] pt-[calc(1rem+env(safe-area-inset-top))] text-ink outline-none"
    >
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-between gap-5">
        {/* Top bar: SEMLY Logo + Skip */}
        <header className="flex min-h-[48px] items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <img
              src="/icons/icon-192.png"
              alt="SEMLY"
              className="h-9 w-9 rounded-[11px] object-cover shadow-xs"
            />
            <span className="font-display text-[1.15rem] font-bold tracking-[-0.02em] text-ink">
              SEMLY
            </span>
          </div>

          {!isLast && (
            <button
              type="button"
              onClick={onComplete}
              className="min-h-[38px] cursor-pointer rounded-full px-3.5 text-[13px] font-semibold text-ink-secondary transition-colors hover:bg-subtle hover:text-ink"
            >
              Skip
            </button>
          )}
        </header>

        {/* Active Slide Card */}
        <main
          key={index}
          className="animate-semly-enter flex flex-1 flex-col justify-center gap-5"
        >
          {/* Visual Card */}
          <div className="shadow-semly-card overflow-hidden rounded-[28px] border border-border-subtle/80 bg-surface p-3.5 sm:p-4">
            <div className="overflow-hidden rounded-[20px] bg-subtle/40">
              <img
                src={slide.image}
                alt={slide.imageAlt}
                draggable={false}
                className="aspect-[4/3] w-full object-cover select-none"
              />
            </div>

            {/* Contextual compact preview strip per slide */}
            <div className="mt-3">
              {index === 0 && (
                <div className="space-y-2.5 rounded-[18px] bg-subtle/60 p-3 text-[12px]">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-ink">
                      <ShieldCheck className="h-4 w-4 text-success" /> Safe Zone Status
                    </span>
                    <span className="font-mono-data rounded-full bg-success-bg px-2.5 py-0.5 text-[11px] font-bold text-success">
                      78.4% · Safe
                    </span>
                  </div>
                  <ProgressBar percent={78.4} color="var(--color-success-text)" trackColor="var(--color-surface)" height={6} />
                  <div className="flex items-center justify-between text-[11.5px]">
                    <span className="text-ink-secondary">
                      Buffer: <strong className="text-ink">+4 classes</strong>
                    </span>
                    <span className="font-semibold text-accent-text">75% Rule</span>
                  </div>
                </div>
              )}

              {index === 1 && (
                <div className="flex items-center justify-between gap-3 rounded-[18px] bg-subtle/60 p-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[12px] bg-accent-subtle text-accent-text">
                      <FileUp className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <div className="truncate text-[12.5px] font-semibold text-ink">
                        PDF, Photo or Notes
                      </div>
                      <div className="text-[11px] text-muted">18 classes mapped automatically</div>
                    </div>
                  </div>
                  <span className="shrink-0 rounded-full bg-success-bg px-2.5 py-1 text-[11px] font-bold text-success">
                    Ready
                  </span>
                </div>
              )}

              {index === 2 && (
                <div className="space-y-2 text-[12px]">
                  <div className="flex items-center justify-between gap-2 rounded-[14px] bg-subtle/60 px-3 py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <Bell className="h-3.5 w-3.5 text-accent-text" /> CS-301 in 15 min · LH-4
                    </span>
                    <span className="font-mono-data text-[11px] font-bold text-success">78%</span>
                  </div>
                  <div className="flex items-center justify-between gap-2 rounded-[14px] bg-tint-clay/80 px-3 py-2">
                    <span className="inline-flex items-center gap-2 font-medium text-ink">
                      <Utensils className="h-3.5 w-3.5 text-clay" /> Mess: Paneer Butter Masala
                    </span>
                    <span className="font-mono-data rounded-full bg-surface px-2 py-0.5 text-[10.5px] font-bold text-clay">
                      8:00 PM
                    </span>
                  </div>
                </div>
              )}

              {index === 3 && (
                <div className="grid grid-cols-2 gap-2 text-[11.5px]">
                  <div className="flex items-center gap-2 rounded-[14px] bg-subtle/60 px-3 py-2">
                    <CalendarX2 className="h-3.5 w-3.5 shrink-0 text-accent-text" />
                    <div>
                      <div className="font-semibold text-ink">Holidays</div>
                      <div className="text-[10.5px] text-muted">Not counted</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-[14px] bg-subtle/60 px-3 py-2">
                    <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-info" />
                    <div>
                      <div className="font-semibold text-ink">No Roll Call</div>
                      <div className="text-[10.5px] text-muted">Excluded</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-[14px] bg-subtle/60 px-3 py-2">
                    <Sparkles className="h-3.5 w-3.5 shrink-0 text-clay" />
                    <div>
                      <div className="font-semibold text-ink">Cancelled</div>
                      <div className="text-[10.5px] text-muted">Zero penalty</div>
                    </div>
                  </div>
                  <div className="flex items-center gap-2 rounded-[14px] bg-success-bg px-3 py-2">
                    <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-success" />
                    <div>
                      <div className="font-bold text-success">True 76.8%</div>
                      <div className="text-[10.5px] text-success/80">Can miss 2</div>
                    </div>
                  </div>
                </div>
              )}

              {index === 4 && (
                <div className="space-y-1.5 text-[12px]">
                  <div className="px-1 text-[11px] font-semibold text-muted">
                    Today&apos;s Classes (Tap to test)
                  </div>
                  {(
                    [
                      ['09:30', 'Data Structures'],
                      ['11:15', 'Operating Systems'],
                    ] as const
                  ).map(([time, name], idx) => {
                    const checked = demoChecked[idx];
                    return (
                      <button
                        key={name}
                        type="button"
                        onClick={() =>
                          setDemoChecked((prev) => {
                            const next: [boolean, boolean] = [...prev];
                            next[idx] = !next[idx];
                            return next;
                          })
                        }
                        className={`flex min-h-[40px] w-full cursor-pointer items-center justify-between rounded-[14px] px-3 py-2 transition-colors ${
                          checked ? 'bg-success-bg/70' : 'bg-subtle/60'
                        }`}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="font-mono-data text-[11px] text-muted">{time}</span>
                          <span className="font-semibold text-ink">{name}</span>
                        </span>
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-full border ${
                            checked
                              ? 'border-success bg-success text-white'
                              : 'border-border-control bg-surface'
                          }`}
                        >
                          {checked && <Check className="h-3 w-3" />}
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}

              {index === 5 && (
                <div className="grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-[14px] bg-success-bg px-2 py-2.5">
                    <div className="font-mono-data text-[15px] font-bold text-success">78.4%</div>
                    <div className="text-[10.5px] font-medium text-success/80">Attendance</div>
                  </div>
                  <div className="rounded-[14px] bg-accent-subtle px-2 py-2.5">
                    <div className="font-mono-data text-[15px] font-bold text-accent-text">4 Safe</div>
                    <div className="text-[10.5px] font-medium text-accent-text/80">Can miss</div>
                  </div>
                  <div className="rounded-[14px] bg-tint-clay px-2 py-2.5">
                    <div className="font-mono-data text-[15px] font-bold text-clay">2 Meals</div>
                    <div className="text-[10.5px] font-medium text-clay/80">Starred</div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Copy Block */}
          <div className="space-y-2.5 px-1">
            <span className="inline-flex items-center rounded-full bg-accent-subtle px-3 py-1 text-[11.5px] font-semibold text-accent-text">
              {slide.eyebrow}
            </span>
            <h1 className="font-display text-[1.65rem] font-bold leading-[1.15] tracking-[-0.025em] text-ink sm:text-[1.85rem]">
              {slide.title}
            </h1>
            <p className="text-[13.5px] leading-relaxed text-ink-secondary">
              {slide.description}
            </p>
          </div>
        </main>

        {/* Bottom Navigation: Pagination dots + Back / Next / Get Started */}
        <footer className="flex items-center justify-between gap-3 pt-2">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Onboarding slides">
            {SLIDES.map((s, i) => (
              <button
                key={s.title}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={`Slide ${i + 1} of ${SLIDES.length}`}
                onClick={() => setIndex(i)}
                className={`h-2 cursor-pointer rounded-full transition-[width,background-color] duration-250 ease-out ${
                  i === index
                    ? 'w-7 bg-accent'
                    : i < index
                      ? 'w-2 bg-accent/55'
                      : 'w-2 bg-border-default'
                }`}
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            {index > 0 && (
              <button
                type="button"
                aria-label="Previous slide"
                onClick={goPrev}
                className="inline-flex h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-border-default bg-surface text-ink shadow-xs transition-transform hover:bg-subtle active:scale-[0.95]"
              >
                <ArrowLeft className="h-4 w-4" />
              </button>
            )}
            <Button onClick={goNext}>
              {slide.ctaLabel ?? 'Next'}
              <ArrowRight className="h-4 w-4" />
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
}
