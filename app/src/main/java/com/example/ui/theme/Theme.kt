package com.example.ui.theme

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Shapes
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import com.example.semly.domain.model.ThemeMode

private val DarkColorScheme = darkColorScheme(
    primary = SemlyPrimaryDark,
    onPrimary = SemlyOnPrimaryDark,
    primaryContainer = SemlyPrimaryContainerDark,
    onPrimaryContainer = SemlyOnPrimaryContainerDark,
    secondary = SemlySecondaryDark,
    onSecondary = SemlyOnSecondaryDark,
    secondaryContainer = SemlySecondaryContainerDark,
    onSecondaryContainer = SemlyOnSecondaryContainerDark,
    tertiary = SemlyTertiaryDark,
    onTertiary = SemlyOnTertiaryDark,
    tertiaryContainer = SemlyTertiaryContainerDark,
    onTertiaryContainer = SemlyOnTertiaryContainerDark,
    background = SemlyBackgroundDark,
    onBackground = SemlyOnBackgroundDark,
    surface = SemlySurfaceDark,
    onSurface = SemlyOnSurfaceDark,
    surfaceVariant = SemlySurfaceVariantDark,
    onSurfaceVariant = SemlyOnSurfaceVariantDark,
    outline = SemlyOutlineDark,
    outlineVariant = SemlyOutlineVariantDark
)

private val LightColorScheme = lightColorScheme(
    primary = SemlyPrimaryLight,
    onPrimary = SemlyOnPrimaryLight,
    primaryContainer = SemlyPrimaryContainerLight,
    onPrimaryContainer = SemlyOnPrimaryContainerLight,
    secondary = SemlySecondaryLight,
    onSecondary = SemlyOnSecondaryLight,
    secondaryContainer = SemlySecondaryContainerLight,
    onSecondaryContainer = SemlyOnSecondaryContainerLight,
    tertiary = SemlyTertiaryLight,
    onTertiary = SemlyOnTertiaryLight,
    tertiaryContainer = SemlyTertiaryContainerLight,
    onTertiaryContainer = SemlyOnTertiaryContainerLight,
    background = SemlyBackgroundLight,
    onBackground = SemlyOnBackgroundLight,
    surface = SemlySurfaceLight,
    onSurface = SemlyOnSurfaceLight,
    surfaceVariant = SemlySurfaceVariantLight,
    onSurfaceVariant = SemlyOnSurfaceVariantLight,
    outline = SemlyOutlineLight,
    outlineVariant = SemlyOutlineVariantLight
)

@Immutable
data class SemlySemanticColors(
    val safe: Color,
    val safeContainer: Color,
    val atRisk: Color,
    val atRiskContainer: Color,
    val critical: Color,
    val criticalContainer: Color,
    val isDark: Boolean
)

val LocalSemlyColors = staticCompositionLocalOf {
    SemlySemanticColors(
        safe = SafeGreenLight,
        safeContainer = SafeGreenContainerLight,
        atRisk = RiskAmberLight,
        atRiskContainer = RiskAmberContainerLight,
        critical = CriticalRedLight,
        criticalContainer = CriticalRedContainerLight,
        isDark = false
    )
}

private val SemlyShapes = Shapes(
    extraSmall = RoundedCornerShape(8.dp),
    small = RoundedCornerShape(12.dp),
    medium = RoundedCornerShape(16.dp),
    large = RoundedCornerShape(22.dp),
    extraLarge = RoundedCornerShape(28.dp)
)

@Composable
fun SemlyTheme(
    themeMode: ThemeMode = ThemeMode.SYSTEM,
    content: @Composable () -> Unit
) {
    val darkTheme = when (themeMode) {
        ThemeMode.SYSTEM -> isSystemInDarkTheme()
        ThemeMode.LIGHT -> false
        ThemeMode.DARK -> true
    }

    val colorScheme = if (darkTheme) DarkColorScheme else LightColorScheme
    val semanticColors = if (darkTheme) {
        SemlySemanticColors(
            safe = SafeGreenDark,
            safeContainer = SafeGreenContainerDark,
            atRisk = RiskAmberDark,
            atRiskContainer = RiskAmberContainerDark,
            critical = CriticalRedDark,
            criticalContainer = CriticalRedContainerDark,
            isDark = true
        )
    } else {
        SemlySemanticColors(
            safe = SafeGreenLight,
            safeContainer = SafeGreenContainerLight,
            atRisk = RiskAmberLight,
            atRiskContainer = RiskAmberContainerLight,
            critical = CriticalRedLight,
            criticalContainer = CriticalRedContainerLight,
            isDark = false
        )
    }

    CompositionLocalProvider(LocalSemlyColors provides semanticColors) {
        MaterialTheme(
            colorScheme = colorScheme,
            typography = Typography,
            shapes = SemlyShapes,
            content = content
        )
    }
}
