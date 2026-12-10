package com.example.semly.ui.screens

import android.Manifest
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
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
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.CloudOff
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Edit
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.RestartAlt
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import com.example.semly.domain.model.ThemeMode
import com.example.semly.ui.SemlyViewModel
import com.example.semly.ui.components.SectionHeader
import com.example.semly.ui.components.SemlyCard
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils
import kotlinx.coroutines.launch

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun ProfileSettingsScreen(
    state: SemlyUiState,
    viewModel: SemlyViewModel
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var showEditProfileDialog by remember { mutableStateOf(false) }
    var showResetConfirm by remember { mutableStateOf(false) }

    val notifPermissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        viewModel.refreshNotificationPermissionStatus()
        viewModel.showMessage(
            if (granted) "Notification permission granted!" else "Permission denied. Enable in system settings to receive reminders."
        )
    }

    val exportLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.CreateDocument("application/json")
    ) { uri ->
        if (uri != null) {
            scope.launch {
                runCatching {
                    val json = viewModel.generateExportJson()
                    context.contentResolver.openOutputStream(uri)?.use { out ->
                        out.write(json.toByteArray())
                    }
                }.onSuccess {
                    viewModel.showMessage("Exported SEMLY backup JSON.")
                }.onFailure {
                    viewModel.showMessage("Export failed: ${it.localizedMessage}")
                }
            }
        }
    }

    val notif = state.notificationPreference

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("Profile & Settings", style = MaterialTheme.typography.headlineMedium)
        }

        // Student & Academic Profile
        item {
            SemlyCard {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Column(modifier = Modifier.weight(1f)) {
                        Text(state.userProfile.name, style = MaterialTheme.typography.titleLarge)
                        Text(state.academicProfile.institution, style = MaterialTheme.typography.bodyMedium)
                        Text(
                            text = "${state.academicProfile.department} · ${state.academicProfile.currentSemester} · ${state.academicProfile.section}",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = "Default Threshold: ${state.academicProfile.defaultThresholdPercent}%",
                            style = MaterialTheme.typography.labelMedium,
                            color = MaterialTheme.colorScheme.primary
                        )
                    }
                    OutlinedButton(
                        onClick = { showEditProfileDialog = true },
                        modifier = Modifier.testTag("profile_edit_button")
                    ) {
                        Icon(Icons.Outlined.Edit, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Edit")
                    }
                }
            }
        }

        // Theme Mode
        item {
            SemlyCard {
                Text("Appearance", style = MaterialTheme.typography.titleMedium)
                Spacer(modifier = Modifier.height(10.dp))
                val modes = ThemeMode.entries
                SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
                    modes.forEachIndexed { idx, mode ->
                        SegmentedButton(
                            selected = state.themeMode == mode,
                            onClick = { viewModel.updateThemeMode(mode) },
                            shape = SegmentedButtonDefaults.itemShape(index = idx, count = modes.size),
                            label = { Text(mode.name.lowercase().replaceFirstChar { it.uppercase() }) }
                        )
                    }
                }
            }
        }

        // Independent Academic Notifications
        item {
            SectionHeader(title = "Academic Notifications", subtitle = "Configured independently from Mess alerts")
            Spacer(modifier = Modifier.height(8.dp))
            SemlyCard {
                if (!state.systemNotificationsEnabled && Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Text("System permission needed for reminders", style = MaterialTheme.typography.bodySmall, modifier = Modifier.weight(1f))
                        Button(onClick = { notifPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS) }) {
                            Text("Enable")
                        }
                    }
                    Spacer(modifier = Modifier.height(10.dp))
                }
                SettingSwitchRow(
                    title = "Daily Attendance Reminder",
                    subtitle = "Scheduled at ${DateUtils.formatMinutes(notif.dailyCheckInHour * 60 + notif.dailyCheckInMinute)}",
                    checked = notif.dailyCheckInEnabled,
                    onCheckedChange = { viewModel.updateNotificationPreferences(notif.copy(dailyCheckInEnabled = it)) }
                )
                Spacer(modifier = Modifier.height(6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(18 to 0, 19 to 30, 20 to 30, 21 to 0).forEach { (h, m) ->
                        FilterChip(
                            selected = notif.dailyCheckInHour == h && notif.dailyCheckInMinute == m,
                            onClick = {
                                viewModel.updateNotificationPreferences(
                                    notif.copy(dailyCheckInHour = h, dailyCheckInMinute = m)
                                )
                            },
                            label = { Text(DateUtils.formatMinutes(h * 60 + m)) }
                        )
                    }
                }
                Spacer(modifier = Modifier.height(10.dp))
                SettingSwitchRow(
                    title = "Incomplete Check-in Nudge",
                    subtitle = "Remind if classes remain unconfirmed",
                    checked = notif.incompleteCheckInReminderEnabled,
                    onCheckedChange = { viewModel.updateNotificationPreferences(notif.copy(incompleteCheckInReminderEnabled = it)) }
                )
                SettingSwitchRow(
                    title = "Upcoming Class Alert",
                    subtitle = "10 min before each scheduled lecture",
                    checked = notif.upcomingClassReminderEnabled,
                    onCheckedChange = { viewModel.updateNotificationPreferences(notif.copy(upcomingClassReminderEnabled = it)) }
                )
                Spacer(modifier = Modifier.height(6.dp))
                OutlinedButton(onClick = { viewModel.sendTestNotification(isMess = false) }) {
                    Icon(Icons.Outlined.Notifications, contentDescription = null)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Test Academic Alert")
                }
            }
        }

        // Independent Mess Notifications
        item {
            SectionHeader(title = "Mess Notifications", subtitle = "Independent meal and favourite dish reminders")
            Spacer(modifier = Modifier.height(8.dp))
            SemlyCard {
                SettingSwitchRow("Breakfast Reminder", null, notif.breakfastReminderEnabled) {
                    viewModel.updateNotificationPreferences(notif.copy(breakfastReminderEnabled = it))
                }
                SettingSwitchRow("Lunch Reminder", null, notif.lunchReminderEnabled) {
                    viewModel.updateNotificationPreferences(notif.copy(lunchReminderEnabled = it))
                }
                SettingSwitchRow("Snacks Reminder", null, notif.snacksReminderEnabled) {
                    viewModel.updateNotificationPreferences(notif.copy(snacksReminderEnabled = it))
                }
                SettingSwitchRow("Dinner Reminder", null, notif.dinnerReminderEnabled) {
                    viewModel.updateNotificationPreferences(notif.copy(dinnerReminderEnabled = it))
                }
                SettingSwitchRow(
                    "Favourite Dish Alerts",
                    "Notify when starred dishes appear today",
                    notif.favouriteDishAlertEnabled
                ) {
                    viewModel.updateNotificationPreferences(notif.copy(favouriteDishAlertEnabled = it))
                }
                Spacer(modifier = Modifier.height(6.dp))
                Text("Lead time: ${notif.mealLeadMinutes} minutes before meal", style = MaterialTheme.typography.labelLarge)
                Spacer(modifier = Modifier.height(6.dp))
                FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    listOf(15, 30, 45).forEach { mins ->
                        FilterChip(
                            selected = notif.mealLeadMinutes == mins,
                            onClick = { viewModel.updateNotificationPreferences(notif.copy(mealLeadMinutes = mins)) },
                            label = { Text("$mins min") }
                        )
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                OutlinedButton(onClick = { viewModel.sendTestNotification(isMess = true) }) {
                    Icon(Icons.Outlined.Restaurant, contentDescription = null)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Test Mess Alert")
                }
            }
        }

        // Local-First Data, Sync Status & Export
        item {
            SectionHeader(title = "Local-First Storage & Sync")
            Spacer(modifier = Modifier.height(8.dp))
            SemlyCard {
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Icon(Icons.Outlined.CloudOff, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Spacer(modifier = Modifier.width(10.dp))
                    Column(modifier = Modifier.weight(1f)) {
                        Text(state.syncState.providerName, style = MaterialTheme.typography.titleSmall)
                        Text(state.syncState.statusMessage, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Spacer(modifier = Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedButton(onClick = { viewModel.attemptCloudSync() }, modifier = Modifier.weight(1f)) {
                        Text("Sync Status")
                    }
                    Button(
                        onClick = { exportLauncher.launch("semly_backup_${DateUtils.todayDateKey()}.json") },
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Outlined.Download, contentDescription = null)
                        Spacer(modifier = Modifier.width(6.dp))
                        Text("Export JSON")
                    }
                }
                Spacer(modifier = Modifier.height(8.dp))
                TextButton(
                    onClick = { showResetConfirm = true },
                    modifier = Modifier.testTag("profile_reset_demo_btn")
                ) {
                    Icon(Icons.Outlined.RestartAlt, contentDescription = null)
                    Spacer(modifier = Modifier.width(6.dp))
                    Text("Reset Demonstration Data")
                }
            }
        }
    }

    if (showEditProfileDialog) {
        var name by remember { mutableStateOf(state.userProfile.name) }
        var institution by remember { mutableStateOf(state.academicProfile.institution) }
        var dept by remember { mutableStateOf(state.academicProfile.department) }
        var sem by remember { mutableStateOf(state.academicProfile.currentSemester) }
        var sec by remember { mutableStateOf(state.academicProfile.section) }
        var threshold by remember { mutableStateOf(state.academicProfile.defaultThresholdPercent.toString()) }

        AlertDialog(
            onDismissRequest = { showEditProfileDialog = false },
            title = { Text("Edit Profile") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = name, onValueChange = { name = it }, label = { Text("Name") }, singleLine = true)
                    OutlinedTextField(value = institution, onValueChange = { institution = it }, label = { Text("Institution") }, singleLine = true)
                    OutlinedTextField(value = dept, onValueChange = { dept = it }, label = { Text("Department") }, singleLine = true)
                    OutlinedTextField(value = sem, onValueChange = { sem = it }, label = { Text("Semester") }, singleLine = true)
                    OutlinedTextField(value = sec, onValueChange = { sec = it }, label = { Text("Section / Lab Group") }, singleLine = true)
                    OutlinedTextField(value = threshold, onValueChange = { threshold = it.filter { c -> c.isDigit() } }, label = { Text("Default Threshold %") }, singleLine = true)
                }
            },
            confirmButton = {
                Button(onClick = {
                    viewModel.updateProfile(
                        state.userProfile.copy(name = name.ifBlank { "Student" }),
                        state.academicProfile.copy(
                            institution = institution,
                            department = dept,
                            currentSemester = sem,
                            section = sec,
                            defaultThresholdPercent = (threshold.toIntOrNull() ?: 75).coerceIn(50, 95)
                        )
                    )
                    showEditProfileDialog = false
                }) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { showEditProfileDialog = false }) { Text("Cancel") } }
        )
    }

    if (showResetConfirm) {
        AlertDialog(
            onDismissRequest = { showResetConfirm = false },
            title = { Text("Reset Demonstration Data?") },
            text = { Text("This restores the sample timetable, attendance logs, exceptions, and weekly mess menu.") },
            confirmButton = {
                Button(onClick = {
                    viewModel.resetDemoData()
                    showResetConfirm = false
                }) { Text("Reset") }
            },
            dismissButton = { TextButton(onClick = { showResetConfirm = false }) { Text("Cancel") } }
        )
    }
}

@Composable
private fun SettingSwitchRow(
    title: String,
    subtitle: String?,
    checked: Boolean,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 4.dp),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically
    ) {
        Column(modifier = Modifier.weight(1f)) {
            Text(title, style = MaterialTheme.typography.titleSmall)
            if (!subtitle.isNullOrBlank()) {
                Text(subtitle, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }
        }
        Switch(checked = checked, onCheckedChange = onCheckedChange)
    }
}
