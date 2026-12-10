package com.example.semly.services.ai

import android.graphics.Bitmap
import android.util.Log
import com.example.semly.domain.model.AiClarificationQuestion
import com.example.semly.domain.model.AiMessExtractionResult
import com.example.semly.domain.model.AiTimetableExtractionResult
import com.example.semly.domain.model.ExtractedMealDraft
import com.example.semly.domain.model.ExtractedSessionDraft
import com.example.semly.domain.model.FoodItem
import com.example.semly.domain.model.MealCategory
import com.example.semly.domain.model.SessionType
import com.google.firebase.Firebase
import com.google.firebase.ai.GenerativeModel
import com.google.firebase.ai.ai
import com.google.firebase.ai.type.QuotaExceededException
import com.google.firebase.ai.type.RequestTimeoutException
import com.google.firebase.ai.type.Schema
import com.google.firebase.ai.type.ServerException
import com.google.firebase.ai.type.ThinkingLevel
import com.google.firebase.ai.type.content
import com.google.firebase.ai.type.generationConfig
import com.google.firebase.ai.type.thinkingConfig
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.TimeoutCancellationException
import kotlinx.coroutines.currentCoroutineContext
import kotlinx.coroutines.ensureActive
import kotlinx.coroutines.withTimeout
import org.json.JSONObject

private const val TAG = "GeminiAiDocProcessor"
private const val PRIMARY_TIMEOUT_MS = 25_000L
private const val FALLBACK_TIMEOUT_MS = 35_000L

private val TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:429|503|504)\\b")
private val NON_TRANSIENT_HTTP_STATUS_REGEX = Regex("\\b(?:400|401|403)\\b")
private val TRANSIENT_SERVER_ERROR_PHRASES = listOf(
    "unavailable",
    "overloaded",
    "high demand",
    "resource exhausted",
    "resource_exhausted",
    "quota",
    "rate limit",
    "too many requests",
    "deadline exceeded",
)

interface AiDocumentProcessor {
    suspend fun extractAcademicTimetable(
        bitmaps: List<Bitmap>,
        studentProfileHint: String
    ): AiTimetableExtractionResult

    suspend fun extractMessMenu(
        bitmaps: List<Bitmap>,
        contextHint: String
    ): AiMessExtractionResult
}

class GeminiAiDocumentProcessor : AiDocumentProcessor {

    private val academicSchema by lazy {
        Schema.obj(
            properties = mapOf(
                "rawSummary" to Schema.string("Brief summary of the uploaded timetable layout and ambiguities"),
                "detectedSections" to Schema.array(Schema.string(), "Distinct sections found in document, empty if none"),
                "detectedLabGroups" to Schema.array(Schema.string(), "Distinct lab groups found in document, empty if none"),
                "detectedElectives" to Schema.array(Schema.string(), "Elective or minor courses found in document, empty if none"),
                "ambiguities" to Schema.array(Schema.string(), "List of uncertain or conflicting entries"),
                "clarificationQuestions" to Schema.array(
                    Schema.obj(
                        properties = mapOf(
                            "id" to Schema.string("Unique identifier"),
                            "prompt" to Schema.string("Question tailored specifically to ambiguities in this document"),
                            "category" to Schema.string("SECTION, LAB_GROUP, ELECTIVE, MINOR, or OTHER"),
                            "options" to Schema.array(Schema.string(), "Candidate options extracted from the document")
                        )
                    ),
                    "Dynamic clarification questions ONLY for ambiguities actually present in this document"
                ),
                "sessions" to Schema.array(
                    Schema.obj(
                        properties = mapOf(
                            "subjectCode" to Schema.string("Course code if shown, else empty string"),
                            "subjectName" to Schema.string("Subject title"),
                            "dayOfWeek" to Schema.integer("1 for Monday through 7 for Sunday"),
                            "startTimeMinutes" to Schema.integer("Minutes from midnight, e.g. 540 for 9:00 AM"),
                            "endTimeMinutes" to Schema.integer("Minutes from midnight, e.g. 600 for 10:00 AM"),
                            "sessionType" to Schema.enumeration(
                                listOf("LECTURE", "LAB", "TUTORIAL", "ELECTIVE"),
                                "Class session category"
                            ),
                            "room" to Schema.string("Classroom or lab name if present, else empty"),
                            "sectionTag" to Schema.string("Section label if restricted to a section, else empty"),
                            "labGroupTag" to Schema.string("Lab group if restricted to a group, else empty"),
                            "isElective" to Schema.boolean("True if elective/minor"),
                            "isUncertain" to Schema.boolean("True if text is blurry or conflicting"),
                            "uncertaintyReason" to Schema.string("Why uncertain, or empty")
                        )
                    )
                )
            )
        )
    }

    private val messSchema by lazy {
        Schema.obj(
            properties = mapOf(
                "summary" to Schema.string("Brief overview of extracted mess menu"),
                "uncertainEntries" to Schema.array(Schema.string(), "Blurry or ambiguous menu entries"),
                "meals" to Schema.array(
                    Schema.obj(
                        properties = mapOf(
                            "dayOfWeek" to Schema.integer("1 for Monday through 7 for Sunday"),
                            "category" to Schema.enumeration(
                                listOf("BREAKFAST", "LUNCH", "SNACKS", "DINNER"),
                                "Meal category"
                            ),
                            "startTimeMinutes" to Schema.integer("Minutes from midnight"),
                            "endTimeMinutes" to Schema.integer("Minutes from midnight"),
                            "isUncertain" to Schema.boolean("True if partially illegible"),
                            "items" to Schema.array(
                                Schema.obj(
                                    properties = mapOf(
                                        "name" to Schema.string("Dish name"),
                                        "isSpecial" to Schema.boolean("True if marked as special dish"),
                                        "isVeg" to Schema.boolean("False if meat/egg/fish dish, else true")
                                    )
                                )
                            )
                        )
                    )
                )
            )
        )
    }

    private fun academicConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = academicSchema
        maxOutputTokens = 8192
        thinkingConfig = thinkingConfig { thinkingLevel = level }
    }

    private fun messConfig(level: ThinkingLevel) = generationConfig {
        responseMimeType = "application/json"
        responseSchema = messSchema
        maxOutputTokens = 8192
        thinkingConfig = thinkingConfig { thinkingLevel = level }
    }

    private val primaryAcademicModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = academicConfig(ThinkingLevel.LOW)
        )
    }

    private val fallbackAcademicModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = academicConfig(ThinkingLevel.MINIMAL)
        )
    }

    private val primaryMessModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-4-hydrogen",
            generationConfig = messConfig(ThinkingLevel.LOW)
        )
    }

    private val fallbackMessModel by lazy {
        Firebase.ai.generativeModel(
            modelName = "gemini-3.5-flash-lite",
            generationConfig = messConfig(ThinkingLevel.MINIMAL)
        )
    }

    override suspend fun extractAcademicTimetable(
        bitmaps: List<Bitmap>,
        studentProfileHint: String
    ): AiTimetableExtractionResult {
        val promptContent = content {
            text(
                """
                Analyze this college academic timetable carefully.
                Student context: $studentProfileHint
                Rules:
                1. Extract every visible class slot with exact dayOfWeek (1=Mon..7=Sun) and start/end times in minutes from midnight.
                2. Detect if there are multiple sections, lab groups, electives, or minors in the document.
                3. Generate clarificationQuestions ONLY for ambiguities actually present in this image/document. If there are no electives, do NOT ask about electives. If there are no lab groups, do NOT ask about lab groups.
                4. Never invent missing classes or rooms; mark uncertain entries with isUncertain=true and explain in uncertaintyReason.
                """.trimIndent()
            )
            bitmaps.forEach { image(it) }
        }

        val jsonText = runWithFallback(primaryAcademicModel, fallbackAcademicModel) { model ->
            val buffer = StringBuilder()
            model.generateContentStream(promptContent).collect { chunk ->
                buffer.append(chunk.text.orEmpty())
            }
            buffer.toString()
        }

        if (jsonText.isBlank()) {
            error("Gemini returned an empty timetable response.")
        }

        return parseAcademicResult(jsonText)
    }

    override suspend fun extractMessMenu(
        bitmaps: List<Bitmap>,
        contextHint: String
    ): AiMessExtractionResult {
        val promptContent = content {
            text(
                """
                Analyze this college hostel mess menu carefully.
                Context: $contextHint
                Rules:
                1. Extract meals by dayOfWeek (1=Mon..7=Sun) and category (BREAKFAST, LUNCH, SNACKS, DINNER).
                2. If meal timings are printed, convert to minutes from midnight; otherwise use sensible defaults (Breakfast 450-570, Lunch 750-870, Snacks 1005-1065, Dinner 1170-1290).
                3. Mark special dishes with isSpecial=true and non-vegetarian dishes (chicken, egg, fish, mutton) with isVeg=false.
                4. Flag blurry or ambiguous entries in uncertainEntries instead of guessing.
                """.trimIndent()
            )
            bitmaps.forEach { image(it) }
        }

        val jsonText = runWithFallback(primaryMessModel, fallbackMessModel) { model ->
            val buffer = StringBuilder()
            model.generateContentStream(promptContent).collect { chunk ->
                buffer.append(chunk.text.orEmpty())
            }
            buffer.toString()
        }

        if (jsonText.isBlank()) {
            error("Gemini returned an empty mess menu response.")
        }

        return parseMessResult(jsonText)
    }

    private fun parseAcademicResult(rawJson: String): AiTimetableExtractionResult {
        val root = JSONObject(rawJson)
        val rawSummary = root.optString("rawSummary", "Extracted timetable")
        val sections = root.optJSONArray("detectedSections").toStringList()
        val labGroups = root.optJSONArray("detectedLabGroups").toStringList()
        val electives = root.optJSONArray("detectedElectives").toStringList()
        val ambiguities = root.optJSONArray("ambiguities").toStringList()

        val questionsArr = root.optJSONArray("clarificationQuestions")
        val questions = if (questionsArr != null) {
            (0 until questionsArr.length()).map { i ->
                val q = questionsArr.getJSONObject(i)
                AiClarificationQuestion(
                    id = q.optString("id", "q_$i"),
                    prompt = q.optString("prompt", ""),
                    category = q.optString("category", "OTHER"),
                    options = q.optJSONArray("options").toStringList()
                )
            }.filter { it.prompt.isNotBlank() && it.options.isNotEmpty() }
        } else {
            emptyList()
        }

        val sessionsArr = root.optJSONArray("sessions")
        val drafts = if (sessionsArr != null) {
            (0 until sessionsArr.length()).mapNotNull { i ->
                val s = sessionsArr.getJSONObject(i)
                val name = s.optString("subjectName", "").trim()
                if (name.isEmpty()) return@mapNotNull null
                val rawType = s.optString("sessionType", "LECTURE")
                val type = SessionType.entries.firstOrNull { it.name == rawType } ?: SessionType.LECTURE
                ExtractedSessionDraft(
                    subjectCode = s.optString("subjectCode", "").trim(),
                    subjectName = name,
                    dayOfWeek = s.optInt("dayOfWeek", 1).coerceIn(1, 7),
                    startTimeMinutes = s.optInt("startTimeMinutes", 540).coerceIn(0, 1439),
                    endTimeMinutes = s.optInt("endTimeMinutes", 600).coerceIn(1, 1439),
                    sessionType = type,
                    room = s.optString("room", "").trim(),
                    sectionTag = s.optString("sectionTag", "").trim(),
                    labGroupTag = s.optString("labGroupTag", "").trim(),
                    isElective = s.optBoolean("isElective", false),
                    isUncertain = s.optBoolean("isUncertain", false),
                    uncertaintyReason = s.optString("uncertaintyReason", "")
                )
            }
        } else {
            emptyList()
        }

        return AiTimetableExtractionResult(
            rawSummary = rawSummary,
            detectedSections = sections,
            detectedLabGroups = labGroups,
            detectedElectives = electives,
            clarificationQuestions = questions,
            sessionDrafts = drafts,
            ambiguities = ambiguities
        )
    }

    private fun parseMessResult(rawJson: String): AiMessExtractionResult {
        val root = JSONObject(rawJson)
        val summary = root.optString("summary", "Extracted weekly mess menu")
        val uncertain = root.optJSONArray("uncertainEntries").toStringList()
        val mealsArr = root.optJSONArray("meals")
        val meals = if (mealsArr != null) {
            (0 until mealsArr.length()).map { i ->
                val m = mealsArr.getJSONObject(i)
                val rawCat = m.optString("category", "LUNCH")
                val cat = MealCategory.entries.firstOrNull { it.name == rawCat } ?: MealCategory.LUNCH
                val itemsArr = m.optJSONArray("items")
                val items = if (itemsArr != null) {
                    (0 until itemsArr.length()).mapNotNull { j ->
                        val itemObj = itemsArr.getJSONObject(j)
                        val dishName = itemObj.optString("name", "").trim()
                        if (dishName.isEmpty()) return@mapNotNull null
                        FoodItem(
                            name = dishName,
                            isSpecial = itemObj.optBoolean("isSpecial", false),
                            isVeg = itemObj.optBoolean("isVeg", true)
                        )
                    }
                } else {
                    emptyList()
                }
                ExtractedMealDraft(
                    dayOfWeek = m.optInt("dayOfWeek", 1).coerceIn(1, 7),
                    category = cat,
                    startTimeMinutes = m.optInt("startTimeMinutes", cat.defaultStartMinutes),
                    endTimeMinutes = m.optInt("endTimeMinutes", cat.defaultEndMinutes),
                    items = items,
                    isUncertain = m.optBoolean("isUncertain", false)
                )
            }
        } else {
            emptyList()
        }

        return AiMessExtractionResult(
            summary = summary,
            meals = meals,
            uncertainEntries = uncertain
        )
    }

    private fun org.json.JSONArray?.toStringList(): List<String> {
        if (this == null) return emptyList()
        return (0 until length()).mapNotNull { optString(it).takeIf { str -> str.isNotBlank() } }
    }

    private fun isTransientAiFailure(e: Exception): Boolean {
        if (e is RequestTimeoutException || e is QuotaExceededException) {
            return true
        }
        if (e is ServerException) {
            val message = e.message.orEmpty().lowercase()
            if ("app check" in message || NON_TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message)) {
                return false
            }
            return TRANSIENT_HTTP_STATUS_REGEX.containsMatchIn(message) ||
                TRANSIENT_SERVER_ERROR_PHRASES.any { phrase -> phrase in message }
        }
        return false
    }

    private suspend fun <T> runWithFallback(
        primary: GenerativeModel,
        fallback: GenerativeModel,
        block: suspend (GenerativeModel) -> T
    ): T {
        try {
            return withTimeout(PRIMARY_TIMEOUT_MS) { block(primary) }
        } catch (e: TimeoutCancellationException) {
            currentCoroutineContext().ensureActive()
            Log.w(TAG, "Primary model timed out after ${PRIMARY_TIMEOUT_MS}ms; falling back", e)
        } catch (e: CancellationException) {
            throw e
        } catch (e: Exception) {
            if (!isTransientAiFailure(e)) {
                throw e
            }
            Log.w(TAG, "Primary model hit transient error; falling back", e)
        }
        return withTimeout(FALLBACK_TIMEOUT_MS) { block(fallback) }
    }
}
