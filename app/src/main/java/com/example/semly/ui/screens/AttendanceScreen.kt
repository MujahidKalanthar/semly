package com.example.semly.ui.screens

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
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.EventBusy
import androidx.compose.material.icons.outlined.History
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.ExperimentalMaterial3Api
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
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.example.semly.domain.model.AttendanceHealth
import com.example.semly.domain.model.AttendanceRecord
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.DailyCheckInItem
import com.example.semly.domain.model.SubjectAttendanceSummary
import com.example.semly.ui.SemlyViewModel
import com.example.semly.ui.components.AttendanceRing
import com.example.semly.ui.components.EmptyStateCard
import com.example.semly.ui.components.HealthBadge
import com.example.semly.ui.components.SectionHeader
import com.example.semly.ui.components.SemlyCard
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils
import com.example.ui.theme.LocalSemlyColors
import java.util.Locale

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun AttendanceScreen(
    state: SemlyUiState,
    viewModel: SemlyViewModel,
    openCheckInImmediately: Boolean = false,
    onCheckInSheetHandled: () -> Unit = {}
) {
    var checkInDateOffset by remember { mutableIntStateOf(0) }
    var showCheckInWizard by remember { mutableStateOf(openCheckInImmediately) }
    var selectedSubjectSummary by remember { mutableStateOf<SubjectAttendanceSummary?>(null) }

    LaunchedEffect(openCheckInImmediately) {
        if (openCheckInImmediately) {
            showCheckInWizard = true
            onCheckInSheetHandled()
        }
    }

    val activeDateKey = DateUtils.dateKeyOffsetDays(checkInDateOffset, DateUtils.todayDateKey())
    val (blockingEx, checkInItems) = remember(
        activeDateKey,
        state.timetableVersions,
        state.sessions,
        state.subjects,
        state.attendanceRecords,
        state.academicExceptions
    ) {
        viewModel.getCheckInItemsForDate(activeDateKey)
    }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("Attendance", style = MaterialTheme.typography.headlineMedium)
            Text(
                text = "Subject-wise deterministic tracking · Target ${state.academicProfile.defaultThresholdPercent}%",
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        // Daily Check-in Card (Today & Retrospective)
        item {
            SemlyCard(
                containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.45f),
                borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.25f)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = if (checkInDateOffset == 0) "TODAY'S CHECK-IN" else "RETROSPECTIVE CHECK-IN",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Text(
                            text = "How was your ${DateUtils.dayName(DateUtils.dayOfWeekForDateKey(activeDateKey))}?",
                            style = MaterialTheme.typography.titleLarge
                        )
                        Text(
                            text = DateUtils.formatDateKey(activeDateKey),
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                    Row {
                        OutlinedButton(onClick = { checkInDateOffset-- }) { Text("Prev") }
                        Spacer(modifier = Modifier.width(6.dp))
                        if (checkInDateOffset < 0) {
                            OutlinedButton(onClick = { checkInDateOffset++ }) { Text("Next") }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(12.dp))

                if (blockingEx != null) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Icon(Icons.Outlined.EventBusy, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                        Spacer(modifier = Modifier.width(10.dp))
                        Text(
                            text = "${blockingEx.title} (${blockingEx.type.label}) — Regular check-in skipped.",
                            style = MaterialTheme.typography.bodyMedium
                        )
                    }
                } else if (checkInItems.isEmpty()) {
                    Text(
                        text = "No scheduled classes on this date.",
                        style = MaterialTheme.typography.bodyMedium,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                } else {
                    val loggedCount = checkInItems.count {
                        it.existingRecord != null && it.existingRecord.status != AttendanceStatus.PENDING
                    }
                    Text(
                        text = "$loggedCount of ${checkInItems.size} classes confirmed",
                        style = MaterialTheme.typography.labelLarge
                    )
                    Spacer(modifier = Modifier.height(6.dp))
                    LinearProgressIndicator(
                        progress = { loggedCount.toFloat() / checkInItems.size.coerceAtLeast(1) },
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(6.dp)
                            .clip(RoundedCornerShape(99.dp))
                    )
                    Spacer(modifier = Modifier.height(12.dp))
                    Button(
                        onClick = { showCheckInWizard = true },
                        modifier = Modifier.fillMaxWidth().testTag("attendance_start_checkin")
                    ) {
                        Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                        Spacer(modifier = Modifier.width(8.dp))
                        Text(if (loggedCount < checkInItems.size) "Start Fast Check-in" else "Review / Edit Responses")
                    }
                }
            }
        }

        // Subject-Wise Dashboard
        item {
            SectionHeader(
                title = "Subject Breakdown",
                subtitle = "Each subject is evaluated independently"
            )
        }

        if (state.subjectSummaries.isEmpty()) {
            item {
                EmptyStateCard(
                    icon = Icons.Outlined.CheckCircle,
                    title = "No Subjects Configured",
                    description = "Add your subjects in the Academic tab to track attendance."
                )
            }
        } else {
            items(state.subjectSummaries, key = { it.subject.id }) { summary ->
                SubjectAttendanceCard(
                    summary = summary,
                    onClick = { selectedSubjectSummary = summary }
                )
            }
        }
    }

    if (showCheckInWizard && checkInItems.isNotEmpty() && blockingEx == null) {
        DailyCheckInDialog(
            dateKey = activeDateKey,
            items = checkInItems,
            onMark = { item, status, physically, taken, credited ->
                viewModel.markAttendance(
                    session = item.session,
                    subject = item.subject,
                    dateKey = activeDateKey,
                    status = status,
                    physicallyAttended = physically,
                    attendanceTaken = taken,
                    credited = credited
                )
            },
            onDismiss = { showCheckInWizard = false }
        )
    }

    selectedSubjectSummary?.let { summary ->
        val subjectRecords = state.attendanceRecords
            .filter { it.subjectId == summary.subject.id }
            .sortedByDescending { it.dateKey }
        ModalBottomSheet(onDismissRequest = { selectedSubjectSummary = null }) {
            SubjectHistorySheet(
                summary = summary,
                records = subjectRecords,
                sessions = state.sessions,
                onEditRecord = { rec, newStatus, phys, taken, cred ->
                    val ses = state.sessions.firstOrNull { it.id == rec.sessionId }
                    if (ses != null) {
                        viewModel.markAttendance(
                            session = ses,
                            subject = summary.subject,
                            dateKey = rec.dateKey,
                            status = newStatus,
                            physicallyAttended = phys,
                            attendanceTaken = taken,
                            credited = cred,
                            notes = "Edited in history"
                        )
                    }
                }
            )
        }
    }
}

@Composable
private fun SubjectAttendanceCard(
    summary: SubjectAttendanceSummary,
    onClick: () -> Unit
) {
    val semlyColors = LocalSemlyColors.current
    val accent = when (summary.health) {
        AttendanceHealth.SAFE -> semlyColors.safe
        AttendanceHealth.AT_RISK -> semlyColors.atRisk
        AttendanceHealth.CRITICAL -> semlyColors.critical
    }

    SemlyCard(onClick = onClick) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            verticalAlignment = Alignment.CenterVertically
        ) {
            AttendanceRing(
                percentage = summary.percentage,
                health = summary.health,
                size = 66.dp,
                strokeWidth = 6.dp
            )
            Spacer(modifier = Modifier.width(14.dp))
            Column(modifier = Modifier.weight(1f)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = summary.subject.code,
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    HealthBadge(summary.health)
                }
                Spacer(modifier = Modifier.height(2.dp))
                Text(summary.subject.name, style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(4.dp))
                Text(
                    text = "Attended ${summary.creditedCount} / ${summary.conductedCount} held · Missed ${summary.missedCount}" +
                        if (summary.notTakenCount > 0) " · ${summary.notTakenCount} not taken" else "",
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Spacer(modifier = Modifier.height(6.dp))
                val insight = when {
                    summary.conductedCount == 0 -> "No held classes recorded yet (Target ${summary.subject.targetAttendancePercent}%)"
                    summary.classesNeededForThreshold > 0 ->
                        "Attend next ${summary.classesNeededForThreshold} consecutive class(es) to reach ${summary.subject.targetAttendancePercent}%"
                    summary.classesCanMissSafely > 0 ->
                        "Can safely miss up to ${summary.classesCanMissSafely} class(es) above ${summary.subject.targetAttendancePercent}%"
                    else ->
                        "Right on the ${summary.subject.targetAttendancePercent}% edge — avoid missing the next class"
                }
                Text(
                    text = insight,
                    style = MaterialTheme.typography.labelSmall,
                    color = accent,
                    fontWeight = FontWeight.Medium
                )
            }
        }
    }
}

@Composable
private fun DailyCheckInDialog(
    dateKey: Int,
    items: List<DailyCheckInItem>,
    onMark: (DailyCheckInItem, AttendanceStatus, Boolean, Boolean, Boolean) -> Unit,
    onDismiss: () -> Unit
) {
    var currentIndex by remember { mutableIntStateOf(0) }
    var awaitingAttendanceTaken by remember { mutableStateOf(false) }

    val isDone = currentIndex >= items.size
    val dayName = DateUtils.dayName(DateUtils.dayOfWeekForDateKey(dateKey))

    AlertDialog(
        onDismissRequest = onDismiss,
        title = {
            Text(
                if (isDone) "Check-in Summary" else "How was your $dayName?",
                style = MaterialTheme.typography.titleLarge
            )
        },
        text = {
            if (isDone) {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(
                        "Updated ${items.size} scheduled class(es) for ${DateUtils.formatDateKey(dateKey)}.",
                        style = MaterialTheme.typography.bodyMedium
                    )
                    items.forEach { item ->
                        val statusLabel = item.existingRecord?.status?.label ?: "Skipped / Pending"
                        Text(
                            "• ${item.subject.code} ${item.subject.name}: $statusLabel",
                            style = MaterialTheme.typography.bodySmall
                        )
                    }
                }
            } else {
                val item = items[currentIndex]
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text(
                        text = "Class ${currentIndex + 1} of ${items.size} · ${DateUtils.formatTimeRange(item.session.startTimeMinutes, item.session.endTimeMinutes)}",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    Text(
                        text = "${item.subject.code} — ${item.subject.name}",
                        style = MaterialTheme.typography.titleMedium
                    )
                    Text(
                        text = "${item.session.sessionType.label} · ${item.session.room}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )

                    if (!awaitingAttendanceTaken) {
                        Text("Did you attend this class?", style = MaterialTheme.typography.titleSmall)
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            Button(
                                onClick = { awaitingAttendanceTaken = true },
                                modifier = Modifier.weight(1f).testTag("checkin_yes_btn")
                            ) { Text("Yes") }
                            OutlinedButton(
                                onClick = {
                                    onMark(item, AttendanceStatus.MISSED, false, true, false)
                                    currentIndex++
                                },
                                modifier = Modifier.weight(1f).testTag("checkin_no_btn")
                            ) { Text("No") }
                        }
                        Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                            TextButton(
                                onClick = {
                                    onMark(item, AttendanceStatus.CANCELLED, false, false, false)
                                    currentIndex++
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("Cancelled") }
                            TextButton(
                                onClick = {
                                    onMark(item, AttendanceStatus.PENDING, false, false, false)
                                    currentIndex++
                                },
                                modifier = Modifier.weight(1f)
                            ) { Text("Skip") }
                        }
                    } else {
                        Text("Was attendance taken?", style = MaterialTheme.typography.titleSmall)
                        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            Button(
                                onClick = {
                                    onMark(item, AttendanceStatus.ATTENDED, true, true, true)
                                    awaitingAttendanceTaken = false
                                    currentIndex++
                                },
                                modifier = Modifier.fillMaxWidth().testTag("checkin_taken_yes_btn")
                            ) { Text("Yes — Attendance Credited") }
                            OutlinedButton(
                                onClick = {
                                    onMark(item, AttendanceStatus.ATTENDANCE_NOT_TAKEN, true, false, false)
                                    awaitingAttendanceTaken = false
                                    currentIndex++
                                },
                                modifier = Modifier.fillMaxWidth().testTag("checkin_taken_no_btn")
                            ) { Text("No — Lecturer Didn't Take Roll") }
                            TextButton(
                                onClick = {
                                    onMark(item, AttendanceStatus.UNCERTAIN, true, false, false)
                                    awaitingAttendanceTaken = false
                                    currentIndex++
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) { Text("Not Sure (Mark Uncertain)") }
                        }
                    }
                }
            }
        },
        confirmButton = {
            if (isDone) {
                Button(onClick = onDismiss) { Text("Done") }
            }
        },
        dismissButton = {
            if (!isDone) {
                TextButton(onClick = onDismiss) { Text("Finish Later") }
            }
        }
    )
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun SubjectHistorySheet(
    summary: SubjectAttendanceSummary,
    records: List<AttendanceRecord>,
    sessions: List<com.example.semly.domain.model.ClassSession>,
    onEditRecord: (AttendanceRecord, AttendanceStatus, Boolean, Boolean, Boolean) -> Unit
) {
    var editingRecord by remember { mutableStateOf<AttendanceRecord?>(null) }

    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(horizontal = 20.dp, vertical = 8.dp),
        verticalArrangement = Arrangement.spacedBy(10.dp)
    ) {
        Text("${summary.subject.code} · ${summary.subject.name}", style = MaterialTheme.typography.titleLarge)
        Text(
            text = String.format(
                Locale.getDefault(),
                "%.1f%% (%d/%d held · %d not taken · %d cancelled)",
                summary.percentage,
                summary.creditedCount,
                summary.conductedCount,
                summary.notTakenCount,
                summary.cancelledCount
            ),
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        LazyColumn(
            modifier = Modifier.height(340.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp)
        ) {
            if (records.isEmpty()) {
                item {
                    Text("No attendance records yet for this subject.", style = MaterialTheme.typography.bodyMedium)
                }
            } else {
                items(records, key = { it.id }) { rec ->
                    val ses = sessions.firstOrNull { it.id == rec.sessionId }
                    SemlyCard {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(DateUtils.formatDateKey(rec.dateKey), style = MaterialTheme.typography.titleSmall)
                                Text(
                                    text = "${rec.status.label}" +
                                        if (ses != null) " · ${DateUtils.formatMinutes(ses.startTimeMinutes)}" else "",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.primary
                                )
                                if (rec.historySummary.isNotBlank()) {
                                    Row(verticalAlignment = Alignment.CenterVertically) {
                                        Icon(Icons.Outlined.History, contentDescription = null, modifier = Modifier.size(12.dp), tint = MaterialTheme.colorScheme.onSurfaceVariant)
                                        Spacer(modifier = Modifier.width(4.dp))
                                        Text(rec.historySummary, style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                    }
                                }
                            }
                            IconButton(onClick = { editingRecord = rec }) {
                                Icon(Icons.Outlined.Edit, contentDescription = "Edit attendance entry")
                            }
                        }
                    }
                }
            }
        }
        Spacer(modifier = Modifier.height(16.dp))
    }

    editingRecord?.let { rec ->
        AlertDialog(
            onDismissRequest = { editingRecord = null },
            title = { Text("Update ${DateUtils.formatDateKey(rec.dateKey)}") },
            text = {
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    FilterChip(
                        selected = rec.status == AttendanceStatus.ATTENDED,
                        onClick = { onEditRecord(rec, AttendanceStatus.ATTENDED, true, true, true); editingRecord = null },
                        label = { Text("Attended (Credited)") }
                    )
                    FilterChip(
                        selected = rec.status == AttendanceStatus.ATTENDANCE_NOT_TAKEN,
                        onClick = { onEditRecord(rec, AttendanceStatus.ATTENDANCE_NOT_TAKEN, true, false, false); editingRecord = null },
                        label = { Text("Attended (Not Taken)") }
                    )
                    FilterChip(
                        selected = rec.status == AttendanceStatus.MISSED,
                        onClick = { onEditRecord(rec, AttendanceStatus.MISSED, false, true, false); editingRecord = null },
                        label = { Text("Missed") }
                    )
                    FilterChip(
                        selected = rec.status == AttendanceStatus.CANCELLED,
                        onClick = { onEditRecord(rec, AttendanceStatus.CANCELLED, false, false, false); editingRecord = null },
                        label = { Text("Cancelled") }
                    )
                }
            },
            confirmButton = { TextButton(onClick = { editingRecord = null }) { Text("Close") } }
        )
    }
}
