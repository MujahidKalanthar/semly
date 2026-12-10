package com.example.semly.data.seed

import com.example.semly.data.local.db.AcademicExceptionEntity
import com.example.semly.data.local.db.AttendanceRecordEntity
import com.example.semly.data.local.db.ClassSessionEntity
import com.example.semly.data.local.db.FoodPreferenceEntity
import com.example.semly.data.local.db.MessSlotEntity
import com.example.semly.data.local.db.SemlyDatabase
import com.example.semly.data.local.db.SubjectEntity
import com.example.semly.data.local.db.SyncOperationEntity
import com.example.semly.data.local.db.TimetableVersionEntity
import com.example.semly.data.local.db.toEntity
import com.example.semly.data.local.prefs.UserPreferencesStore
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.ExceptionType
import com.example.semly.domain.model.FoodItem
import com.example.semly.domain.model.MealCategory
import com.example.semly.domain.model.MealSlot
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.SessionType
import com.example.semly.domain.model.SyncStatus
import com.example.semly.domain.model.UserProfile
import com.example.semly.utils.DateUtils

/**
 * Isolated demonstration dataset seeder for initial populated launch and explicit demo reset.
 * Production business logic never depends on hardcoded values here.
 */
object DemoDataSeeder {

    suspend fun seedAll(
        db: SemlyDatabase,
        prefs: UserPreferencesStore,
        preserveOnboardingStatus: Boolean = false
    ) {
        val todayKey = DateUtils.todayDateKey()
        val now = System.currentTimeMillis()
        val semesterStartKey = DateUtils.dateKeyOffsetDays(-28, todayKey)

        // 1. Profile & Preferences
        prefs.updateUserProfile(
            UserProfile(
                id = "local_student",
                name = "Aarav Nair",
                email = "aarav.nair@campus.edu",
                onboardingCompleted = preserveOnboardingStatus
            )
        )
        prefs.updateAcademicProfile(
            AcademicProfile(
                institution = "National Institute of Technology",
                department = "Electronics & Communication",
                academicYear = "3rd Year",
                currentSemester = "Semester 5",
                section = "ECE-B · Lab G2",
                defaultThresholdPercent = 75
            )
        )
        prefs.updateNotificationPreference(NotificationPreference())

        // 2. Subjects
        val subjects = listOf(
            SubjectEntity("sub_dsp", "EC301", "Digital Signal Processing", "Dr. Kavita Menon", "LH-204", 75, 0),
            SubjectEntity("sub_vlsi", "EC303", "CMOS VLSI Design", "Prof. R. Subramanian", "LH-108", 75, 1),
            SubjectEntity("sub_comm", "EC305", "Digital Communication", "Dr. Siddharth Rao", "LH-204", 75, 2),
            SubjectEntity("sub_emb", "EC307L", "Embedded Systems Lab", "Prof. Neha Kulkarni", "ECE Lab-2", 75, 3),
            SubjectEntity("sub_ml", "OE312", "Applied Machine Learning", "Dr. Vikram Joshi", "CS-301", 75, 4)
        )

        // 3. Timetable Version
        val versionId = "tt_v1"
        val version = TimetableVersionEntity(
            id = versionId,
            versionNumber = 1,
            label = "Sem 5 Regular Timetable",
            effectiveFromDateKey = semesterStartKey,
            isActive = true,
            createdAtMillis = now - 86_400_000L * 28,
            sourceDocumentId = null
        )

        // 4. Weekly Sessions (Mon=1..Fri=5)
        val sessions = listOf(
            // Monday
            ClassSessionEntity("ses_mon_1", versionId, "sub_dsp", 1, 9 * 60, 10 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_mon_2", versionId, "sub_vlsi", 1, 10 * 60 + 15, 11 * 60 + 15, SessionType.LECTURE.name, "LH-108", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_mon_3", versionId, "sub_ml", 1, 14 * 60, 15 * 60, SessionType.ELECTIVE.name, "CS-301", "Open Elective", "", true, false, "Weekly"),
            // Tuesday
            ClassSessionEntity("ses_tue_1", versionId, "sub_comm", 2, 9 * 60, 10 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_tue_2", versionId, "sub_dsp", 2, 11 * 60, 12 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_tue_3", versionId, "sub_emb", 2, 14 * 60, 16 * 60 + 30, SessionType.LAB.name, "ECE Lab-2", "ECE-B", "G2", false, false, "Weekly"),
            // Wednesday
            ClassSessionEntity("ses_wed_1", versionId, "sub_vlsi", 3, 9 * 60, 10 * 60, SessionType.LECTURE.name, "LH-108", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_wed_2", versionId, "sub_comm", 3, 10 * 60 + 15, 11 * 60 + 15, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_wed_3", versionId, "sub_ml", 3, 15 * 60, 16 * 60, SessionType.ELECTIVE.name, "CS-301", "Open Elective", "", true, false, "Weekly"),
            // Thursday
            ClassSessionEntity("ses_thu_1", versionId, "sub_dsp", 4, 9 * 60, 10 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_thu_2", versionId, "sub_vlsi", 4, 11 * 60, 12 * 60, SessionType.TUTORIAL.name, "LH-108", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_thu_3", versionId, "sub_emb", 4, 14 * 60, 16 * 60 + 30, SessionType.LAB.name, "ECE Lab-2", "ECE-B", "G2", false, false, "Weekly"),
            // Friday
            ClassSessionEntity("ses_fri_1", versionId, "sub_comm", 5, 9 * 60, 10 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            ClassSessionEntity("ses_fri_2", versionId, "sub_ml", 5, 10 * 60 + 15, 11 * 60 + 15, SessionType.ELECTIVE.name, "CS-301", "Open Elective", "", true, false, "Weekly"),
            ClassSessionEntity("ses_fri_3", versionId, "sub_dsp", 5, 14 * 60, 15 * 60, SessionType.LECTURE.name, "LH-204", "ECE-B", "", false, false, "Weekly"),
            // Saturday (extra morning seminar/tutorial so weekend opens also feel rich if opened Sat)
            ClassSessionEntity("ses_sat_1", versionId, "sub_ml", 6, 10 * 60, 11 * 60, SessionType.ELECTIVE.name, "CS-301", "Open Elective", "", true, false, "Alternate Sat")
        )

        // 5. Realistic Historical Attendance Records (last 21 days, excluding today so today's check-in is actionable!)
        val records = mutableListOf<AttendanceRecordEntity>()
        var recCounter = 1
        for (offset in -21..-1) {
            val dk = DateUtils.dateKeyOffsetDays(offset, todayKey)
            val dow = DateUtils.dayOfWeekForDateKey(dk)
            val daySessions = sessions.filter { it.dayOfWeek == dow }
            daySessions.forEachIndexed { idx, ses ->
                // Craft distinct health profiles across subjects:
                // sub_dsp -> ~86% (Safe)
                // sub_vlsi -> ~75% (At Risk)
                // sub_comm -> ~66% (Critical)
                // sub_emb -> 100% (Safe)
                // sub_ml -> ~78% with 1 attendance-not-taken
                val status: AttendanceStatus
                val physically: Boolean
                val taken: Boolean
                val credited: Boolean

                when (ses.subjectId) {
                    "sub_dsp" -> {
                        if (recCounter % 7 == 0) {
                            status = AttendanceStatus.MISSED; physically = false; taken = true; credited = false
                        } else {
                            status = AttendanceStatus.ATTENDED; physically = true; taken = true; credited = true
                        }
                    }
                    "sub_vlsi" -> {
                        when {
                            recCounter % 4 == 0 -> {
                                status = AttendanceStatus.MISSED; physically = false; taken = true; credited = false
                            }
                            recCounter % 9 == 0 -> {
                                status = AttendanceStatus.ATTENDANCE_NOT_TAKEN; physically = true; taken = false; credited = false
                            }
                            else -> {
                                status = AttendanceStatus.ATTENDED; physically = true; taken = true; credited = true
                            }
                        }
                    }
                    "sub_comm" -> {
                        if (recCounter % 3 == 0) {
                            status = AttendanceStatus.MISSED; physically = false; taken = true; credited = false
                        } else {
                            status = AttendanceStatus.ATTENDED; physically = true; taken = true; credited = true
                        }
                    }
                    "sub_emb" -> {
                        status = AttendanceStatus.ATTENDED; physically = true; taken = true; credited = true
                    }
                    else -> { // sub_ml
                        when {
                            idx == 0 && offset == -3 -> {
                                status = AttendanceStatus.ATTENDANCE_NOT_TAKEN; physically = true; taken = false; credited = false
                            }
                            recCounter % 5 == 0 -> {
                                status = AttendanceStatus.MISSED; physically = false; taken = true; credited = false
                            }
                            else -> {
                                status = AttendanceStatus.ATTENDED; physically = true; taken = true; credited = true
                            }
                        }
                    }
                }

                records.add(
                    AttendanceRecordEntity(
                        id = "rec_${dk}_${ses.id}",
                        sessionId = ses.id,
                        subjectId = ses.subjectId,
                        dateKey = dk,
                        status = status.name,
                        physicallyAttended = physically,
                        attendanceTaken = taken,
                        credited = credited,
                        notes = if (status == AttendanceStatus.ATTENDANCE_NOT_TAKEN) "Professor skipped roll call" else "",
                        updatedAtMillis = now + offset * 86_400_000L,
                        historySummary = "Recorded during daily check-in"
                    )
                )
                recCounter++
            }
        }

        // 6. Academic Calendar Exceptions (upcoming holiday + mid-sem exams + a past cancelled class)
        val exceptions = listOf(
            AcademicExceptionEntity(
                id = "ex_founder_day",
                title = "Institute Foundation Day",
                type = ExceptionType.COLLEGE_HOLIDAY.name,
                startDateKey = DateUtils.dateKeyOffsetDays(4, todayKey),
                endDateKey = DateUtils.dateKeyOffsetDays(4, todayKey),
                subjectId = null,
                note = "No regular lectures or labs scheduled"
            ),
            AcademicExceptionEntity(
                id = "ex_midsem",
                title = "Mid-Semester Examinations",
                type = ExceptionType.MID_SEM_EXAM.name,
                startDateKey = DateUtils.dateKeyOffsetDays(12, todayKey),
                endDateKey = DateUtils.dateKeyOffsetDays(16, todayKey),
                subjectId = null,
                note = "Regular timetable paused during exam week"
            )
        )

        // 7. Complete 7-Day Weekly Mess Menu
        val messSlots = buildDemoMessMenu()

        // 8. Favourite Food Preferences
        val foodPrefs = listOf(
            FoodPreferenceEntity("fp_biryani", "chicken biryani", "Chicken Biryani", isFavourite = true, notifyOnAppearance = true),
            FoodPreferenceEntity("fp_paneer", "paneer tikka masala", "Paneer Tikka Masala", isFavourite = true, notifyOnAppearance = true),
            FoodPreferenceEntity("fp_gulab", "gulab jamun", "Gulab Jamun", isFavourite = true, notifyOnAppearance = true),
            FoodPreferenceEntity("fp_dosa", "masala dosa", "Masala Dosa", isFavourite = true, notifyOnAppearance = false)
        )

        // 9. Clear and populate database atomically
        db.subjectDao().clearAll()
        db.timetableDao().clearAllSessions()
        db.timetableDao().clearAllVersions()
        db.attendanceDao().clearAll()
        db.academicExceptionDao().clearAll()
        db.messDao().clearAllSlots()
        db.messDao().clearAllFoodPreferences()
        db.documentDao().clearAll()
        db.syncDao().clearAll()

        db.subjectDao().upsertAll(subjects)
        db.timetableDao().upsertVersion(version)
        db.timetableDao().upsertSessions(sessions)
        db.attendanceDao().upsertAll(records)
        db.academicExceptionDao().upsertAll(exceptions)
        db.messDao().upsertSlots(messSlots.map { it.toEntity() })
        db.messDao().upsertFoodPreferences(foodPrefs)

        db.syncDao().upsert(
            SyncOperationEntity(
                id = "sync_init",
                entityType = "ProfileAndTimetable",
                entityId = versionId,
                action = "LOCAL_SNAPSHOT",
                payloadJson = "{\"status\":\"local_ready\"}",
                status = SyncStatus.LOCAL_ONLY.name,
                createdAtMillis = now
            )
        )

        prefs.markDemoSeeded(true)
    }

    private fun buildDemoMessMenu(): List<MealSlot> {
        val weekMenus = mapOf(
            1 to listOf( // Monday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Poha & Sev"), FoodItem("Boiled Eggs", isVeg = false), FoodItem("Banana"), FoodItem("Filter Coffee")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Steamed Rice"), FoodItem("Dal Tadka"), FoodItem("Aloo Gobhi"), FoodItem("Phulka"), FoodItem("Curd")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Samosa & Mint Chutney", isSpecial = true), FoodItem("Masala Chai")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Jeera Rice"), FoodItem("Paneer Tikka Masala", isSpecial = true), FoodItem("Chapati"), FoodItem("Moong Dal")
                )
            ),
            2 to listOf( // Tuesday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Idli Sambar"), FoodItem("Coconut Chutney"), FoodItem("Sprouts Salad"), FoodItem("Milk / Tea")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Rajma Chawal", isSpecial = true), FoodItem("Jeera Aloo"), FoodItem("Chapati"), FoodItem("Boondi Raita")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Veg Sandwich"), FoodItem("Iced Lemon Tea")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Plain Rice"), FoodItem("Mix Veg Curry"), FoodItem("Dal Fry"), FoodItem("Gulab Jamun", isSpecial = true)
                )
            ),
            3 to listOf( // Wednesday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Aloo Paratha & Curd", isSpecial = true), FoodItem("Pickle"), FoodItem("Fresh Watermelon"), FoodItem("Tea / Coffee")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Lemon Rice"), FoodItem("Chole Masala"), FoodItem("Bhindi Fry"), FoodItem("Phulka")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Vada Pav"), FoodItem("Ginger Chai")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Chicken Biryani", isSpecial = true, isVeg = false), FoodItem("Veg Pulao"), FoodItem("Mirchi Ka Salan"), FoodItem("Onion Raita")
                )
            ),
            4 to listOf( // Thursday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Masala Dosa", isSpecial = true), FoodItem("Sambar"), FoodItem("Tomato Chutney"), FoodItem("Filter Coffee")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Steamed Rice"), FoodItem("Kadhi Pakora"), FoodItem("Jeera Bhindi"), FoodItem("Chapati")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Corn Chaat"), FoodItem("Masala Tea")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Veg Fried Rice"), FoodItem("Gobi Manchurian", isSpecial = true), FoodItem("Dal Makhani"), FoodItem("Tandoori Roti")
                )
            ),
            5 to listOf( // Friday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Upma & Chutney"), FoodItem("Bread Butter Jam"), FoodItem("Omelette", isVeg = false), FoodItem("Coffee")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Steamed Rice"), FoodItem("Sambar"), FoodItem("Cabbage Poriyal"), FoodItem("Curd Rice"), FoodItem("Papad")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Bread Pakora"), FoodItem("Tea")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Butter Naan"), FoodItem("Paneer Butter Masala", isSpecial = true), FoodItem("Dal Tadka"), FoodItem("Ice Cream")
                )
            ),
            6 to listOf( // Saturday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Chole Bhature", isSpecial = true), FoodItem("Onion Salad"), FoodItem("Lassi / Tea")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Khichdi"), FoodItem("Begun Bhaja"), FoodItem("Aloo Chokha"), FoodItem("Curd")
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Bhel Puri"), FoodItem("Hot Coffee")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Steamed Rice"), FoodItem("Egg Curry", isVeg = false), FoodItem("Palak Paneer"), FoodItem("Chapati")
                )
            ),
            7 to listOf( // Sunday
                MealCategory.BREAKFAST to listOf(
                    FoodItem("Masala Dosa", isSpecial = true), FoodItem("Vada"), FoodItem("Sambar"), FoodItem("Filter Coffee")
                ),
                MealCategory.LUNCH to listOf(
                    FoodItem("Chicken Biryani", isSpecial = true, isVeg = false), FoodItem("Paneer Biryani", isSpecial = true), FoodItem("Raita"), FoodItem("Gulab Jamun", isSpecial = true)
                ),
                MealCategory.SNACKS to listOf(
                    FoodItem("Pav Bhaji", isSpecial = true), FoodItem("Masala Chai")
                ),
                MealCategory.DINNER to listOf(
                    FoodItem("Tomato Soup"), FoodItem("Chapati"), FoodItem("Dal Fry"), FoodItem("Aloo Matar")
                )
            )
        )

        return weekMenus.flatMap { (dow, meals) ->
            meals.map { (category, items) ->
                MealSlot(
                    id = "mess_${dow}_${category.name.lowercase()}",
                    dayOfWeek = dow,
                    category = category,
                    startTimeMinutes = category.defaultStartMinutes,
                    endTimeMinutes = category.defaultEndMinutes,
                    items = items
                )
            }
        }
    }
}
