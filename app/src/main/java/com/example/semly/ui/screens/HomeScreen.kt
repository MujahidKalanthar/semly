package com.example.semly.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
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
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.CalendarToday
import androidx.compose.material.icons.outlined.CheckCircle
import androidx.compose.material.icons.outlined.EditCalendar
import androidx.compose.material.icons.outlined.EventBusy
import androidx.compose.material.icons.outlined.Favorite
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material.icons.outlined.UploadFile
import androidx.compose.material3.Button
import androidx.compose.material3.FilledTonalButton
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.semly.domain.model.AttendanceHealth
import com.example.semly.domain.model.AttendanceStatus
import com.example.semly.domain.model.MealCategory
import com.example.semly.ui.components.AttendanceRing
import com.example.semly.ui.components.EmptyStateCard
import com.example.semly.ui.components.HealthBadge
import com.example.semly.ui.components.SectionHeader
import com.example.semly.ui.components.SemlyCard
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils

enum class HomeQuickDestination {
    CHECK_IN, UPLOAD_ACADEMIC, EDIT_ACADEMIC, MARK_HOLIDAY, UPLOAD_MESS, EDIT_MESS, ATTENDANCE
}

@Composable
fun HomeScreen(
    state: SemlyUiState,
    onNavigateTab: (Int) -> Unit,
    onQuickAction: (HomeQuickDestination) -> Unit
) {
    val todayKey = DateUtils.todayDateKey()
    val todayDow = DateUtils.todayDayOfWeek()
    val nowMinutes = DateUtils.currentMinutesOfDay()
    val hour = DateUtils.currentHourOfDay()
    val greeting = when {
        hour < 12 -> "Good morning"
        hour < 17 -> "Good afternoon"
        else -> "Good evening"
    }

    val pendingCheckIns = state.todayCheckInItems.count {
        it.existingRecord == null || it.existingRecord.status == AttendanceStatus.PENDING
    }
    val nextClass = state.todayCheckInItems.firstOrNull { it.session.endTimeMinutes > nowMinutes }

    val todayMeals = state.messSlots.filter { it.dayOfWeek == todayDow }.sortedBy { it.startTimeMinutes }
    val nextMeal = todayMeals.firstOrNull { it.endTimeMinutes > nowMinutes } ?: todayMeals.firstOrNull()
    val favDishNames = state.foodPreferences.filter { it.isFavourite }.map { it.dishNameNormalized }.toSet()
    val todaysFavDishes = todayMeals.flatMap { slot ->
        slot.items.filter { it.name.trim().lowercase() in favDishNames }.map { slot.category.label to it.name }
    }

    val upcomingExceptions = state.academicExceptions.filter { it.endDateKey >= todayKey }.take(2)
    val attentionNeeded = state.subjectSummaries.count { it.health != AttendanceHealth.SAFE }

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(16.dp)
    ) {
        // Greeting Header
        item {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "$greeting, ${state.userProfile.name.substringBefore(" ").ifBlank { "Student" }}",
                        style = MaterialTheme.typography.headlineMedium,
                        color = MaterialTheme.colorScheme.onBackground
                    )
                    Spacer(modifier = Modifier.height(2.dp))
                    Text(
                        text = "${DateUtils.formatFullDateKey(todayKey)} · ${state.academicProfile.currentSemester}",
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                }
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = MaterialTheme.colorScheme.surfaceVariant
                ) {
                    Text(
                        text = "Local-First",
                        style = MaterialTheme.typography.labelSmall,
                        color = MaterialTheme.colorScheme.primary,
                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                    )
                }
            }
        }

        // Daily Attendance Check-in Hero Card
        item {
            SemlyCard(
                containerColor = MaterialTheme.colorScheme.primaryContainer.copy(alpha = 0.55f),
                borderColor = MaterialTheme.colorScheme.primary.copy(alpha = 0.28f)
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(
                            text = "DAILY ATTENDANCE CHECK-IN",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.primary
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        when {
                            state.todayBlockingException != null -> {
                                Text(
                                    text = "${state.todayBlockingException.title}",
                                    style = MaterialTheme.typography.titleLarge
                                )
                                Text(
                                    text = "Regular check-in paused for ${state.todayBlockingException.type.label.lowercase()}.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            state.todayCheckInItems.isEmpty() -> {
                                Text(
                                    text = "No classes scheduled today",
                                    style = MaterialTheme.typography.titleLarge
                                )
                                Text(
                                    text = "Enjoy your day off or add extra classes in Academic.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            pendingCheckIns == 0 -> {
                                Text(
                                    text = "Today's check-in complete",
                                    style = MaterialTheme.typography.titleLarge
                                )
                                Text(
                                    text = "All ${state.todayCheckInItems.size} classes logged for ${DateUtils.dayName(todayDow)}.",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            else -> {
                                Text(
                                    text = "$pendingCheckIns of ${state.todayCheckInItems.size} classes to confirm",
                                    style = MaterialTheme.typography.titleLarge
                                )
                                Text(
                                    text = "Reminder set for ${DateUtils.formatMinutes(state.notificationPreference.dailyCheckInHour * 60 + state.notificationPreference.dailyCheckInMinute)}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                    Spacer(modifier = Modifier.width(12.dp))
                    if (state.todayCheckInItems.isNotEmpty() && state.todayBlockingException == null) {
                        Button(
                            onClick = { onQuickAction(HomeQuickDestination.CHECK_IN) },
                            modifier = Modifier.testTag("home_checkin_button")
                        ) {
                            Icon(Icons.Outlined.CheckCircle, contentDescription = null, modifier = Modifier.size(18.dp))
                            Spacer(modifier = Modifier.width(6.dp))
                            Text(if (pendingCheckIns == 0) "Edit" else "Check in")
                        }
                    }
                }
            }
        }

        // Next Upcoming Class & Today's Schedule
        item {
            SectionHeader(
                title = "Today's Classes",
                subtitle = if (nextClass != null) "Next: ${nextClass.subject.name} at ${DateUtils.formatMinutes(nextClass.session.startTimeMinutes)}"
                else if (state.todayCheckInItems.isNotEmpty()) "All scheduled classes finished"
                else "No classes today",
                action = {
                    TextButton(onClick = { onNavigateTab(1) }) { Text("Timetable") }
                }
            )
            Spacer(modifier = Modifier.height(8.dp))
            if (state.todayBlockingException != null) {
                EmptyStateCard(
                    icon = Icons.Outlined.EventBusy,
                    title = state.todayBlockingException.title,
                    description = state.todayBlockingException.note.ifBlank { "No regular lectures today." }
                )
            } else if (state.todayCheckInItems.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Outlined.CalendarToday,
                    title = "Clear Academic Schedule",
                    description = "No lectures or labs on ${DateUtils.dayName(todayDow)}.",
                    action = {
                        FilledTonalButton(onClick = { onQuickAction(HomeQuickDestination.EDIT_ACADEMIC) }) {
                            Text("Open Timetable Editor")
                        }
                    }
                )
            } else {
                SemlyCard {
                    state.todayCheckInItems.forEachIndexed { index, item ->
                        val isNext = nextClass?.session?.id == item.session.id
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Text(
                                        text = DateUtils.formatTimeRange(
                                            item.session.startTimeMinutes,
                                            item.session.endTimeMinutes
                                        ),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = if (isNext) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    if (isNext) {
                                        Spacer(modifier = Modifier.width(8.dp))
                                        Surface(
                                            color = MaterialTheme.colorScheme.primaryContainer,
                                            shape = RoundedCornerShape(6.dp)
                                        ) {
                                            Text(
                                                text = "NEXT",
                                                style = MaterialTheme.typography.labelSmall,
                                                color = MaterialTheme.colorScheme.primary,
                                                modifier = Modifier.padding(horizontal = 6.dp, vertical = 2.dp)
                                            )
                                        }
                                    }
                                }
                                Spacer(modifier = Modifier.height(2.dp))
                                Text(
                                    text = "${item.subject.code} · ${item.subject.name}",
                                    style = MaterialTheme.typography.titleSmall,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = "${item.session.sessionType.label} · ${item.session.room}",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                            val statusLabel = item.existingRecord?.status?.label ?: "Pending"
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                shape = RoundedCornerShape(8.dp)
                            ) {
                                Text(
                                    text = statusLabel,
                                    style = MaterialTheme.typography.labelSmall,
                                    modifier = Modifier.padding(horizontal = 8.dp, vertical = 4.dp)
                                )
                            }
                        }
                        if (index < state.todayCheckInItems.lastIndex) {
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(1.dp)
                                    .padding(horizontal = 4.dp)
                            )
                        }
                    }
                }
            }
        }

        // Subject-Wise Attendance Summary Strip (never overall average!)
        item {
            SectionHeader(
                title = "Subject Attendance",
                subtitle = if (attentionNeeded > 0) "$attentionNeeded subject(s) need attention" else "All subjects meet target policy",
                action = {
                    TextButton(onClick = { onNavigateTab(2) }) { Text("Details") }
                }
            )
            Spacer(modifier = Modifier.height(8.dp))
            if (state.subjectSummaries.isEmpty()) {
                EmptyStateCard(
                    icon = Icons.Outlined.AutoAwesome,
                    title = "No Subjects Added Yet",
                    description = "Upload your timetable or add subjects manually."
                )
            } else {
                LazyRow(
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    items(state.subjectSummaries, key = { it.subject.id }) { summary ->
                        SemlyCard(
                            modifier = Modifier.width(190.dp),
                            onClick = { onNavigateTab(2) }
                        ) {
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
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                AttendanceRing(
                                    percentage = summary.percentage,
                                    health = summary.health,
                                    size = 54.dp,
                                    strokeWidth = 5.dp
                                )
                                Spacer(modifier = Modifier.width(12.dp))
                                Column {
                                    Text(
                                        text = summary.subject.name,
                                        style = MaterialTheme.typography.titleSmall,
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                    Text(
                                        text = "${summary.creditedCount}/${summary.conductedCount} held",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                            }
                        }
                    }
                }
            }
        }

        // Mess Overview Card
        item {
            SectionHeader(
                title = "Hostel Mess Today",
                subtitle = if (nextMeal != null) "Next: ${nextMeal.category.label} · ${DateUtils.formatTimeRange(nextMeal.startTimeMinutes, nextMeal.endTimeMinutes)}" else "Weekly menu ready",
                action = {
                    TextButton(onClick = { onNavigateTab(3) }) { Text("Full Menu") }
                }
            )
            Spacer(modifier = Modifier.height(8.dp))
            SemlyCard(onClick = { onNavigateTab(3) }) {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Image(
                        painter = painterResource(id = R.drawable.img_mess_hero_1796412529264),
                        contentDescription = "Mess menu preview",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .size(64.dp)
                            .clip(MaterialTheme.shapes.medium)
                    )
                    Spacer(modifier = Modifier.width(14.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        if (nextMeal != null) {
                            Text(
                                text = "Upcoming: ${nextMeal.category.label}",
                                style = MaterialTheme.typography.titleMedium
                            )
                            Text(
                                text = nextMeal.items.joinToString(", ") { it.name }.ifBlank { "No items listed" },
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis
                            )
                        } else {
                            Text("Configure your mess timetable", style = MaterialTheme.typography.titleMedium)
                        }
                        if (todaysFavDishes.isNotEmpty()) {
                            Spacer(modifier = Modifier.height(6.dp))
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(
                                    Icons.Outlined.Favorite,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.tertiary,
                                    modifier = Modifier.size(14.dp)
                                )
                                Spacer(modifier = Modifier.width(4.dp))
                                Text(
                                    text = "Today's favourites: ${todaysFavDishes.joinToString { "${it.second} (${it.first})" }}",
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.tertiary,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                        }
                    }
                }
            }
        }

        // Upcoming Exceptions
        if (upcomingExceptions.isNotEmpty()) {
            item {
                SectionHeader(title = "Upcoming Academic Calendar")
                Spacer(modifier = Modifier.height(8.dp))
                SemlyCard {
                    upcomingExceptions.forEach { ex ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(vertical = 4.dp),
                            verticalAlignment = Alignment.CenterVertically
                        ) {
                            Icon(
                                Icons.Outlined.Schedule,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(modifier = Modifier.width(10.dp))
                            Column(modifier = Modifier.weight(1f)) {
                                Text(ex.title, style = MaterialTheme.typography.titleSmall)
                                Text(
                                    text = "${ex.type.label} · ${DateUtils.formatDateKey(ex.startDateKey)}" +
                                        if (ex.endDateKey != ex.startDateKey) " – ${DateUtils.formatDateKey(ex.endDateKey)}" else "",
                                    style = MaterialTheme.typography.bodySmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }

        // Quick Actions
        item {
            SectionHeader(title = "Quick Actions")
            Spacer(modifier = Modifier.height(8.dp))
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    QuickActionTile(
                        icon = Icons.Outlined.UploadFile,
                        label = "Upload Timetable",
                        modifier = Modifier.weight(1f).testTag("qa_upload_timetable"),
                        onClick = { onQuickAction(HomeQuickDestination.UPLOAD_ACADEMIC) }
                    )
                    QuickActionTile(
                        icon = Icons.Outlined.EditCalendar,
                        label = "Edit Timetable",
                        modifier = Modifier.weight(1f),
                        onClick = { onQuickAction(HomeQuickDestination.EDIT_ACADEMIC) }
                    )
                }
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), modifier = Modifier.fillMaxWidth()) {
                    QuickActionTile(
                        icon = Icons.Outlined.EventBusy,
                        label = "Mark Holiday",
                        modifier = Modifier.weight(1f),
                        onClick = { onQuickAction(HomeQuickDestination.MARK_HOLIDAY) }
                    )
                    QuickActionTile(
                        icon = Icons.Outlined.Restaurant,
                        label = "Upload Mess Menu",
                        modifier = Modifier.weight(1f),
                        onClick = { onQuickAction(HomeQuickDestination.UPLOAD_MESS) }
                    )
                }
            }
        }
    }
}

@Composable
private fun QuickActionTile(
    icon: ImageVector,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    SemlyCard(
        modifier = modifier,
        onClick = onClick
    ) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = MaterialTheme.colorScheme.primary,
                modifier = Modifier.size(20.dp)
            )
            Spacer(modifier = Modifier.width(8.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelLarge,
                fontWeight = FontWeight.Medium,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}
