import { useState } from 'react';
import { ArrowLeft, ArrowRight, Check, LogIn } from 'lucide-react';
import { AuthModal } from '@/components/AuthModal';
import { Button, Card, InputField, ToggleSwitch } from '@/components/ui/Primitives';
import { useSemlyStore } from '@/hooks/useSemlyStore';

export function OnboardingPage() {
  const { profile, preferences, authUser, supabaseConfigured, completeOnboarding, skipOnboarding } =
    useSemlyStore();
  const [step, setStep] = useState(0);
  const [authOpen, setAuthOpen] = useState(false);

  const [name, setName] = useState(profile?.isDemoData ? '' : (profile?.name ?? ''));
  const [institution, setInstitution] = useState(
    profile?.isDemoData ? '' : (profile?.institution ?? '')
  );
  const [department, setDepartment] = useState(
    profile?.isDemoData ? '' : (profile?.department ?? '')
  );
  const [academicYear, setAcademicYear] = useState(
    profile?.isDemoData ? '' : (profile?.academicYear ?? '')
  );
  const [semester, setSemester] = useState(
    profile?.isDemoData ? '' : (profile?.currentSemester ?? '')
  );
  const [section, setSection] = useState(profile?.isDemoData ? '' : (profile?.section ?? ''));
  const [threshold, setThreshold] = useState(profile?.defaultThresholdPercent ?? 75);

  const [dailyCheckInEnabled, setDailyCheckInEnabled] = useState(preferences.dailyCheckInEnabled);
  const [favouriteDishAlertEnabled, setFavouriteDishAlertEnabled] = useState(
    preferences.favouriteDishAlertEnabled
  );

  const handleFinish = async () => {
    if (!profile) return;
    const hasCustomInput = Boolean(name.trim() || institution.trim() || department.trim());
    await completeOnboarding(
      {
        ...profile,
        name: name.trim() || profile.name || 'Student',
        institution: institution.trim() || profile.institution,
        department: department.trim() || profile.department,
        academicYear: academicYear.trim() || profile.academicYear,
        currentSemester: semester.trim() || profile.currentSemester,
        section: section.trim() || profile.section,
        defaultThresholdPercent: threshold,
        isDemoData: hasCustomInput ? false : profile.isDemoData,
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

          <div className="flex items-center gap-2">
            {supabaseConfigured && !authUser && (
              <Button variant="outline" size="sm" onClick={() => setAuthOpen(true)}>
                <LogIn className="h-3.5 w-3.5" /> Sign In
              </Button>
            )}
            <Button variant="ghost" size="sm" onClick={() => void skipOnboarding()}>
              Skip for now
            </Button>
          </div>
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
                  Stored locally on your device first. Leave blank to explore with the demo
                  workspace, or enter your own details.
                </p>
              </div>
              <InputField
                label="Your Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Aarav Nair"
              />
              <InputField
                label="College / University"
                value={institution}
                onChange={(e) => setInstitution(e.target.value)}
                placeholder="e.g. National Institute of Technology"
              />
              <InputField
                label="Department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g. Electronics & Communication"
              />
            </div>
          )}

          {step === 1 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Semester &amp; Eligibility Target
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Configure your academic group and institutional attendance requirement.
                </p>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <InputField
                  label="Academic Year"
                  value={academicYear}
                  onChange={(e) => setAcademicYear(e.target.value)}
                  placeholder="3rd Year"
                />
                <InputField
                  label="Semester"
                  value={semester}
                  onChange={(e) => setSemester(e.target.value)}
                  placeholder="Semester 5"
                />
              </div>
              <InputField
                label="Section / Lab Group"
                value={section}
                onChange={(e) => setSection(e.target.value)}
                placeholder="e.g. ECE-B · Lab G2"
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
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <h2 className="font-display text-lg font-semibold text-ink">
                  Daily Reminders &amp; Workspace
                </h2>
                <p className="mt-1 text-sm text-muted">
                  A sample semester dataset is ready locally so you can try SEMLY immediately. You
                  can reset or replace it anytime from Profile.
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
                  description="Highlight when your favourite dishes appear on today's menu"
                  checked={favouriteDishAlertEnabled}
                  onChange={setFavouriteDishAlertEnabled}
                />
              </div>
            </div>
          )}

          <div className="flex items-center justify-between border-t border-border-subtle pt-4">
            {step > 0 ? (
              <Button variant="outline" onClick={() => setStep((s) => s - 1)}>
                <ArrowLeft className="h-4 w-4" /> Back
              </Button>
            ) : (
              <div />
            )}
            {step < 2 ? (
              <Button onClick={() => setStep((s) => s + 1)}>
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
