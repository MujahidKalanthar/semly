import React, { useState } from 'react';
import {
  BookOpen,
  CalendarPlus,
  Clock,
  MapPin,
  Pencil,
  Plus,
  Trash2,
  Upload,
} from 'lucide-react';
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
  SelectField,
  SUBJECT_ACCENT_HEX,
} from '@/components/ui/Primitives';
import { AcademicAiWorkflow } from '@/features/academic/AcademicAiWorkflow';
import { useSemlyStore } from '@/hooks/useSemlyStore';
import type {
  AcademicSubject,
  ExceptionType,
  SessionType,
  TimetableEntry,
} from '@/types/semly';
import {
  dayName,
  formatDateKey,
  formatMinutes,
  todayDateKey,
  todayDayOfWeek,
} from '@/utils/date';

type AcademicSubTab = 'schedule' | 'subjects' | 'calendar' | 'upload';

function minutesToTimeInput(mins: number): string {
  const h = Math.floor(mins / 60)
    .toString()
    .padStart(2, '0');
  const m = (mins % 60).toString().padStart(2, '0');
  return `${h}:${m}`;
}

function timeInputToMinutes(val: string): number {
  const [h, m] = val.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

export function AcademicPage() {
  const {
    subjects,
    activeVersion,
    upcomingVersion,
    timetableEntries,
    calendarEvents,
    saveSubject,
    deleteSubject,
    saveTimetableEntry,
    reviseTimetableEntry,
    deleteTimetableEntry,
    saveCalendarEvent,
    deleteCalendarEvent,
  } = useSemlyStore();

  const [subTab, setSubTab] = useState<AcademicSubTab>('schedule');
  const [viewMode, setViewMode] = useState<'daily' | 'weekly'>('daily');
  const [selectedDay, setSelectedDay] = useState<number>(todayDayOfWeek());
  const todayDow = todayDayOfWeek();

  // Class modal state
  const [classModalOpen, setClassModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<TimetableEntry | null>(null);
  const [clsSubjectId, setClsSubjectId] = useState('');
  const [clsDay, setClsDay] = useState(selectedDay);
  const [clsStart, setClsStart] = useState('09:00');
  const [clsEnd, setClsEnd] = useState('10:00');
  const [clsType, setClsType] = useState<SessionType>('LECTURE');
  const [clsRoom, setClsRoom] = useState('');
  const [clsFaculty, setClsFaculty] = useState('');
  const [clsWeight, setClsWeight] = useState(1);
  const [classEffectiveDate, setClassEffectiveDate] = useState(() => {
    const key = todayDateKey().toString();
    return `${key.slice(0, 4)}-${key.slice(4, 6)}-${key.slice(6, 8)}`;
  });

  // Subject modal state
  const [subjectModalOpen, setSubjectModalOpen] = useState(false);
  const [editingSubject, setEditingSubject] = useState<AcademicSubject | null>(null);
  const [subCode, setSubCode] = useState('');
  const [subName, setSubName] = useState('');
  const [subInstructor, setSubInstructor] = useState('');
  const [subRoom, setSubRoom] = useState('');
  const [subThreshold, setSubThreshold] = useState(75);
  const [subExempt, setSubExempt] = useState(false);

  // Calendar event modal state
  const [eventModalOpen, setEventModalOpen] = useState(false);
  const [evtTitle, setEvtTitle] = useState('');
  const [evtType, setEvtType] = useState<ExceptionType>('COLLEGE_HOLIDAY');
  const [evtStartDate, setEvtStartDate] = useState(() => {
    const k = todayDateKey().toString();
    return `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
  });
  const [evtEndDate, setEvtEndDate] = useState(() => {
    const k = todayDateKey().toString();
    return `${k.slice(0, 4)}-${k.slice(4, 6)}-${k.slice(6, 8)}`;
  });
  const [evtSubjectId, setEvtSubjectId] = useState('');
  const [evtStartTime, setEvtStartTime] = useState('16:30');
  const [evtEndTime, setEvtEndTime] = useState('17:30');
  const [evtRoom, setEvtRoom] = useState('');
  const [evtNote, setEvtNote] = useState('');

  const subjectMap = new Map(subjects.map((s) => [s.id, s]));
  const versionEntries = activeVersion
    ? timetableEntries.filter((e) => e.timetableVersionId === activeVersion.id)
    : [];

  const openAddClass = (day = selectedDay) => {
    setEditingEntry(null);
    setClsSubjectId(subjects[0]?.id ?? '');
    setClsDay(day);
    setClsStart('09:00');
    setClsEnd('10:00');
    setClsType('LECTURE');
    setClsRoom(subjects[0]?.defaultRoom ?? '');
    setClsFaculty('');
    setClsWeight(1);
    setClassModalOpen(true);
  };

  const openEditClass = (entry: TimetableEntry) => {
    setEditingEntry(entry);
    setClsSubjectId(entry.subjectId);
    setClsDay(entry.dayOfWeek);
    setClsStart(minutesToTimeInput(entry.startTimeMinutes));
    setClsEnd(minutesToTimeInput(entry.endTimeMinutes));
    setClsType(entry.sessionType);
    setClsRoom(entry.room);
    setClsFaculty(entry.instructorOverride ?? '');
    setClsWeight(entry.attendanceWeight ?? 1);
    setClassModalOpen(true);
  };

  const handleSaveClass = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeVersion || !clsSubjectId) return;
    const entryInput = {
      timetableVersionId: activeVersion.id,
      subjectId: clsSubjectId,
      dayOfWeek: clsDay,
      startTimeMinutes: timeInputToMinutes(clsStart),
      endTimeMinutes: timeInputToMinutes(clsEnd),
      sessionType: clsType,
      room: clsRoom.trim(),
      instructorOverride: clsFaculty.trim(),
      electiveTag: editingEntry?.electiveTag ?? '',
      sectionTag: editingEntry?.sectionTag ?? '',
      labGroupTag: editingEntry?.labGroupTag ?? '',
      isElective: clsType === 'ELECTIVE',
      attendanceWeight: Math.max(1, clsWeight),
    };
    if (editingEntry) {
      const effective = new Date(`${classEffectiveDate}T00:00:00`);
      if (
        !/^\d{4}-\d{2}-\d{2}$/.test(classEffectiveDate) ||
        Number.isNaN(effective.getTime()) ||
        effective.toISOString().slice(0, 10) !== classEffectiveDate
      ) {
        return;
      }
      await reviseTimetableEntry(
        editingEntry.id,
        Number(classEffectiveDate.replaceAll('-', '')),
        entryInput
      );
    } else {
      await saveTimetableEntry(entryInput);
    }
    setClassModalOpen(false);
  };

  const openAddSubject = () => {
    setEditingSubject(null);
    setSubCode('');
    setSubName('');
    setSubInstructor('');
    setSubRoom('');
    setSubThreshold(75);
    setSubExempt(false);
    setSubjectModalOpen(true);
  };

  const openEditSubject = (sub: AcademicSubject) => {
    setEditingSubject(sub);
    setSubCode(sub.code);
    setSubName(sub.name);
    setSubInstructor(sub.instructor);
    setSubRoom(sub.defaultRoom);
    setSubThreshold(sub.targetAttendancePercent);
    setSubExempt(Boolean(sub.attendanceExempt));
    setSubjectModalOpen(true);
  };

  const handleSaveSubject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subName.trim()) return;
    await saveSubject({
      id: editingSubject?.id,
      code: subCode.trim().toUpperCase() || 'SUB',
      name: subName.trim(),
      instructor: subInstructor.trim() || 'TBA',
      defaultRoom: subRoom.trim() || 'TBA',
      targetAttendancePercent: subThreshold,
      attendanceExempt: subExempt,
      colorIndex: editingSubject?.colorIndex ?? subjects.length % 6,
    });
    setSubjectModalOpen(false);
  };

  const handleSaveEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!evtTitle.trim()) return;
    const startKey = Number(evtStartDate.replaceAll('-', ''));
    const endKey = Math.max(startKey, Number((evtEndDate || evtStartDate).replaceAll('-', '')));
    const isSessionEvent =
      evtType === 'CLASS_CANCELLED' ||
      evtType === 'RESCHEDULED_LECTURE' ||
      evtType === 'SPECIAL_CLASS';

    await saveCalendarEvent({
      title: evtTitle.trim(),
      type: evtType,
      startDateKey: startKey,
      endDateKey: endKey,
      subjectId: isSessionEvent ? evtSubjectId || subjects[0]?.id || null : null,
      startTimeMinutes:
        evtType === 'RESCHEDULED_LECTURE' || evtType === 'SPECIAL_CLASS'
          ? timeInputToMinutes(evtStartTime)
          : null,
      endTimeMinutes:
        evtType === 'RESCHEDULED_LECTURE' || evtType === 'SPECIAL_CLASS'
          ? timeInputToMinutes(evtEndTime)
          : null,
      room: evtRoom.trim(),
      attendanceWeight: 1,
      note: evtNote.trim(),
    });
    setEvtTitle('');
    setEvtNote('');
    setEvtRoom('');
    setEventModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Header & Pill Segmented Tabs */}
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div className="min-w-0">
          <h1 className="font-display text-[1.6rem] font-bold leading-tight tracking-[-0.025em] text-ink sm:text-[1.85rem]">
            Academic
          </h1>
          <p className="mt-0.5 text-[13px] text-ink-secondary">
            {activeVersion
              ? `${activeVersion.label} (v${activeVersion.versionNumber}) · Effective ${formatDateKey(activeVersion.effectiveFromDateKey)}`
              : 'Manage your timetable, subjects, and academic calendar'}
          </p>
          {upcomingVersion && (
            <p className="mt-1 text-[12px] font-semibold text-accent-text">
              Upcoming: {upcomingVersion.label} (v{upcomingVersion.versionNumber}) starts{' '}
              {formatDateKey(upcomingVersion.effectiveFromDateKey)}
            </p>
          )}
        </div>

        <SegmentedTabs
          ariaLabel="Academic sections"
          value={subTab}
          onChange={setSubTab}
          items={[
            ['schedule', 'Timetable'],
            ['subjects', 'Subjects'],
            ['calendar', 'Calendar'],
            ['upload', 'Upload'],
          ] as const}
        />
      </header>

      <ContextualTip
        id="academic"
        title="Setting up your timetable"
        body="Upload your timetable under Upload to extract classes automatically, or add subjects and sessions manually. Revisions support effective dates so past attendance stays accurate."
      />

      {/* SCHEDULE TAB */}
      {subTab === 'schedule' && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <SegmentedTabs
              ariaLabel="Timetable view mode"
              value={viewMode}
              onChange={setViewMode}
              items={[
                ['daily', 'Daily'],
                ['weekly', 'Weekly'],
              ] as const}
            />

            <div className="flex flex-wrap items-center gap-2">
              <Button size="sm" variant="outline" onClick={() => setSubTab('upload')}>
                <Upload className="h-4 w-4" /> Upload
              </Button>
              <Button
                size="sm"
                onClick={() => openAddClass(selectedDay)}
                disabled={subjects.length === 0}
              >
                <Plus className="h-4 w-4" /> Add Class
              </Button>
            </div>
          </div>

          {viewMode === 'daily' && (
            <>
              {/* Vertical Rounded Day Selector Pills (To-Do List & Trackizer inspired) */}
              <div
                role="group"
                aria-label="Select day of week"
                className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:px-0"
              >
                {[1, 2, 3, 4, 5, 6, 7].map((d) => {
                  const selected = selectedDay === d;
                  const isToday = d === todayDow;
                  const count = versionEntries.filter((e) => e.dayOfWeek === d).length;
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
                        className={`text-[11px] font-medium ${
                          selected ? 'text-on-accent/80' : 'text-muted'
                        }`}
                      >
                        {count} {count === 1 ? 'cls' : 'cls'}
                      </span>
                      <span className="font-display text-[15px] font-bold">
                        {dayName(d, true)}
                      </span>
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

              {(() => {
                const dayList = versionEntries.filter((e) => e.dayOfWeek === selectedDay);
                if (dayList.length === 0) {
                  return (
                    <EmptyState
                      icon={<Clock className="h-6 w-6" />}
                      title={`No classes on ${dayName(selectedDay)}`}
                      description="Add a class manually or upload your timetable document."
                      action={
                        subjects.length > 0 ? (
                          <Button size="sm" onClick={() => openAddClass(selectedDay)}>
                            <Plus className="h-4 w-4" /> Add Class
                          </Button>
                        ) : undefined
                      }
                    />
                  );
                }
                return (
                  <div className="space-y-2.5">
                    {dayList.map((entry) => {
                      const sub = subjectMap.get(entry.subjectId);
                      const accent =
                        SUBJECT_ACCENT_HEX[(sub?.colorIndex ?? 0) % SUBJECT_ACCENT_HEX.length];
                      const faculty = entry.instructorOverride || sub?.instructor;
                      const isLab = entry.sessionType === 'LAB';
                      return (
                        <Card
                          key={entry.id}
                          className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                        >
                          <div className="flex min-w-0 items-center gap-3.5">
                            <div
                              className="h-12 w-1 shrink-0 rounded-full"
                              style={{ backgroundColor: accent }}
                            />
                            <div className="min-w-0 space-y-1">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-mono-data text-[11px] font-medium text-muted">
                                  {sub?.code}
                                </span>
                                <Badge tone={isLab ? 'clay' : 'accent'}>
                                  {entry.sessionType}
                                </Badge>
                                {(entry.attendanceWeight ?? 1) > 1 && (
                                  <Badge tone="neutral">{entry.attendanceWeight} periods</Badge>
                                )}
                              </div>
                              <div className="truncate font-display text-[16px] font-semibold text-ink">
                                {sub?.name ?? 'Subject'}
                              </div>
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[12px] text-ink-secondary">
                                <span className="font-mono-data inline-flex items-center gap-1 tabular-nums-data">
                                  <Clock className="h-3 w-3 text-muted" />
                                  {formatMinutes(entry.startTimeMinutes)} –{' '}
                                  {formatMinutes(entry.endTimeMinutes)}
                                </span>
                                {entry.room && (
                                  <span className="inline-flex items-center gap-1">
                                    <MapPin className="h-3 w-3 text-muted" />
                                    {entry.room}
                                  </span>
                                )}
                                {faculty && <span className="text-muted">{faculty}</span>}
                              </div>
                            </div>
                          </div>

                          <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                            <Button
                              size="sm"
                              variant="ghost"
                              aria-label={`Edit ${sub?.code ?? 'class'}`}
                              onClick={() => openEditClass(entry)}
                            >
                              <Pencil className="h-3.5 w-3.5" /> Edit
                            </Button>
                            <button
                              type="button"
                              aria-label={`Delete ${sub?.code ?? 'class'}`}
                              onClick={() => void deleteTimetableEntry(entry.id)}
                              className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </Card>
                      );
                    })}
                  </div>
                );
              })()}
            </>
          )}

          {viewMode === 'weekly' && (
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
              {[1, 2, 3, 4, 5, 6].map((d) => {
                const list = versionEntries.filter((e) => e.dayOfWeek === d);
                return (
                  <Card key={d} className="space-y-3 p-4">
                    <div className="flex items-center justify-between border-b border-border-subtle pb-2.5">
                      <h3 className="font-display text-[16px] font-bold text-ink">
                        {dayName(d)}
                      </h3>
                      <Badge tone={d === todayDow ? 'accent' : 'neutral'}>
                        {list.length} {list.length === 1 ? 'class' : 'classes'}
                      </Badge>
                    </div>
                    {list.length === 0 ? (
                      <p className="py-2 text-[13px] text-muted">No scheduled classes.</p>
                    ) : (
                      <div className="divide-y divide-border-subtle">
                        {list.map((entry) => {
                          const sub = subjectMap.get(entry.subjectId);
                          return (
                            <button
                              key={entry.id}
                              type="button"
                              onClick={() => openEditClass(entry)}
                              className="flex min-h-[46px] w-full cursor-pointer items-center justify-between gap-2 py-2 text-left text-[13px] transition-colors duration-120 hover:text-accent-text"
                            >
                              <div className="min-w-0">
                                <span className="font-mono-data mr-1.5 text-[11px] font-medium text-muted">
                                  {sub?.code}
                                </span>
                                <span className="truncate font-semibold text-ink">
                                  {sub?.name}
                                </span>
                              </div>
                              <span className="font-mono-data shrink-0 text-[11px] text-muted tabular-nums-data">
                                {formatMinutes(entry.startTimeMinutes)}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* SUBJECTS TAB */}
      {subTab === 'subjects' && (
        <div className="space-y-4">
          <SectionHeader
            title="Academic Subjects"
            count={subjects.length}
            subtitle="Subjects linked to your timetable and attendance targets"
            action={
              <Button size="sm" onClick={openAddSubject}>
                <Plus className="h-4 w-4" /> Add Subject
              </Button>
            }
          />
          {subjects.length === 0 ? (
            <EmptyState
              icon={<BookOpen className="h-6 w-6" />}
              title="No subjects yet"
              description="Add your semester subjects to build your timetable."
            />
          ) : (
            <div className="space-y-2.5">
              {subjects.map((sub) => {
                const accent = SUBJECT_ACCENT_HEX[sub.colorIndex % SUBJECT_ACCENT_HEX.length];
                return (
                  <Card
                    key={sub.id}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div
                        className="h-10 w-1 shrink-0 rounded-full"
                        style={{ backgroundColor: accent }}
                      />
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-[15px] font-semibold text-ink">
                            {sub.name}
                          </span>
                          <span className="font-mono-data text-[11px] text-muted">{sub.code}</span>
                          {sub.attendanceExempt ? (
                            <Badge tone="neutral">Exempt</Badge>
                          ) : (
                            <Badge tone="accent">Target {sub.targetAttendancePercent}%</Badge>
                          )}
                        </div>
                        <div className="mt-0.5 text-[12px] text-muted">
                          {sub.instructor} · {sub.defaultRoom}
                        </div>
                      </div>
                    </div>

                    <div className="flex shrink-0 items-center gap-1 self-end sm:self-center">
                      <Button
                        size="sm"
                        variant="ghost"
                        aria-label={`Edit ${sub.code}`}
                        onClick={() => openEditSubject(sub)}
                      >
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </Button>
                      <button
                        type="button"
                        aria-label={`Delete ${sub.code}`}
                        onClick={() => void deleteSubject(sub.id)}
                        className="inline-flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* CALENDAR TAB */}
      {subTab === 'calendar' && (
        <div className="space-y-4">
          <SectionHeader
            title="Calendar & Exceptions"
            count={calendarEvents.length}
            subtitle="Holidays, examinations, cancelled lectures, and special classes"
            action={
              <Button size="sm" onClick={() => setEventModalOpen(true)}>
                <CalendarPlus className="h-4 w-4" /> Add Event
              </Button>
            }
          />
          {calendarEvents.length === 0 ? (
            <EmptyState
              icon={<CalendarPlus className="h-6 w-6" />}
              title="No calendar exceptions"
              description="Add college holidays, exams, or cancelled classes."
            />
          ) : (
            <div className="space-y-2.5">
              {calendarEvents.map((evt) => {
                const affectedSub = evt.subjectId ? subjectMap.get(evt.subjectId) : null;
                return (
                  <Card
                    key={evt.id}
                    className="flex flex-col justify-between gap-3 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge tone="clay">{evt.type.replaceAll('_', ' ')}</Badge>
                        <span className="font-display text-[15px] font-semibold text-ink">
                          {evt.title}
                        </span>
                        {affectedSub && (
                          <span className="font-mono-data text-[11px] text-muted">
                            ({affectedSub.code})
                          </span>
                        )}
                      </div>
                      <div className="font-mono-data text-[12px] text-ink-secondary tabular-nums-data">
                        {formatDateKey(evt.startDateKey)}
                        {evt.endDateKey !== evt.startDateKey
                          ? ` – ${formatDateKey(evt.endDateKey)}`
                          : ''}
                        {typeof evt.startTimeMinutes === 'number' &&
                        typeof evt.endTimeMinutes === 'number'
                          ? ` · ${formatMinutes(evt.startTimeMinutes)}–${formatMinutes(evt.endTimeMinutes)}`
                          : ''}
                      </div>
                      {evt.note && <p className="text-[12px] text-muted">{evt.note}</p>}
                    </div>

                    <button
                      type="button"
                      aria-label={`Delete ${evt.title}`}
                      onClick={() => void deleteCalendarEvent(evt.id)}
                      className="inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center self-end rounded-full text-muted transition-colors duration-120 hover:bg-danger-bg hover:text-danger sm:self-center"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </Card>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* UPLOAD TAB */}
      {subTab === 'upload' && (
        <AcademicAiWorkflow onActivated={() => setSubTab('schedule')} />
      )}

      {/* Class Modal */}
      <Modal
        open={classModalOpen}
        title={editingEntry ? 'Edit Class Session' : 'Add Class Session'}
        onClose={() => setClassModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveClass(e)} className="space-y-4">
          <SelectField
            label="Subject"
            value={clsSubjectId}
            onChange={(e) => setClsSubjectId(e.target.value)}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.code} — {s.name}
              </option>
            ))}
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <SelectField
              label="Day of Week"
              value={clsDay}
              onChange={(e) => setClsDay(Number(e.target.value))}
            >
              {[1, 2, 3, 4, 5, 6, 7].map((d) => (
                <option key={d} value={d}>
                  {dayName(d)}
                </option>
              ))}
            </SelectField>
            <SelectField
              label="Type"
              value={clsType}
              onChange={(e) => setClsType(e.target.value as SessionType)}
            >
              <option value="LECTURE">Lecture</option>
              <option value="LAB">Lab</option>
              <option value="TUTORIAL">Tutorial</option>
              <option value="ELECTIVE">Elective</option>
            </SelectField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Start Time"
              type="time"
              value={clsStart}
              onChange={(e) => setClsStart(e.target.value)}
            />
            <InputField
              label="End Time"
              type="time"
              value={clsEnd}
              onChange={(e) => setClsEnd(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Room / Lab"
              value={clsRoom}
              onChange={(e) => setClsRoom(e.target.value)}
              placeholder="e.g. LH-204"
            />
            <InputField
              label="Attendance Periods"
              type="number"
              min={1}
              max={6}
              value={clsWeight}
              onChange={(e) => setClsWeight(Number(e.target.value))}
            />
          </div>
          <InputField
            label="Faculty for this session"
            value={clsFaculty}
            onChange={(e) => setClsFaculty(e.target.value)}
            placeholder="Optional override"
          />
          {editingEntry && (
            <InputField
              label="Effective From Date (preserves past attendance)"
              type="date"
              value={classEffectiveDate}
              onChange={(e) => setClassEffectiveDate(e.target.value)}
            />
          )}
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={() => setClassModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Class</Button>
          </div>
        </form>
      </Modal>

      {/* Subject Modal */}
      <Modal
        open={subjectModalOpen}
        title={editingSubject ? 'Edit Subject' : 'Add Subject'}
        onClose={() => setSubjectModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveSubject(e)} className="space-y-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <InputField
              label="Code"
              value={subCode}
              onChange={(e) => setSubCode(e.target.value)}
              placeholder="EC301"
            />
            <div className="sm:col-span-2">
              <InputField
                label="Subject Name"
                value={subName}
                onChange={(e) => setSubName(e.target.value)}
                placeholder="Digital Signal Processing"
                required
              />
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <InputField
              label="Instructor"
              value={subInstructor}
              onChange={(e) => setSubInstructor(e.target.value)}
              placeholder="Dr. Menon"
            />
            <InputField
              label="Default Room"
              value={subRoom}
              onChange={(e) => setSubRoom(e.target.value)}
              placeholder="LH-204"
            />
          </div>
          <InputField
            label="Target Attendance (%)"
            type="number"
            min={50}
            max={100}
            disabled={subExempt}
            value={subThreshold}
            onChange={(e) => setSubThreshold(Number(e.target.value))}
          />
          <label className="flex min-h-[44px] cursor-pointer items-start gap-2.5 rounded-[16px] border border-border-subtle bg-subtle/50 p-3.5 text-sm">
            <input
              type="checkbox"
              checked={subExempt}
              onChange={(e) => setSubExempt(e.target.checked)}
              className="mt-0.5 h-4 w-4 accent-[var(--color-accent-solid)]"
            />
            <span>
              <span className="block font-semibold text-ink">
                Exempt from attendance tracking
              </span>
              <span className="block text-[12px] text-muted">
                Stays on your timetable, but excluded from warnings and compliance stats. Past
                records are preserved.
              </span>
            </span>
          </label>
          <ContextualTip
            id="attendanceExemption"
            title="Optional attendance exemption"
            body="If a professor does not enforce attendance for a course, mark it exempt here. You can re-enable tracking anytime without losing history."
          />
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={() => setSubjectModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Subject</Button>
          </div>
        </form>
      </Modal>

      {/* Calendar Event Modal */}
      <Modal
        open={eventModalOpen}
        title="Add Academic Calendar Event"
        onClose={() => setEventModalOpen(false)}
      >
        <form onSubmit={(e) => void handleSaveEvent(e)} className="space-y-4">
          <InputField
            label="Event Title"
            value={evtTitle}
            onChange={(e) => setEvtTitle(e.target.value)}
            placeholder="e.g. TechFest Holiday"
            required
          />
          <SelectField
            label="Type"
            value={evtType}
            onChange={(e) => setEvtType(e.target.value as ExceptionType)}
          >
            <option value="COLLEGE_HOLIDAY">College Holiday</option>
            <option value="NATIONAL_HOLIDAY">National Holiday</option>
            <option value="DEPARTMENT_HOLIDAY">Department Holiday</option>
            <option value="MID_SEM_EXAM">Mid-Sem Exam</option>
            <option value="END_SEM_EXAM">End-Sem Exam</option>
            <option value="CLASS_CANCELLED">Class Cancelled</option>
            <option value="RESCHEDULED_LECTURE">Rescheduled Lecture</option>
            <option value="SPECIAL_CLASS">Special Class</option>
          </SelectField>
          <div className="grid grid-cols-2 gap-3">
            <InputField
              label="Start Date"
              type="date"
              value={evtStartDate}
              onChange={(e) => {
                setEvtStartDate(e.target.value);
                if (e.target.value > evtEndDate) setEvtEndDate(e.target.value);
              }}
            />
            <InputField
              label="End Date"
              type="date"
              value={evtEndDate}
              onChange={(e) => setEvtEndDate(e.target.value)}
            />
          </div>
          {(evtType === 'CLASS_CANCELLED' ||
            evtType === 'RESCHEDULED_LECTURE' ||
            evtType === 'SPECIAL_CLASS') && (
            <SelectField
              label="Subject"
              value={evtSubjectId || subjects[0]?.id || ''}
              onChange={(e) => setEvtSubjectId(e.target.value)}
            >
              {subjects.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.code} — {s.name}
                </option>
              ))}
            </SelectField>
          )}
          {(evtType === 'RESCHEDULED_LECTURE' || evtType === 'SPECIAL_CLASS') && (
            <div className="grid grid-cols-3 gap-2">
              <InputField
                label="Start"
                type="time"
                value={evtStartTime}
                onChange={(e) => setEvtStartTime(e.target.value)}
              />
              <InputField
                label="End"
                type="time"
                value={evtEndTime}
                onChange={(e) => setEvtEndTime(e.target.value)}
              />
              <InputField
                label="Room"
                value={evtRoom}
                onChange={(e) => setEvtRoom(e.target.value)}
                placeholder="LH-204"
              />
            </div>
          )}
          <InputField
            label="Note (optional)"
            value={evtNote}
            onChange={(e) => setEvtNote(e.target.value)}
            placeholder="Details or rescheduled timing"
          />
          <div className="flex justify-end gap-2 border-t border-border-subtle pt-4">
            <Button type="button" variant="outline" onClick={() => setEventModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit">Save Event</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
