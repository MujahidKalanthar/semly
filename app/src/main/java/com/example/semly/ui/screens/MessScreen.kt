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
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.Favorite
import androidx.compose.material.icons.outlined.Add
import androidx.compose.material.icons.outlined.AutoAwesome
import androidx.compose.material.icons.outlined.Close
import androidx.compose.material.icons.outlined.FavoriteBorder
import androidx.compose.material.icons.outlined.Image
import androidx.compose.material.icons.outlined.NotificationsActive
import androidx.compose.material.icons.outlined.PictureAsPdf
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material.icons.outlined.Schedule
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.Checkbox
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.InputChip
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
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import com.example.R
import com.example.semly.domain.model.DocumentModule
import com.example.semly.domain.model.MealSlot
import com.example.semly.ui.SemlyViewModel
import com.example.semly.ui.components.EmptyStateCard
import com.example.semly.ui.components.SectionHeader
import com.example.semly.ui.components.SemlyCard
import com.example.semly.ui.state.MessAiUiState
import com.example.semly.ui.state.SemlyUiState
import com.example.semly.utils.DateUtils

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun MessScreen(
    state: SemlyUiState,
    viewModel: SemlyViewModel,
    requestedSubTab: Int = 0
) {
    var selectedSubTab by remember { mutableIntStateOf(requestedSubTab) }
    LaunchedEffect(requestedSubTab) { selectedSubTab = requestedSubTab }

    var selectedDay by remember { mutableIntStateOf(DateUtils.todayDayOfWeek()) }
    var addDishTargetSlot by remember { mutableStateOf<MealSlot?>(null) }
    var editTimeTargetSlot by remember { mutableStateOf<MealSlot?>(null) }

    val imagePicker = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) viewModel.onDocumentSelected(uri, DocumentModule.MESS)
    }
    val pdfPicker = rememberLauncherForActivityResult(
        ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) viewModel.onDocumentSelected(uri, DocumentModule.MESS)
    }

    val favSet = state.foodPreferences.filter { it.isFavourite }.map { it.dishNameNormalized }.toSet()

    LazyColumn(
        modifier = Modifier.fillMaxSize(),
        contentPadding = PaddingValues(16.dp),
        verticalArrangement = Arrangement.spacedBy(14.dp)
    ) {
        item {
            Text("Hostel Mess", style = MaterialTheme.typography.headlineMedium)
            Spacer(modifier = Modifier.height(10.dp))
            val tabs = listOf("Weekly Menu", "Favourites", "Upload Menu")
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
                item {
                    Image(
                        painter = painterResource(id = R.drawable.img_mess_hero_1796412529264),
                        contentDescription = "Hostel dining header",
                        contentScale = ContentScale.Crop,
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(124.dp)
                            .clip(MaterialTheme.shapes.large)
                    )
                }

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

                val daySlots = state.messSlots
                    .filter { it.dayOfWeek == selectedDay }
                    .sortedBy { it.category.ordinal }

                if (daySlots.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.Restaurant,
                            title = "No Meals Configured",
                            description = "Upload a mess menu or add dishes manually."
                        )
                    }
                } else {
                    items(daySlots, key = { it.id }) { slot ->
                        SemlyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column {
                                    Text(slot.category.label, style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        DateUtils.formatTimeRange(slot.startTimeMinutes, slot.endTimeMinutes),
                                        style = MaterialTheme.typography.labelMedium,
                                        color = MaterialTheme.colorScheme.tertiary
                                    )
                                }
                                Row {
                                    IconButton(onClick = { editTimeTargetSlot = slot }) {
                                        Icon(Icons.Outlined.Schedule, contentDescription = "Edit meal timings")
                                    }
                                    IconButton(
                                        onClick = { addDishTargetSlot = slot },
                                        modifier = Modifier.testTag("mess_add_dish_${slot.category.name.lowercase()}")
                                    ) {
                                        Icon(Icons.Outlined.Add, contentDescription = "Add dish")
                                    }
                                }
                            }
                            Spacer(modifier = Modifier.height(8.dp))
                            if (slot.items.isEmpty()) {
                                Text("No items listed", style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                            } else {
                                FlowRow(
                                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                                    verticalArrangement = Arrangement.spacedBy(6.dp)
                                ) {
                                    slot.items.forEach { item ->
                                        val isFav = item.name.trim().lowercase() in favSet
                                        InputChip(
                                            selected = isFav,
                                            onClick = { viewModel.toggleFavouriteDish(item.name) },
                                            label = {
                                                Text(
                                                    item.name + if (item.isSpecial) " ★" else "",
                                                    maxLines = 1,
                                                    overflow = TextOverflow.Ellipsis
                                                )
                                            },
                                            leadingIcon = {
                                                Icon(
                                                    if (isFav) Icons.Filled.Favorite else Icons.Outlined.FavoriteBorder,
                                                    contentDescription = "Toggle favourite",
                                                    tint = if (isFav) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.onSurfaceVariant,
                                                    modifier = Modifier.size(16.dp)
                                                )
                                            },
                                            trailingIcon = {
                                                IconButton(
                                                    onClick = { viewModel.removeDish(slot, item.name) },
                                                    modifier = Modifier.size(18.dp)
                                                ) {
                                                    Icon(Icons.Outlined.Close, contentDescription = "Remove dish", modifier = Modifier.size(14.dp))
                                                }
                                            }
                                        )
                                    }
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                item {
                    SectionHeader(
                        title = "Favourite Dishes (${state.foodPreferences.size})",
                        subtitle = "Receive alerts when these appear on the mess menu"
                    )
                }
                if (state.foodPreferences.isEmpty()) {
                    item {
                        EmptyStateCard(
                            icon = Icons.Outlined.FavoriteBorder,
                            title = "No Favourite Dishes Yet",
                            description = "Tap any dish heart icon in the Weekly Menu to mark it as a favourite."
                        )
                    }
                } else {
                    items(state.foodPreferences, key = { it.id }) { pref ->
                        val appearances = state.messSlots.filter { slot ->
                            slot.items.any { it.name.equals(pref.displayName, ignoreCase = true) }
                        }.joinToString(", ") { "${DateUtils.dayName(it.dayOfWeek, short = true)} ${it.category.label}" }

                        SemlyCard {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically
                            ) {
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(pref.displayName, style = MaterialTheme.typography.titleMedium)
                                    Text(
                                        text = appearances.ifBlank { "Not currently in weekly menu" },
                                        style = MaterialTheme.typography.bodySmall,
                                        color = MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                }
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    Icon(
                                        Icons.Outlined.NotificationsActive,
                                        contentDescription = "Alert toggle",
                                        modifier = Modifier.size(18.dp),
                                        tint = if (pref.notifyOnAppearance) MaterialTheme.colorScheme.tertiary else MaterialTheme.colorScheme.onSurfaceVariant
                                    )
                                    Spacer(modifier = Modifier.width(6.dp))
                                    Switch(
                                        checked = pref.notifyOnAppearance,
                                        onCheckedChange = { viewModel.setFoodAlertEnabled(pref, it) }
                                    )
                                }
                            }
                        }
                    }
                }
            }

            2 -> {
                item {
                    SemlyCard {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(Icons.Outlined.AutoAwesome, contentDescription = null, tint = MaterialTheme.colorScheme.tertiary)
                            Spacer(modifier = Modifier.width(8.dp))
                            Text("AI Mess Menu Upload", style = MaterialTheme.typography.titleMedium)
                        }
                        Spacer(modifier = Modifier.height(6.dp))
                        Text(
                            text = "Upload a photo, screenshot, or PDF of your hostel mess chart. It stays on your device while Gemini extracts meals, special dishes, and timings.",
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Spacer(modifier = Modifier.height(12.dp))
                        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                            Button(
                                onClick = {
                                    imagePicker.launch(PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly))
                                },
                                modifier = Modifier.weight(1f).testTag("mess_pick_image")
                            ) {
                                Icon(Icons.Outlined.Image, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("Photo / Shot")
                            }
                            OutlinedButton(
                                onClick = { pdfPicker.launch(arrayOf("application/pdf", "image/*")) },
                                modifier = Modifier.weight(1f).testTag("mess_pick_pdf")
                            ) {
                                Icon(Icons.Outlined.PictureAsPdf, contentDescription = null, modifier = Modifier.size(18.dp))
                                Spacer(modifier = Modifier.width(6.dp))
                                Text("PDF / File")
                            }
                        }
                    }
                }

                when (val messAi = state.messAiState) {
                    is MessAiUiState.Idle -> Unit
                    is MessAiUiState.DocumentReady -> {
                        item {
                            SemlyCard {
                                Text("Ready: ${messAi.doc.displayName}", style = MaterialTheme.typography.titleSmall)
                                Spacer(modifier = Modifier.height(8.dp))
                                messAi.previewBitmap?.let { bmp ->
                                    Image(
                                        bitmap = bmp.asImageBitmap(),
                                        contentDescription = "Mess menu preview",
                                        contentScale = ContentScale.Fit,
                                        modifier = Modifier.fillMaxWidth().height(180.dp).clip(MaterialTheme.shapes.medium)
                                    )
                                    Spacer(modifier = Modifier.height(10.dp))
                                }
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(onClick = { viewModel.extractMessWithGemini(messAi.doc) }, modifier = Modifier.weight(1f)) {
                                        Text("Extract Mess Menu")
                                    }
                                    OutlinedButton(onClick = { viewModel.resetMessAiFlow() }) { Text("Cancel") }
                                }
                            }
                        }
                    }
                    is MessAiUiState.Extracting -> {
                        item {
                            SemlyCard {
                                Row(verticalAlignment = Alignment.CenterVertically) {
                                    CircularProgressIndicator(modifier = Modifier.size(26.dp), strokeWidth = 2.5.dp)
                                    Spacer(modifier = Modifier.width(12.dp))
                                    Text("Reading meals from ${messAi.doc.displayName}...", style = MaterialTheme.typography.titleSmall)
                                }
                            }
                        }
                    }
                    is MessAiUiState.ReadyToConfirm -> {
                        item {
                            SemlyCard {
                                Text("Review Extracted Menu", style = MaterialTheme.typography.titleMedium)
                                Text(messAi.result.summary, style = MaterialTheme.typography.bodySmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
                                Spacer(modifier = Modifier.height(8.dp))
                                messAi.result.meals.take(8).forEach { meal ->
                                    Text(
                                        text = "${DateUtils.dayName(meal.dayOfWeek, short = true)} ${meal.category.label}: ${meal.items.joinToString { it.name }}",
                                        style = MaterialTheme.typography.bodySmall
                                    )
                                }
                                Spacer(modifier = Modifier.height(12.dp))
                                Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                                    Button(onClick = { viewModel.confirmMessExtraction(messAi.result.meals) }, modifier = Modifier.weight(1f)) {
                                        Text("Replace Weekly Menu")
                                    }
                                    OutlinedButton(onClick = { viewModel.resetMessAiFlow() }) { Text("Discard") }
                                }
                            }
                        }
                    }
                    is MessAiUiState.Error -> {
                        item {
                            SemlyCard(containerColor = MaterialTheme.colorScheme.errorContainer.copy(alpha = 0.45f)) {
                                Text("Mess Extraction Failed", style = MaterialTheme.typography.titleSmall, color = MaterialTheme.colorScheme.error)
                                Text(messAi.message, style = MaterialTheme.typography.bodySmall)
                                Spacer(modifier = Modifier.height(8.dp))
                                OutlinedButton(onClick = { viewModel.resetMessAiFlow() }) { Text("Close") }
                            }
                        }
                    }
                }
            }
        }
    }

    addDishTargetSlot?.let { slot ->
        var dishName by remember { mutableStateOf("") }
        var isSpecial by remember { mutableStateOf(false) }
        var isVeg by remember { mutableStateOf(true) }
        AlertDialog(
            onDismissRequest = { addDishTargetSlot = null },
            title = { Text("Add Dish to ${slot.category.label}") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(
                        value = dishName,
                        onValueChange = { dishName = it },
                        label = { Text("Dish Name") },
                        singleLine = true
                    )
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = isSpecial, onCheckedChange = { isSpecial = it })
                        Text("Mark as Special Dish ★")
                    }
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Checkbox(checked = isVeg, onCheckedChange = { isVeg = it })
                        Text("Vegetarian")
                    }
                }
            },
            confirmButton = {
                Button(
                    enabled = dishName.isNotBlank(),
                    onClick = {
                        viewModel.addDish(slot, dishName, isSpecial, isVeg)
                        addDishTargetSlot = null
                    }
                ) { Text("Add") }
            },
            dismissButton = { TextButton(onClick = { addDishTargetSlot = null }) { Text("Cancel") } }
        )
    }

    editTimeTargetSlot?.let { slot ->
        var startMin by remember { mutableIntStateOf(slot.startTimeMinutes) }
        var endMin by remember { mutableIntStateOf(slot.endTimeMinutes) }
        AlertDialog(
            onDismissRequest = { editTimeTargetSlot = null },
            title = { Text("Edit ${slot.category.label} Timings") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Window: ${DateUtils.formatTimeRange(startMin, endMin)}", style = MaterialTheme.typography.titleSmall)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { startMin = (startMin - 15).coerceAtLeast(300) }) { Text("Start -15m") }
                        OutlinedButton(onClick = { startMin = (startMin + 15).coerceAtMost(endMin - 30) }) { Text("Start +15m") }
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = { endMin = (endMin - 15).coerceAtLeast(startMin + 30) }) { Text("End -15m") }
                        OutlinedButton(onClick = { endMin = (endMin + 15).coerceAtMost(1410) }) { Text("End +15m") }
                    }
                }
            },
            confirmButton = {
                Button(onClick = {
                    viewModel.updateMealTimings(slot, startMin, endMin)
                    editTimeTargetSlot = null
                }) { Text("Save") }
            },
            dismissButton = { TextButton(onClick = { editTimeTargetSlot = null }) { Text("Cancel") } }
        )
    }
}
