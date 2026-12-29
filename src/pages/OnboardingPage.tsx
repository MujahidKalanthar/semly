import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LogIn } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { OnboardingCarousel } from '@/components/OnboardingCarousel';
import { Button, Card, InputField, SelectField, ToggleSwitch } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { getAcademicYearOptions, SEMESTER_OPTIONS } from '@/utils/academicOptions';

const CAROUSEL_SEEN_KEY = 'semly_onboarding_carousel_seen';

function hasSeenCarousel(): boolean {
  try {
    return window.localStorage.getItem(CAROUSEL_SEEN_KEY) === 'true';
  } catch {
    return false;
  }
}

export function OnboardingPage() {
  const { profile, preferences, authUser, supabaseConfigured, completeOnboarding } =
    useSemlyStore();
  const [showCarousel, setShowCarousel] = useState(() => !hasSeenCarousel());
  const [step, setStep] = useState(0);
  const [authOpen, setAuthOpen] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const academicYearOptions = useMemo(() => getAcademicYearOptions(), []);

  const [name, setName] = useState(profile?.name ?? '');
  const [institution, setInstitution] = useState(profile?.institution ?? '');
  const [department, setDepartment] = useState(profile?.department ?? '');
  const [academicYear, setAcademicYear] = useState(profile?.academicYear ?? '');
  const [semester, setSemester] = useState(profile?.currentSemester ?? '');
  const [section, setSection] = useState(profile?.section ?? '');
  const [threshold, setThreshold] = useState(profile?.defaultThresholdPercent ?? 75);

  const [dailyCheckInEnabled, setDailyCheckInEnabled] = useState(preferences.dailyCheckInEnabled);
  const [favouriteDishAlertEnabled, setFavouriteDishAlertEnabled] = useState(
    preferences.favouriteDishAlertEnabled
  );

  const handleNext = () => {
    setValidationError(null);
    if (step === 1 && (!academicYear || !semester)) {
      setValidationError('Please select both your academic year and current semester to continue.');
      return;
    }
    setStep((s) => s + 1);
  };

  const handleFinish = async () => {
    if (!profile) return;
    setValidationError(null);
    if (!academicYear || !semester) {
      setStep(1);
      setValidationError('Please select both your academic year and current semester to continue.');
      return;
    }
    await completeOnboarding(
      {
        ...profile,
        name: name.trim(),
        institution: institution.trim(),
        department: department.trim(),
        academicYear,
        currentSemester: semester,
        section: section.trim(),
        defaultThresholdPercent: threshold,
        isDemoData: false,
      },
      {
        ...preferences,
        dailyCheckInEnabled,
        favouriteDishAlertEnabled,
      }
    );
  };

  const finishCarousel = () => {
    try {
      window.localStorage.setItem(CAROUSEL_SEEN_KEY, 'true');
    } catch {
      // ignore storage quota errors
    }
    setShowCarousel(false);
  };

  if (showCarousel) {
    return <OnboardingCarousel onComplete={finishCarousel} />;
  }

  return (
    <div className="flex min-h-dvh flex-col justify-center bg-canvas px-4 pb-[calc(2rem+env(safe-area-inset-bottom))] pt-[calc(2rem+env(safe-area-inset-top))] text-ink">
      <div className="animate-semly-enter mx-auto w-full max-w-lg space-y-6">
        {/* Centered Brand Header (inspired by Trackizer & To-Do List onboarding) */}
        <div className="flex flex-col items-center text-center">
          <img
            src="/icons/icon-192.png"
            alt="SEMLY"
            className="shadow-semly-card h-16 w-16 rounded-[20px] object-cover"
          />
          <h1 className="mt-4 font-display text-[1.75rem] font-bold tracking-[-0.025em] text-ink">
            Welcome to SEMLY
          </h1>
          <p className="mt-1 max-w-xs text-[13px] text-muted">
            Your calm, Android-first academic timetable, attendance, and mess manager.
          </p>

          {supabaseConfigured && !authUser && (
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => setAuthOpen(true)}
            >
              <LogIn className="h-3.5 w-3.5" /> I already have an account
            </Button>
          )}
        </div>

        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

        {/* Step Indicator Pills */}
        <div
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={3}
          aria-label="Onboarding progress"
          className="flex items-center justify-center gap-2"
        >
          {[0, 1, 2].map((i) => (
            <span
              key={i}
              className={`h-2 rounded-full transition-[width,background-color] duration-250 ease-out ${
                i === step
                  ? 'w-8 bg-accent'
                  : i < step
                    ? 'w-2 bg-accent/55'
                    : 'w-2 bg-border-default'
              }`}
            />
          ))}
        </div>

        <Card className="space-y-5 rounded-[28px] p-5 sm:p-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-[1.2rem] font-bold text-ink">
                  Student &amp; College Info
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  Stored locally on your device first. You can update these anytime in Profile &amp;
                  Settings.
                </p>
              </div>
              <InputField
                label="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Enter your name"
              />
              <InputField
                label="College / University"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="Optional"
              />
              <InputField
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="Optional"
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-[1.2rem] font-bold text-ink">
                  Academic Setup
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  Select your academic year and current semester to organise your schedule.
                </p>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <SelectField
                  label="Academic Year *"
                  required
                  value={academicYear}
                  onChange={(e) => {
                    setAcademicYear(e.target.value);
                    setValidationError(null);
                  }}
                >
                  <option value="">Select academic year</option>
                  {academicYearOptions.map((yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ))}
                </SelectField>

                <SelectField
                  label="Current Semester *"
                  required
                  value={semester}
                  onChange={(e) => {
                    setSemester(e.target.value);
                    setValidationError(null);
                  }}
                >
                  <option value="">Select semester</option>
                  {SEMESTER_OPTIONS.map((sem) => (
                    <option key={sem} value={sem}>
                      {sem}
                    </option>
                  ))}
                </SelectField>
              </div>

              <InputField
                label="Section / Lab Group"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="Optional"
              />

              <div className="space-y-2 rounded-[18px] bg-subtle/60 p-4">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="threshold-range" className="font-semibold text-ink">
                    Attendance Target
                  </label>
                  <span className="font-mono-data rounded-full bg-accent-subtle px-2.5 py-0.5 text-[13px] font-bold text-accent-text">
                    {threshold}%
                  </span>
                </div>
                <input
                  id="threshold-range"
                  type="range"
                  min={50}
                  max={95}
                  step={5}
                  value={threshold}
                  onChange={(e) => setThreshold(Number(e.target.value))}
                  className="w-full accent-[var(--color-accent-solid)]"
                />
              </div>

              {validationError && (
                <p
                  role="alert"
                  className="rounded-[14px] border border-danger/25 bg-danger-bg px-3.5 py-2.5 text-[12px] text-danger"
                >
                  {validationError}
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-[1.2rem] font-bold text-ink">
                  Daily Reminders
                </h2>
                <p className="mt-1 text-[13px] text-muted">
                  Choose which reminders to enable. Configure exact times and device permissions
                  anytime in Profile &amp; Settings.
                </p>
              </div>
              <div className="divide-y divide-border-subtle">
                <ToggleSwitch
                  label="Daily Attendance Check-in"
                  description="Evening reminder to confirm today's classes"
                  checked={dailyCheckInEnabled}
                  onChange={setDailyCheckInEnabled}
                />
                <ToggleSwitch
                  label="Favourite Mess Dish Alerts"
                  description="Highlight when your favourite dishes appear on the menu"
                  checked={favouriteDishAlertEnabled}
                  onChange={setFavouriteDishAlertEnabled}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-3 border-t border-border-subtle pt-4">
            {step > 0 ? (
              <Button
                variant="outline"
                onClick={() => {
                  setValidationError(null);
                  setStep((s) => s - 1);
                }}
              >
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : (
              <div />
            )}
            {step < 2 ? (
              <Button onClick={handleNext}>
                Next <ArrowRight className="h-4 w-4" />
              </Button>
            ) : (
              <Button onClick={() => void handleFinish()}>
                <Check className="h-4 w-4" /> Start Using SEMLY
              </Button>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
