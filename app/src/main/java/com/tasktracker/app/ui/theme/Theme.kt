package com.tasktracker.app.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object ObsidianColors {
    val PureBlack = Color(0xFF000000)
    val SurfaceCard = Color(0xFF0B0D11)
    val SurfaceElevated = Color(0xFF14171F)
    val InputFill = Color(0xFF0B0D11)
    val BorderSubtle = Color(0xFF1E222B)
    val BorderActive = Color(0xFF3A4152)
    val PrimaryWhite = Color(0xFFFFFFFF)
    val TextPrimary = Color(0xFFFFFFFF)
    val TextSecondary = Color(0xFF8E95A5)
    val TextMuted = Color(0xFF5A6070)
    val ErrorSurface = Color(0xFF2B1114)
    val ErrorText = Color(0xFFFCA5A5)
}

private val TaskTrackerColorScheme = darkColorScheme(
    primary = ObsidianColors.PrimaryWhite,
    onPrimary = ObsidianColors.PureBlack,
    background = ObsidianColors.PureBlack,
    onBackground = ObsidianColors.TextPrimary,
    surface = ObsidianColors.SurfaceCard,
    onSurface = ObsidianColors.TextPrimary,
    surfaceVariant = ObsidianColors.SurfaceElevated,
    onSurfaceVariant = ObsidianColors.TextSecondary,
    outline = ObsidianColors.BorderSubtle
)

private val TaskTrackerTypography = Typography(
    headlineLarge = TextStyle(
        fontSize = 28.sp,
        lineHeight = 34.sp,
        fontWeight = FontWeight.SemiBold,
        color = ObsidianColors.TextPrimary
    ),
    titleMedium = TextStyle(
        fontSize = 18.sp,
        lineHeight = 24.sp,
        fontWeight = FontWeight.SemiBold,
        color = ObsidianColors.TextPrimary
    ),
    bodyMedium = TextStyle(
        fontSize = 14.sp,
        lineHeight = 20.sp,
        fontWeight = FontWeight.Normal,
        color = ObsidianColors.TextSecondary
    ),
    labelLarge = TextStyle(
        fontSize = 14.sp,
        lineHeight = 20.sp,
        fontWeight = FontWeight.SemiBold
    )
)

@Composable
fun TaskTrackerTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = TaskTrackerColorScheme,
        typography = TaskTrackerTypography,
        content = content
    )
}
