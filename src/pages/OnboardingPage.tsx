import { useMemo, useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LogIn } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { Button, Card, InputField, SelectField, ToggleSwitch } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import { getAcademicYearOptions, SEMESTER_OPTIONS } from '@/utils/academicOptions';

export function OnboardingPage() {
  const { profile, preferences, authUser, supabaseConfigured, completeOnboarding } =
    useSemlyStore();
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

  return (
    <div className="min-h-screen bg-canvas px-4 py-8 text-ink sm:py-12">
      <div className="mx-auto max-w-lg space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <img
              src="/icons/icon-192.png"
              alt="SEMLY"
              className="h-9 w-9 rounded-[8px] object-cover"
            />
            <div>
              <h1 className="font-display text-xl font-semibold tracking-[-0.02em] text-ink">
                Welcome to SEMLY
              </h1>
              <p className="font-mono-data text-xs text-muted">Step {step + 1} of 3</p>
            </div>
          </div>

          {supabaseConfigured && !authUser && (
            <Button variant="outline" size="sm" onClick={() => setAuthOpen(true)}>
              <LogIn className="h-3.5 w-3.5" /> Sign In
            </Button>
          )}
        </div>

        <AuthModal open={authOpen} onClose={() => setAuthOpen(false)} />

        <div
          role="progressbar"
          aria-valuenow={step + 1}
          aria-valuemin={1}
          aria-valuemax={3}
          aria-label="Onboarding progress"
          className="h-1.5 w-full overflow-hidden rounded-full bg-subtle"
        >
          <div
            className="h-full bg-accent transition-[width] duration-150 ease-out"
            style={{ width: `${((step + 1) / 3) * 100}%` }}
          />
        </div>

        <Card className="space-y-5 p-5 sm:p-6">
          {step === 0 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Student &amp; College Info
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Your details are stored locally on your device first and can be updated anytime in
                  Profile &amp; Settings.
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
                <h2 className="font-display text-lg font-semibold text-ink">
                  Academic Setup
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Select your academic year and current semester so SEMLY can organise your
                  schedule accurately.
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

              <div className="space-y-2 pt-1">
                <div className="flex items-center justify-between text-sm">
                  <label htmlFor="threshold-range" className="font-medium text-ink">
                    Attendance Eligibility Target
                  </label>
                  <span className="font-mono-data font-semibold text-accent-text">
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
                  className="rounded-[10px] border border-danger/25 bg-danger-bg px-3 py-2 text-xs text-danger"
                >
                  {validationError}
                </p>
              )}
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Daily Reminders
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Choose which reminders you would like to use. You can configure exact times and
                  enable device permissions anytime in Profile &amp; Settings.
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

          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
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
