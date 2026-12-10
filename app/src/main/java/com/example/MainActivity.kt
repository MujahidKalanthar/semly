package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBars
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.foundation.layout.widthIn
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.CalendarMonth
import androidx.compose.material.icons.filled.FactCheck
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Person
import androidx.compose.material.icons.filled.Restaurant
import androidx.compose.material.icons.outlined.CalendarMonth
import androidx.compose.material.icons.outlined.FactCheck
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Person
import androidx.compose.material.icons.outlined.Restaurant
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.Icon
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.semly.data.local.db.SemlyDatabase
import com.example.semly.data.local.prefs.UserPreferencesStore
import com.example.semly.data.repository.SemlyRepository
import com.example.semly.services.ai.GeminiAiDocumentProcessor
import com.example.semly.services.ai.configureAppCheck
import com.example.semly.services.notifications.AndroidNotificationScheduler
import com.example.semly.services.storage.LocalDocumentStorage
import com.example.semly.services.sync.LocalFirstCloudSyncService
import com.example.semly.ui.SemlyViewModel
import com.example.semly.ui.screens.AcademicScreen
import com.example.semly.ui.screens.AttendanceScreen
import com.example.semly.ui.screens.HomeQuickDestination
import com.example.semly.ui.screens.HomeScreen
import com.example.semly.ui.screens.MessScreen
import com.example.semly.ui.screens.OnboardingScreen
import com.example.semly.ui.screens.ProfileSettingsScreen
import com.example.ui.theme.SemlyTheme

private data class NavDestination(
    val label: String,
    val selectedIcon: ImageVector,
    val unselectedIcon: ImageVector,
    val testTag: String
)

private val SemlyTabs = listOf(
    NavDestination("Home", Icons.Filled.Home, Icons.Outlined.Home, "nav_home"),
    NavDestination("Academic", Icons.Filled.CalendarMonth, Icons.Outlined.CalendarMonth, "nav_academic"),
    NavDestination("Attendance", Icons.Filled.FactCheck, Icons.Outlined.FactCheck, "nav_attendance"),
    NavDestination("Mess", Icons.Filled.Restaurant, Icons.Outlined.Restaurant, "nav_mess"),
    NavDestination("Profile", Icons.Filled.Person, Icons.Outlined.Person, "nav_profile")
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)

        // Configure Firebase App Check with launch intent before UI or ViewModels.
        configureAppCheck(this, intent)

        enableEdgeToEdge()

        val appContext = applicationContext
        val database = SemlyDatabase.getInstance(appContext)
        val prefsStore = UserPreferencesStore(appContext)
        val docStorage = LocalDocumentStorage(appContext)
        val aiProcessor = GeminiAiDocumentProcessor()
        val repository = SemlyRepository(database, prefsStore, docStorage, aiProcessor)
        val notificationScheduler = AndroidNotificationScheduler(appContext)
        val cloudSyncService = LocalFirstCloudSyncService()
        val vmFactory = SemlyViewModel.provideFactory(repository, notificationScheduler, cloudSyncService)

        setContent {
            val viewModel: SemlyViewModel = viewModel(factory = vmFactory)
            val uiState by viewModel.uiState.collectAsStateWithLifecycle()

            SemlyTheme(themeMode = uiState.themeMode) {
                Surface(
                    modifier = Modifier.fillMaxSize(),
                    color = MaterialTheme.colorScheme.background
                ) {
                    if (!uiState.isReady) {
                        Box(modifier = Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                            CircularProgressIndicator()
                        }
                    } else if (!uiState.userProfile.onboardingCompleted) {
                        OnboardingScreen(
                            initialUser = uiState.userProfile,
                            initialAcademic = uiState.academicProfile,
                            initialNotif = uiState.notificationPreference,
                            onComplete = { user, academic, notif ->
                                viewModel.completeOnboarding(user, academic, notif)
                            },
                            onSkip = { viewModel.skipOnboarding() }
                        )
                    } else {
                        SemlyMainShell(viewModel = viewModel)
                    }
                }
            }
        }
    }
}

@Composable
private fun SemlyMainShell(viewModel: SemlyViewModel) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    var selectedTab by rememberSaveable { mutableIntStateOf(0) }
    var academicSubTab by rememberSaveable { mutableIntStateOf(0) }
    var messSubTab by rememberSaveable { mutableIntStateOf(0) }
    var openCheckInImmediately by remember { mutableStateOf(false) }

    LaunchedEffect(state.snackbarMessage) {
        val msg = state.snackbarMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.consumeSnackbar()
        }
    }

    BackHandler(enabled = selectedTab != 0) {
        selectedTab = 0
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 600.dp

        Scaffold(
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            bottomBar = {
                if (!useRail) {
                    NavigationBar(windowInsets = WindowInsets.navigationBars) {
                        SemlyTabs.forEachIndexed { index, tab ->
                            val selected = selectedTab == index
                            NavigationBarItem(
                                selected = selected,
                                onClick = { selectedTab = index },
                                modifier = Modifier.testTag(tab.testTag),
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = tab.label
                                    )
                                },
                                label = {
                                    Text(
                                        text = tab.label,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useRail) {
                    NavigationRail {
                        SemlyTabs.forEachIndexed { index, tab ->
                            val selected = selectedTab == index
                            NavigationRailItem(
                                selected = selected,
                                onClick = { selectedTab = index },
                                modifier = Modifier.testTag(tab.testTag),
                                icon = {
                                    Icon(
                                        imageVector = if (selected) tab.selectedIcon else tab.unselectedIcon,
                                        contentDescription = tab.label
                                    )
                                },
                                label = { Text(tab.label, maxLines = 1) }
                            )
                        }
                    }
                }

                Box(
                    modifier = Modifier.fillMaxSize(),
                    contentAlignment = Alignment.TopCenter
                ) {
                    Box(
                        modifier = Modifier
                            .widthIn(max = 840.dp)
                            .fillMaxSize()
                    ) {
                        when (selectedTab) {
                            0 -> HomeScreen(
                                state = state,
                                onNavigateTab = { selectedTab = it },
                                onQuickAction = { dest ->
                                    when (dest) {
                                        HomeQuickDestination.CHECK_IN -> {
                                            openCheckInImmediately = true
                                            selectedTab = 2
                                        }
                                        HomeQuickDestination.ATTENDANCE -> {
                                            selectedTab = 2
                                        }
                                        HomeQuickDestination.UPLOAD_ACADEMIC -> {
                                            academicSubTab = 1
                                            selectedTab = 1
                                        }
                                        HomeQuickDestination.EDIT_ACADEMIC -> {
                                            academicSubTab = 0
                                            selectedTab = 1
                                        }
                                        HomeQuickDestination.MARK_HOLIDAY -> {
                                            academicSubTab = 2
                                            selectedTab = 1
                                        }
                                        HomeQuickDestination.UPLOAD_MESS -> {
                                            messSubTab = 2
                                            selectedTab = 3
                                        }
                                        HomeQuickDestination.EDIT_MESS -> {
                                            messSubTab = 0
                                            selectedTab = 3
                                        }
                                    }
                                }
                            )
                            1 -> AcademicScreen(
                                state = state,
                                viewModel = viewModel,
                                requestedSubTab = academicSubTab
                            )
                            2 -> AttendanceScreen(
                                state = state,
                                viewModel = viewModel,
                                openCheckInImmediately = openCheckInImmediately,
                                onCheckInSheetHandled = { openCheckInImmediately = false }
                            )
                            3 -> MessScreen(
                                state = state,
                                viewModel = viewModel,
                                requestedSubTab = messSubTab
                            )
                            4 -> ProfileSettingsScreen(
                                state = state,
                                viewModel = viewModel
                            )
                        }
                    }
                }
            }
        }
    }
}
