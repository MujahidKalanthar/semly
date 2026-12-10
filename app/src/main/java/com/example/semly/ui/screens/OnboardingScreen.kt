package com.example.semly.ui.screens

import androidx.compose.foundation.Image
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawingPadding
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.Check
import androidx.compose.material.icons.outlined.Notifications
import androidx.compose.material.icons.outlined.School
import androidx.compose.material.icons.outlined.Tune
import androidx.compose.material3.Button
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.semly.domain.model.AcademicProfile
import com.example.semly.domain.model.NotificationPreference
import com.example.semly.domain.model.UserProfile
import com.example.semly.ui.components.SemlyCard
import com.example.semly.utils.DateUtils
import kotlin.math.roundToInt

@Composable
fun OnboardingScreen(
    initialUser: UserProfile,
    initialAcademic: AcademicProfile,
    initialNotif: NotificationPreference,
    onComplete: (UserProfile, AcademicProfile, NotificationPreference) -> Unit,
    onSkip: () -> Unit
) {
    var step by remember { mutableIntStateOf(0) }
    var name by remember { mutableStateOf(initialUser.name) }
    var institution by remember { mutableStateOf(initialAcademic.institution) }
    var department by remember { mutableStateOf(initialAcademic.department) }
    var academicYear by remember { mutableStateOf(initialAcademic.academicYear) }
    var semester by remember { mutableStateOf(initialAcademic.currentSemester) }
    var section by remember { mutableStateOf(initialAcademic.section) }
    var threshold by remember { mutableIntStateOf(initialAcademic.defaultThresholdPercent) }
    var checkInHour by remember { mutableIntStateOf(initialNotif.dailyCheckInHour) }
    var checkInMinute by remember { mutableIntStateOf(initialNotif.dailyCheckInMinute) }
    var dailyEnabled by remember { mutableStateOf(initialNotif.dailyCheckInEnabled) }
    var messFavAlert by remember { mutableStateOf(initialNotif.favouriteDishAlertEnabled) }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = MaterialTheme.colorScheme.background
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .safeDrawingPadding()
                .verticalScroll(rememberScrollState())
                .padding(20.dp),
            horizontalAlignment = Alignment.CenterHorizontally
        ) {
            Column(
                modifier = Modifier.widthIn(max = 560.dp).fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = "Step ${step + 1} of 3",
                        style = MaterialTheme.typography.labelMedium,
                        color = MaterialTheme.colorScheme.primary
                    )
                    TextButton(
                        onClick = onSkip,
                        modifier = Modifier.testTag("onboarding_skip_button")
                    ) {
                        Text("Skip for now")
                    }
                }

                LinearProgressIndicator(
                    progress = { (step + 1) / 3f },
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(6.dp)
                        .clip(MaterialTheme.shapes.small)
                )

                Spacer(modifier = Modifier.height(20.dp))

                when (step) {
                    0 -> {
                        Image(
                            painter = painterResource(id = R.drawable.img_academic_hero_1796412528351),
                            contentDescription = "SEMLY student desk illustration",
                            contentScale = ContentScale.Crop,
                            modifier = Modifier
                                .fillMaxWidth()
                                .height(160.dp)
                                .clip(MaterialTheme.shapes.large)
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        Text(
                            text = "Welcome to SEMLY",
                            style = MaterialTheme.typography.headlineMedium,
                            color = MaterialTheme.colorScheme.onBackground
                        )
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Effortless subject-wise attendance, AI timetable extraction, and your hostel mess menu — stored privately on your device.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        SemlyCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Outlined.School, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                Text(
                                    text = "  Student Identity",
                                    style = MaterialTheme.typography.titleMedium
                                )
                            }
                            Spacer(modifier = Modifier.height(12.dp))
                            OutlinedTextField(
                                value = name,
                                onValueChange = { name = it },
                                label = { Text("Your Name") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth().testTag("onboarding_name_input")
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            OutlinedTextField(
                                value = institution,
                                onValueChange = { institution = it },
                                label = { Text("College / University") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }

                    1 -> {
                        Text(
                            text = "Academic Structure",
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Customize for your institution. You can update or skip any optional field anytime.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        SemlyCard {
                            Row(verticalAlignment = Alignment.CenterVertically) {
                                Icon(Icons.Outlined.Tune, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                Text(
                                    text = "  Branch & Threshold",
                                    style = MaterialTheme.typography.titleMedium
                                )
                            }
                            Spacer(modifier = Modifier.height(12.dp))
                            OutlinedTextField(
                                value = department,
                                onValueChange = { department = it },
                                label = { Text("Department / Branch") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(modifier = Modifier.height(10.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                OutlinedTextField(
                                    value = academicYear,
                                    onValueChange = { academicYear = it },
                                    label = { Text("Year") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                                OutlinedTextField(
                                    value = semester,
                                    onValueChange = { semester = it },
                                    label = { Text("Semester") },
                                    singleLine = true,
                                    modifier = Modifier.weight(1f)
                                )
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            OutlinedTextField(
                                value = section,
                                onValueChange = { section = it },
                                label = { Text("Section / Lab Group (Optional)") },
                                singleLine = true,
                                modifier = Modifier.fillMaxWidth()
                            )
                            Spacer(modifier = Modifier.height(14.dp))
                            Text(
                                text = "Minimum Attendance Policy: $threshold%",
                                style = MaterialTheme.typography.titleSmall
                            )
                            Slider(
                                value = threshold.toFloat(),
                                onValueChange = { threshold = it.roundToInt() },
                                valueRange = 60f..90f,
                                steps = 5
                            )
                        }
                    }

                    2 -> {
                        Text(
                            text = "Daily Check-in & Alerts",
                            style = MaterialTheme.typography.headlineMedium
                        )
                        Spacer(modifier = Modifier.height(4.dp))
                        Text(
                            text = "Instead of logging after every lecture, SEMLY asks once a day at your chosen time.",
                            style = MaterialTheme.typography.bodyMedium,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(16.dp))
                        SemlyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(Icons.Outlined.Notifications, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                                    Text("  Daily Check-in Reminder", style = MaterialTheme.typography.titleMedium)
                                }
                                Switch(checked = dailyEnabled, onCheckedChange = { dailyEnabled = it })
                            }
                            Spacer(modifier = Modifier.height(10.dp))
                            Text(
                                text = "Preferred time: ${DateUtils.formatMinutes(checkInHour * 60 + checkInMinute)}",
                                style = MaterialTheme.typography.bodyMedium,
                                color = MaterialTheme.colorScheme.primary
                            )
                            Spacer(modifier = Modifier.height(8.dp))
                            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                listOf(18 to 0, 19 to 30, 20 to 30, 21 to 0).forEach { (h, m) ->
                                    FilterChip(
                                        selected = checkInHour == h && checkInMinute == m,
                                        onClick = { checkInHour = h; checkInMinute = m },
                                        label = { Text(DateUtils.formatMinutes(h * 60 + m)) }
                                    )
                                }
                            }
                            Spacer(modifier = Modifier.height(14.dp))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text("Favourite Mess Dish Alerts", style = MaterialTheme.typography.titleSmall)
                                    Text(
                                        "Get alerted when favourite items appear in upcoming meals",
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Switch(checked = messFavAlert, onCheckedChange = { messFavAlert = it })
                            }
                        }
                    }
                }

                Spacer(modifier = Modifier.height(24.dp))

                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    if (step > 0) {
                        OutlinedButton(onClick = { step-- }) {
                            Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = null)
                            Text(" Back")
                        }
                    } else {
                        Spacer(modifier = Modifier.weight(1f))
                    }

                    Button(
                        onClick = {
                            if (step < 2) {
                                step++
                            } else {
                                onComplete(
                                    initialUser.copy(name = name.ifBlank { "Student" }),
                                    AcademicProfile(
                                        institution = institution,
                                        department = department,
                                        academicYear = academicYear,
                                        currentSemester = semester,
                                        section = section,
                                        defaultThresholdPercent = threshold
                                    ),
                                    initialNotif.copy(
                                        dailyCheckInEnabled = dailyEnabled,
                                        dailyCheckInHour = checkInHour,
                                        dailyCheckInMinute = checkInMinute,
                                        favouriteDishAlertEnabled = messFavAlert
                                    )
                                )
                            }
                        },
                        modifier = Modifier.testTag("onboarding_next_button")
                    ) {
                        Text(if (step < 2) "Continue " else "Enter SEMLY ")
                        Icon(
                            if (step < 2) Icons.AutoMirrored.Filled.ArrowForward else Icons.Default.Check,
                            contentDescription = null
                        )
                    }
                }
            }
        }
    }
}
