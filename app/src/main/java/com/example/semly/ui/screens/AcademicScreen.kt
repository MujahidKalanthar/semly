package com.example.semly.ui.screens

import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Delete
import androidx.compose.material.icons.outlined.Description
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.EventBusy
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.PictureAsPdf
import androidx.compose.material.icons.outlined.WarningAmber
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FloatingActionButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.semly.domain.model.ClassSession
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.ExceptionType
import com.example.semly.domain.model.SessionType
import com.example.semly.domain.model.Subject
import com.example.semly.ui.SemlyViewModel
import com.example.semly.ui.components.EmptyStateCard
import com.example.semly.ui.components.SectionHeader
import com.example.semly.ui.components.SemlyCard
import com.example.semly.ui.state.AcademicAiUiState
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils

@Composable
fun AcademicScreen(
    state: SemlyUiState,
    viewModel: SemlyViewModel,
    requestedSubTab: Int = 0
) {
    var selectedSubTab by remember { mutableIntStateOf(requestedSubTab) }
    LaunchedEffect(requestedSubTab) {
        selectedSubTab = requestedSubTab
    }

    var selectedDay by remember { mutableIntStateOf(DateUtils.todayDayOfWeek()) }
    var showSubjectDialog by remember { mutableStateOf(false) }
    var editingSubject by remember { mutableStateOf<Subject?>(null) }
    var showSessionDialog by remember { mutableStateOf(false) }
    var editingSession by remember { mutableStateOf<ClassSession?>(null) }
    var showExceptionDialog by remember { mutableStateOf(false) }

    val imagePicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) viewModel.onDocumentSelected(uri, DocumentModule.ACADEMIC)
    }

    val pdfPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) viewModel.onDocumentSelected(uri, DocumentModule.ACADEMIC)
    }

    Scaffold(
        floatingActionButton = {
            if (selectedSubTab == 0) {
                FloatingActionButton(
                    onClick = {
                        editingSession = null
                        showSessionDialog = true
                    },
                    modifier = Modifier.testTag("academic_add_session_fab")
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = "Add class slot")
                }
            } else if (selectedSubTab == 2) {
                FloatingActionButton(
                    onClick = { showExceptionDialog = true },
                    modifier = Modifier.testTag("academic_add_exception_fab")
                ) {
                    Icon(Icons.Outlined.Add, contentDescription = "Add academic exception")
                }
            }
        }
    ) { innerPadding ->
        LazyColumn(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding),
            contentPadding = PaddingValues(16.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            item {
                Text("Academic", style = MaterialTheme.typography.headlineMedium)
                Spacer(modifier = Modifier.height(10.dp))
                val tabs = listOf("Timetable", "AI Upload", "Exceptions")
                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                    tabs.forEachIndexed { idx, label ->
                        SegmentedButton(
                            selected = selectedSubTab == idx,
                            onClick = { selectedSubTab = idx },
                            shape = SegmentedButtonDefaults.itemShape(index = idx, count = tabs.size),
                            label = { Text(label, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                        )
                    }
                }
            }

            when (selectedSubTab) {
                0 -> {
                    // Active Timetable Version & Subject Manager
                    item {
                        SemlyCard(containerColor = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f)) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(
                                        text = state.activeVersion?.label ?: "No Active Version",
                                        style = MaterialTheme.typography.titleSmall
                                    )
                                    Text(
                                        text = "v${state.activeVersion?.versionNumber ?: 1} · Effective ${state.activeVersion?.let { DateUtils.formatDateKey(it.effectiveFromDateKey) } ?: "Today"} · ${state.timetableVersions.size} version(s)",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                TextButton(onClick = {
                                    editingSubject = null
                                    showSubjectDialog = true
                                }) {
                                    Text("+ Subject")
                                }
                            }
                        }
                    }

                    // Day Selector
                    item {
                        LazyRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            items((1..7).toList()) { dow ->
                                FilterChip(
                                    selected = selectedDay == dow,
                                    onClick = { selectedDay = dow },
                                    label = { Text(DateUtils.dayName(dow, short = true)) }
                                )
                            }
                        }
                    }

                    val daySessions = state.sessions
                        .filter { it.dayOfWeek == selectedDay }
                        .sortedBy { it.startTimeMinutes }
                    val subjectMap = state.subjects.associateBy { it.id }

                    if (daySessions.isEmpty()) {
                        item {
                            EmptyStateCard(
                                icon = Icons.Outlined.Edit,
                                title = "No classes on ${DateUtils.dayName(selectedDay)}",
                                description = "Tap + to manually add a lecture, lab, or elective slot.",
                                action = {
                                    Button(onClick = {
                                        editingSession = null
                                        showSessionDialog = true
                                    }) { Text("Add Class Slot") }
                                }
                            )
                        }
                    } else {
                        items(daySessions, key = { it.id }) { session ->
                            val subject = subjectMap[session.subjectId]
                            SemlyCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(
                                            text = DateUtils.formatTimeRange(session.startTimeMinutes, session.endTimeMinutes),
                                            style = MaterialTheme.typography.labelMedium,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        Spacer(modifier = Modifier.height(2.dp))
                                        Text(
                                            text = subject?.let { "${it.code} · ${it.name}" } ?: "Unknown Subject",
                                            style = MaterialTheme.typography.titleMedium
                                        )
                                        Text(
                                            text = buildString {
                                                append(session.sessionType.label)
                                                if (session.room.isNotBlank()) append(" · ${session.room}")
                                                if (session.sectionTag.isNotBlank()) append(" · ${session.sectionTag}")
                                                if (session.labGroupTag.isNotBlank()) append(" · ${session.labGroupTag}")
                                            },
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.onSurfaceVariant
                                        )
                                    }
                                    Row {
                                        IconButton(onClick = {
                                            editingSession = session
                                            showSessionDialog = true
                                        }) {
                                            Icon(Icons.Outlined.Edit, contentDescription = "Edit slot")
                                        }
                                        IconButton(onClick = { viewModel.deleteSession(session.id) }) {
                                            Icon(Icons.Outlined.Delete, contentDescription = "Delete slot")
                                        }
                                    }
                                }
                            }
                        }
                    }

                    // Subjects List
                    item {
                        Spacer(modifier = Modifier.height(6.dp))
                        SectionHeader(
                            title = "Enrolled Subjects (${state.subjects.size})",
                            action = {
                                TextButton(onClick = {
                                    editingSubject = null
                                    showSubjectDialog = true
                                }) { Text("Add") }
                            }
                        )
                    }
                    items(state.subjects, key = { it.id }) { sub ->
                        SemlyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("${sub.code} · ${sub.name}", style = MaterialTheme.typography.titleSmall)
                                    Text(
                                        text = "${sub.instructor} · Room ${sub.defaultRoom} · Target ${sub.targetAttendancePercent}%",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Row {
                                    IconButton(onClick = {
                                        editingSubject = sub
                                        showSubjectDialog = true
                                    }) {
                                        Icon(Icons.Outlined.Edit, contentDescription = "Edit subject")
                                    }
                                    IconButton(onClick = { viewModel.deleteSubject(sub.id) }) {
                                        Icon(Icons.Outlined.Delete, contentDescription = "Delete subject")
                                    }
                                }
                            }
                        }
                    }
                }

                1 -> {
                    // AI Timetable Upload & Dynamic Clarification Flow
                    item {
                        AiTimetableUploadSection(
                            state = state,
                            aiState = state.academicAiState,
                            onPickImage = {
                                imagePicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                            },
                            onPickPdf = {
                                pdfPicker.launch(arrayOf("application/pdf", "image/*"))
                            },
                            onExtract = { doc -> viewModel.extractAcademicWithGemini(doc) },
                            onAnswerQuestion = { qId, opt -> viewModel.answerClarificationQuestion(qId, opt) },
                            onApplyClarifications = { viewModel.applyClarificationsAndReview() },
                            onConfirmExtraction = { label, dateKey ->
                                viewModel.confirmAcademicExtraction(label, dateKey)
                            },
                            onReset = { viewModel.resetAcademicAiFlow() },
                            onDeleteDoc = { doc -> viewModel.deleteDocument(doc) }
                        )
                    }
                }

                2 -> {
                    // Academic Calendar & Exceptions
                    item {
                        SectionHeader(
                            title = "Calendar Exceptions",
                            subtitle = "Holidays, exams, cancelled or rescheduled classes",
                            action = {
                                FilledTonalButton(onClick = { showExceptionDialog = true }) {
                                    Text("+ Add")
                                }
                            }
                        )
                    }
                    if (state.academicExceptions.isEmpty()) {
                        item {
                            EmptyStateCard(
                                icon = Icons.Outlined.EventBusy,
                                title = "No Exceptions Configured",
                                description = "Mark holidays, exams, or cancelled lectures so daily check-ins never count them as missed."
                            )
                        }
                    } else {
                        items(state.academicExceptions, key = { it.id }) { ex ->
                            SemlyCard {
                                Row(
                                    modifier = Modifier.fillMaxWidth(),
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                    verticalAlignment = Alignment.CenterVertically
                                ) {
                                    Column(modifier = Modifier.weight(1f)) {
                                        Text(ex.title, style = MaterialTheme.typography.titleMedium)
                                        Text(
                                            text = "${ex.type.label} · ${DateUtils.formatDateKey(ex.startDateKey)}" +
                                                if (ex.endDateKey != ex.startDateKey) " – ${DateUtils.formatDateKey(ex.endDateKey)}" else "",
                                            style = MaterialTheme.typography.bodySmall,
                                            color = MaterialTheme.colorScheme.primary
                                        )
                                        if (ex.note.isNotBlank()) {
                                            Text(ex.note, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                        }
                                    }
                                    IconButton(onClick = { viewModel.deleteException(ex.id) }) {
                                        Icon(Icons.Outlined.Delete, contentDescription = "Delete exception")
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }
    }

    if (showSubjectDialog) {
        SubjectEditorDialog(
            existing = editingSubject,
            defaultThreshold = state.academicProfile.defaultThresholdPercent,
            onDismiss = { showSubjectDialog = false },
            onSave = { code, name, instructor, room, threshold ->
                viewModel.saveSubject(editingSubject?.id, code, name, instructor, room, threshold)
                showSubjectDialog = false
            }
        )
    }

    if (showSessionDialog) {
        SessionEditorDialog(
            existing = editingSession,
            subjects = state.subjects,
            defaultDay = selectedDay,
            onDismiss = { showSessionDialog = false },
            onSave = { subjectId, dow, startMin, endMin, type, room, sec, lab, createNewVersion ->
                viewModel.saveClassSession(
                    existingId = editingSession?.id,
                    subjectId = subjectId,
                    dayOfWeek = dow,
                    startTimeMinutes = startMin,
                    endTimeMinutes = endMin,
                    sessionType = type,
                    room = room,
                    sectionTag = sec,
                    labGroupTag = lab,
                    effectiveFromTodayAsNewVersion = createNewVersion
                )
                showSessionDialog = false
            }
        )
    }

    if (showExceptionDialog) {
        ExceptionEditorDialog(
            subjects = state.subjects,
            onDismiss = { showExceptionDialog = false },
            onSave = { title, type, startKey, endKey, subId, note ->
                viewModel.addException(title, type, startKey, endKey, subId, note)
                showExceptionDialog = false
            }
        )
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AiTimetableUploadSection(
    state: SemlyUiState,
    aiState: AcademicAiUiState,
    onPickImage: () -> Unit,
    onPickPdf: () -> Unit,
    onExtract: (com.example.semly.domain.model.DocumentReference) -> Unit,
    onAnswerQuestion: (String, String) -> Unit,
    onApplyClarifications: () -> Unit,
    onConfirmExtraction: (String, Int) -> Unit,
    onReset: () -> Unit,
    onDeleteDoc: (com.example.semly.domain.model.DocumentReference) -> Unit
) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        SemlyCard {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                Spacer(modifier = Modifier.width(8.dp))
                Text("AI Timetable Extraction", style = MaterialTheme.typography.titleMedium)
            }
            Spacer(modifier = Modifier.height(6.dp))
            Text(
                text = "Upload a photo, screenshot, or PDF of your college timetable. Files stay privately on your device while Gemini extracts classes and asks clarifying questions only for actual ambiguities.",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
            Spacer(modifier = Modifier.height(12.dp))
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Button(
                    onClick = onPickImage,
                    modifier = Modifier.weight(1f).testTag("academic_pick_image")
                ) {
                    Icon(Icons.Outlined.Image, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Photo / Shot")
                }
                OutlinedButton(
                    onClick = onPickPdf,
                    modifier = Modifier.weight(1f).testTag("academic_pick_pdf")
                ) {
                    Icon(Icons.Outlined.PictureAsPdf, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("PDF / File")
                }
            }
        }

        when (aiState) {
            is AcademicAiUiState.Idle -> Unit
            is AcademicAiUiState.DocumentReady -> {
                SemlyCard {
                    Text("Ready to Analyze: ${aiState.doc.displayName}", style = MaterialTheme.typography.titleSmall)
                    Spacer(modifier = Modifier.height(8.dp))
                    aiState.previewBitmap?.let { bmp ->
                        Image(
                            bitmap = bmp.asImageBitmap(),
                            contentDescription = "Uploaded timetable preview",
                            contentScale = ContentScale.Fit,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(200.dp)
                                .clip(MaterialTheme.shapes.medium)
                        )
                        Spacer(modifier = Modifier.height(10.dp))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { onExtract(aiState.doc) },
                            modifier = Modifier.weight(1f).testTag("academic_run_gemini")
                        ) {
                            Icon(Icons.Outlined.AutoAwesome, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text("Extract with Gemini")
                        }
                        OutlinedButton(onClick = onReset) { Text("Dismiss") }
                    }
                }
            }
            is AcademicAiUiState.Extracting -> {
                SemlyCard {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        CircularProgressIndicator(modifier = Modifier.size(26.dp), strokeWidth = 2.5.dp)
                        Spacer(modifier = Modifier.width(14.dp))
                        Column {
                            Text("Analyzing ${aiState.doc.displayName}...", style = MaterialTheme.typography.titleSmall)
                            Text(
                                "Detecting subjects, sections, lab groups, and ambiguities",
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                        }
                    }
                }
            }
            is AcademicAiUiState.NeedsClarification -> {
                SemlyCard {
                    Text("Clarify Timetable Details", style = MaterialTheme.typography.titleMedium)
                    Text(
                        aiState.result.rawSummary,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    aiState.result.clarificationQuestions.forEach { q ->
                        Text(q.prompt, style = MaterialTheme.typography.titleSmall)
                        Spacer(modifier = Modifier.height(6.dp))
                        FlowRow(
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            q.options.forEach { option ->
                                FilterChip(
                                    selected = aiState.answers[q.id] == option,
                                    onClick = { onAnswerQuestion(q.id, option) },
                                    label = { Text(option) }
                                )
                            }
                        }
                        Spacer(modifier = Modifier.height(10.dp))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(onClick = onApplyClarifications, modifier = Modifier.weight(1f)) {
                            Text("Personalize Timetable")
                        }
                        OutlinedButton(onClick = onReset) { Text("Cancel") }
                    }
                }
            }
            is AcademicAiUiState.ReadyToConfirm -> {
                var versionLabel by remember { mutableStateOf("AI Timetable (${DateUtils.formatShortDateKey(DateUtils.todayDateKey())})") }
                SemlyCard {
                    Text("Review Before Activation", style = MaterialTheme.typography.titleMedium)
                    Text(
                        "${aiState.filteredDrafts.size} classes extracted. Historical attendance records remain untouched.",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (aiState.ambiguities.isNotEmpty()) {
                        Spacer(modifier = Modifier.height(8.dp))
                        Surface(
                            color = MaterialTheme.colorScheme.tertiaryContainer.copy(alpha = 0.6f),
                            shape = MaterialTheme.shapes.small
                        ) {
                            Row(modifier = Modifier.padding(10.dp), verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Outlined.WarningAmber, contentDescription = null, tint = MaterialTheme.colorScheme.tertiary)
                                Spacer(modifier = Modifier.width(8.dp))
                                Text(
                                    text = "Check uncertain slots: ${aiState.ambiguities.joinToString("; ")}",
                                    style = MaterialTheme.typography.bodySmall
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                    OutlinedTextField(
                        value = versionLabel,
                        onValueChange = { versionLabel = it },
                        label = { Text("Timetable Version Name") },
                        singleLine = true,
                        modifier = Modifier.fillMaxWidth()
                    )
                    Spacer(modifier = Modifier.height(10.dp))
                    aiState.filteredDrafts.take(10).forEach { draft ->
                        Text(
                            text = "${DateUtils.dayName(draft.dayOfWeek, short = true)} ${DateUtils.formatMinutes(draft.startTimeMinutes)} · ${draft.subjectName}" +
                                if (draft.isUncertain) " (Uncertain)" else "",
                            style = MaterialTheme.typography.bodySmall,
                            color = if (draft.isUncertain) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.onSurface
                        )
                    }
                    if (aiState.filteredDrafts.size > 10) {
                        Text("+ ${aiState.filteredDrafts.size - 10} more slots", style = MaterialTheme.typography.labelSmall)
                    }
                    Spacer(modifier = Modifier.height(12.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                        Button(
                            onClick = { onConfirmExtraction(versionLabel, DateUtils.todayDateKey()) },
                            modifier = Modifier.weight(1f)
                        ) { Text("Activate Version") }
                        OutlinedButton(onClick = onReset) { Text("Discard") }
                    }
                }
            }
            is AcademicAiUiState.Error -> {
                SemlyCard(containerColor = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f)) {
                    Text("Extraction Failed", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.error)
                    Spacer(modifier = Modifier.height(4.dp))
                    Text(aiState.message, style = MaterialTheme.typography.bodySmall)
                    Spacer(modifier = Modifier.height(10.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        if (aiState.doc != null) {
                            Button(onClick = { onExtract(aiState.doc) }) { Text("Retry") }
                        }
                        OutlinedButton(onClick = onReset) { Text("Close") }
                    }
                }
            }
        }

        val academicDocs = state.documents.filter { it.module == DocumentModule.ACADEMIC }
        if (academicDocs.isNotEmpty()) {
            SectionHeader(title = "Saved Local Documents (${academicDocs.size})")
            academicDocs.forEach { doc ->
                SemlyCard {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Row(modifier = Modifier.weight(1f), verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.Description, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                            Spacer(modifier = Modifier.width(10.dp))
                            Column {
                                Text(doc.displayName, style = MaterialTheme.typography.titleSmall, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                Text(
                                    "${doc.sizeBytes / 1024} KB · ${if (doc.aiProcessed) "Analyzed" else "On device"}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                        TextButton(onClick = { onExtract(doc) }) { Text("Analyze") }
                        IconButton(onClick = { onDeleteDoc(doc) }) {
                            Icon(Icons.Outlined.Delete, contentDescription = "Delete document")
                        }
                    }
                }
            }
        }
    }
}

@Composable
private fun SubjectEditorDialog(
    existing: Subject?,
    defaultThreshold: Int,
    onDismiss: () -> Unit,
    onSave: (String, String, String, String, Int) -> Unit
) {
    var code by remember { mutableStateOf(existing?.code ?: "") }
    var name by remember { mutableStateOf(existing?.name ?: "") }
    var instructor by remember { mutableStateOf(existing?.instructor ?: "") }
    var room by remember { mutableStateOf(existing?.defaultRoom ?: "") }
    var threshold by remember { mutableStateOf((existing?.targetAttendancePercent ?: defaultThreshold).toString()) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (existing == null) "Add Subject" else "Edit Subject") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = code, onValueChange = { code = it }, label = { Text("Subject Code (e.g., CS301)") }, singleLine = true)
                OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Subject Name") }, singleLine = true)
                OutlinedTextField(value = instructor, onValueChange = { instructor = it }, label = { Text("Instructor") }, singleLine = true)
                OutlinedTextField(value = room, onValueChange = { room = it }, label = { Text("Default Classroom") }, singleLine = true)
                OutlinedTextField(value = threshold, onValueChange = { threshold = it.filter { c -> c.isDigit() } }, label = { Text("Required % (e.g., 75)") }, singleLine = true)
            }
        },
        confirmButton = {
            Button(
                enabled = name.isNotBlank(),
                onClick = {
                    onSave(code.ifBlank { "SUB" }, name, instructor, room, threshold.toIntOrNull() ?: defaultThreshold)
                }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SessionEditorDialog(
    existing: ClassSession?,
    subjects: List<Subject>,
    defaultDay: Int,
    onDismiss: () -> Unit,
    onSave: (String, Int, Int, Int, SessionType, String, String, String, Boolean) -> Unit
) {
    var selectedSubjectId by remember { mutableStateOf(existing?.subjectId ?: subjects.firstOrNull()?.id.orEmpty()) }
    var dow by remember { mutableIntStateOf(existing?.dayOfWeek ?: defaultDay) }
    var startHour by remember { mutableIntStateOf((existing?.startTimeMinutes ?: 540) / 60) }
    var durationMin by remember { mutableIntStateOf(((existing?.endTimeMinutes ?: 600) - (existing?.startTimeMinutes ?: 540)).coerceAtLeast(45)) }
    var sessionType by remember { mutableStateOf(existing?.sessionType ?: SessionType.LECTURE) }
    var room by remember { mutableStateOf(existing?.room ?: "") }
    var sectionTag by remember { mutableStateOf(existing?.sectionTag ?: "") }
    var labGroupTag by remember { mutableStateOf(existing?.labGroupTag ?: "") }
    var newVersion by remember { mutableStateOf(false) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text(if (existing == null) "Add Class Slot" else "Edit Class Slot") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                if (subjects.isEmpty()) {
                    Text("Please add a subject first before scheduling classes.")
                } else {
                    Text("Subject", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        subjects.forEach { s ->
                            FilterChip(
                                selected = selectedSubjectId == s.id,
                                onClick = { selectedSubjectId = s.id; if (room.isBlank()) room = s.defaultRoom },
                                label = { Text(s.code) }
                            )
                        }
                    }
                    Text("Day of Week", style = MaterialTheme.typography.labelLarge)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        (1..7).forEach { d ->
                            FilterChip(
                                selected = dow == d,
                                onClick = { dow = d },
                                label = { Text(DateUtils.dayName(d, short = true)) }
                            )
                        }
                    }
                    Text("Start Hour: ${DateUtils.formatMinutes(startHour * 60)} ($durationMin min)", style = MaterialTheme.typography.labelLarge)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { if (startHour > 7) startHour-- }) { Text("-1 hr") }
                        OutlinedButton(onClick = { if (startHour < 20) startHour++ }) { Text("+1 hr") }
                        OutlinedButton(onClick = { durationMin = if (durationMin == 60) 120 else 60 }) { Text("${durationMin}m") }
                    }
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        SessionType.entries.forEach { t ->
                            FilterChip(
                                selected = sessionType == t,
                                onClick = { sessionType = t },
                                label = { Text(t.label) }
                            )
                        }
                    }
                    OutlinedTextField(value = room, onValueChange = { room = it }, label = { Text("Room / Lab") }, singleLine = true)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = sectionTag, onValueChange = { sectionTag = it }, label = { Text("Section") }, singleLine = true, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = labGroupTag, onValueChange = { labGroupTag = it }, label = { Text("Lab Group") }, singleLine = true, modifier = Modifier.weight(1f))
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = newVersion, onCheckedChange = { newVersion = it })
                        Text("Save as new version effective today", style = MaterialTheme.typography.bodySmall)
                    }
                }
            }
        },
        confirmButton = {
            Button(
                enabled = selectedSubjectId.isNotBlank(),
                onClick = {
                    val startMin = startHour * 60
                    onSave(selectedSubjectId, dow, startMin, startMin + durationMin, sessionType, room, sectionTag, labGroupTag, newVersion)
                }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun ExceptionEditorDialog(
    subjects: List<Subject>,
    onDismiss: () -> Unit,
    onSave: (String, ExceptionType, Int, Int, String?, String) -> Unit
) {
    var title by remember { mutableStateOf("") }
    var type by remember { mutableStateOf(ExceptionType.COLLEGE_HOLIDAY) }
    var startOffset by remember { mutableIntStateOf(0) }
    var durationDays by remember { mutableIntStateOf(1) }
    var subjectId by remember { mutableStateOf<String?>(null) }
    var note by remember { mutableStateOf("") }
    val todayKey = DateUtils.todayDateKey()

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("Mark Holiday / Exception") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = title, onValueChange = { title = it }, label = { Text("Title (e.g., Diwali Break)") }, singleLine = true)
                FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    ExceptionType.entries.forEach { t ->
                        FilterChip(
                            selected = type == t,
                            onClick = { type = t },
                            label = { Text(t.label) }
                        )
                    }
                }
                val startKey = DateUtils.dateKeyOffsetDays(startOffset, todayKey)
                val endKey = DateUtils.dateKeyOffsetDays(startOffset + durationDays - 1, todayKey)
                Text(
                    text = "Dates: ${DateUtils.formatDateKey(startKey)}" + if (durationDays > 1) " – ${DateUtils.formatDateKey(endKey)}" else "",
                    style = MaterialTheme.typography.labelLarge
                )
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { startOffset-- }) { Text("Prev Day") }
                    OutlinedButton(onClick = { startOffset++ }) { Text("Next Day") }
                    OutlinedButton(onClick = { durationDays = (durationDays % 5) + 1 }) { Text("${durationDays}d") }
                }
                if (!type.blocksRegularClasses && subjects.isNotEmpty()) {
                    Text("Subject (Optional)", style = MaterialTheme.typography.labelMedium)
                    FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        subjects.forEach { s ->
                            FilterChip(
                                selected = subjectId == s.id,
                                onClick = { subjectId = if (subjectId == s.id) null else s.id },
                                label = { Text(s.code) }
                            )
                        }
                    }
                }
                OutlinedTextField(value = note, onValueChange = { note = it }, label = { Text("Notes (Optional)") }, singleLine = true)
            }
        },
        confirmButton = {
            Button(
                enabled = title.isNotBlank(),
                onClick = {
                    val startKey = DateUtils.dateKeyOffsetDays(startOffset, todayKey)
                    val endKey = DateUtils.dateKeyOffsetDays(startOffset + durationDays - 1, todayKey)
                    onSave(title, type, startKey, endKey, subjectId, note)
                }
            ) { Text("Save") }
        },
        dismissButton = { TextButton(onClick = onDismiss) { Text("Cancel") } }
    )
}
