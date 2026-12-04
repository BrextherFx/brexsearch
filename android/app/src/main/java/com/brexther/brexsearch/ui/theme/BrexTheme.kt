package com.brexther.brexsearch.ui.theme

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp
import com.brexther.brexsearch.core.AdaptiveWash
import com.brexther.brexsearch.core.OkLabColor
import com.brexther.brexsearch.model.BrowserSpace
import com.brexther.brexsearch.model.HomeTheme
import com.brexther.brexsearch.model.ThemeLook

@Composable
fun BrexSearchTheme(
    look: ThemeLook,
    homeTheme: HomeTheme,
    activeSpace: BrowserSpace?,
    isSystemDark: Boolean,
    content: @Composable (isDarkUi: Boolean, wash: AdaptiveWash) -> Unit,
) {
    val isDarkUi = when (look) {
        ThemeLook.DARK -> true
        ThemeLook.LIGHT -> false
        ThemeLook.AUTO -> if (homeTheme.isLightPaper) false else isSystemDark
    }

    val spaceHex = activeSpace?.accentHex ?: "#3A88C4"
    val strength = activeSpace?.strength ?: 6
    val wash = OkLabColor.resolveAdaptiveWash(spaceHex, strength, isDarkUi)
    val accent = Color(wash.accentArgb)

    val scheme = if (isDarkUi) {
        darkColorScheme(
            primary = accent,
            onPrimary = if (OkLabColor.isBrightHex(spaceHex)) Color(0xFF0B0E14) else Color.White,
            secondary = Color(0xFF8FB5FF),
            background = Color(0xFF0A0C12),
            surface = Color(0xFF131722),
            surfaceVariant = Color(0xFF1B2030),
            onBackground = Color(0xFFF4F6FA),
            onSurface = Color(0xFFF4F6FA),
            onSurfaceVariant = Color(0xFFB6C2D9),
            outline = Color(0x33FFFFFF),
            error = Color(0xFFF87171),
        )
    } else {
        lightColorScheme(
            primary = accent,
            onPrimary = if (OkLabColor.isBrightHex(spaceHex)) Color(0xFF111827) else Color.White,
            secondary = Color(0xFF2563EB),
            background = Color(0xFFF3F4F8),
            surface = Color(0xFFFFFFFF),
            surfaceVariant = Color(0xFFE7EBF3),
            onBackground = Color(0xFF141822),
            onSurface = Color(0xFF141822),
            onSurfaceVariant = Color(0xFF475569),
            outline = Color(0x24000000),
            error = Color(0xFFDC2626),
        )
    }

    val typography = Typography(
        headlineMedium = TextStyle(fontSize = 24.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.4).sp),
        titleLarge = TextStyle(fontSize = 19.sp, fontWeight = FontWeight.SemiBold, letterSpacing = (-0.2).sp),
        titleMedium = TextStyle(fontSize = 15.sp, fontWeight = FontWeight.SemiBold),
        bodyMedium = TextStyle(fontSize = 13.5.sp, lineHeight = 19.sp),
        labelLarge = TextStyle(fontSize = 13.sp, fontWeight = FontWeight.SemiBold),
        labelSmall = TextStyle(fontSize = 11.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.4.sp),
    )

    MaterialTheme(
        colorScheme = scheme,
        typography = typography,
    ) {
        content(isDarkUi, wash)
    }
}
