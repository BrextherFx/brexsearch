package com.brexther.brexsearch.ui.components

import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.Canvas as AndroidCanvas
import android.graphics.Color as AndroidColor
import android.graphics.LinearGradient
import android.graphics.Paint
import android.graphics.RectF
import android.graphics.RuntimeShader
import android.graphics.Shader
import android.graphics.Typeface
import android.os.Build
import androidx.annotation.RequiresApi
import androidx.compose.animation.core.FastOutSlowInEasing
import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.animation.core.tween
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectDragGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.ShaderBrush
import androidx.compose.ui.graphics.drawscope.Fill
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.FileProvider
import com.brexther.brexsearch.core.OkLabColor
import com.brexther.brexsearch.model.MemberIdentity
import java.io.File
import java.io.FileOutputStream
import kotlin.math.cos
import kotlin.math.sin

private const val HOLO_AGSL = """
uniform float2 uRes;
uniform float2 uTilt;
uniform float uTime;
uniform float uDarkMode;

float hash12(float2 p) {
    float3 p3 = fract(float3(p.xyx) * 0.1031);
    p3 += dot(p3, p3.yzx + 33.33);
    return fract((p3.x + p3.y) * p3.z);
}

half3 spectral(float t) {
    float x = fract(t);
    half3 c = clamp(half3(
        abs(x * 6.0 - 3.0) - 1.0,
        2.0 - abs(x * 6.0 - 2.0),
        2.0 - abs(x * 6.0 - 4.0)
    ), 0.0, 1.0);
    return pow(c, half3(0.85));
}

half4 main(float2 fragCoord) {
    float2 uv = fragCoord / max(uRes, float2(1.0));
    float2 p = uv - 0.5;
    p.x *= 0.66;

    float2 tilt = uTilt + float2(sin(uTime * 0.9) * 0.14, cos(uTime * 0.7) * 0.10);
    float radialSpread = sqrt(p.x * p.x + p.y * p.y * 0.22 + 0.015);
    float pinch = p.x / (abs(p.y) + 0.16);
    float angle = atan(p.y + 0.0001, p.x * 1.35 + 0.00002);

    float fineBrush = (hash12(float2(floor(uv.y * 560.0), floor(uv.x * 20.0))) - 0.5) * 0.07;
    float2 lightDir = normalize(float2(0.42 + tilt.x * 1.25, -0.52 + tilt.y * 1.15));
    float sweep = exp(-pow(dot(p, lightDir) * 3.0 - tilt.x * 0.65, 2.0));

    float lambda = angle / 6.2831853 + pinch * 0.065 + dot(p, tilt * 1.05) + radialSpread * 0.12 + fineBrush * 0.4;
    half3 foil = spectral(lambda) * 0.65 + spectral(lambda + 0.07) * 0.35;

    float hourglass = exp(-abs(p.x) / (abs(p.y) * 0.85 + 0.12));
    float coneMask = clamp(0.20 + 0.75 * hourglass + sweep * 0.45, 0.0, 1.15);

    half3 chromeBase = half3(0.46, 0.48, 0.52) + half3(fineBrush) + half3(sweep * 0.16);
    half3 darkBase = half3(0.065, 0.072, 0.09) + half3(fineBrush * 0.35) + half3(sweep * 0.12);
    half3 base = mix(chromeBase, darkBase, half(uDarkMode));

    float strength = mix(0.54, 0.46, uDarkMode) * coneMask * (0.40 + 0.60 * sweep + length(tilt) * 0.30);
    half3 col = mix(base, base * 0.45 + foil * mix(0.75, 0.92, uDarkMode), half(clamp(strength, 0.0, 0.76)));
    col += half3(0.92, 0.96, 1.0) * half(sweep * mix(0.14, 0.12, uDarkMode));
    return half4(clamp(col, half3(0.0), half3(0.92)), 1.0);
}
"""

@Composable
private fun HoloFoilBackdrop(
    isDarkVariant: Boolean,
    tiltX: Float,
    tiltY: Float,
    modifier: Modifier = Modifier,
) {
    val infinite = rememberInfiniteTransition(label = "holo")
    val phase by infinite.animateFloat(
        initialValue = 0f,
        targetValue = 6.283185f,
        animationSpec = infiniteRepeatable(tween(6500, easing = LinearEasing), RepeatMode.Restart),
        label = "phase",
    )

    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
        HoloAgslCanvas(isDarkVariant, tiltX, tiltY, phase, modifier)
    } else {
        Canvas(modifier = modifier) {
            val baseColors = if (isDarkVariant) {
                listOf(Color(0xFF0D0F16), Color(0xFF1A1F2E), Color(0xFF0B0D12))
            } else {
                listOf(Color(0xFF7B818E), Color(0xFF9CA3B2), Color(0xFF696F7C))
            }
            drawRect(
                brush = Brush.linearGradient(
                    colors = baseColors,
                    start = Offset(0f, 0f),
                    end = Offset(size.width, size.height),
                )
            )
            val cx = size.width * (0.5f + tiltX * 0.25f + sin(phase) * 0.08f)
            val cy = size.height * (0.5f + tiltY * 0.22f + cos(phase) * 0.06f)
            drawCircle(
                brush = Brush.radialGradient(
                    colors = listOf(
                        Color(0x66A5F3FC),
                        Color(0x44F0ABFC),
                        Color(0x33FDE047),
                        Color.Transparent,
                    ),
                    center = Offset(cx, cy),
                    radius = size.maxDimension * 0.72f,
                ),
                radius = size.maxDimension * 0.72f,
                center = Offset(cx, cy),
            )
        }
    }
}

@RequiresApi(Build.VERSION_CODES.TIRAMISU)
@Composable
private fun HoloAgslCanvas(
    isDarkVariant: Boolean,
    tiltX: Float,
    tiltY: Float,
    phase: Float,
    modifier: Modifier,
) {
    val shader = remember { RuntimeShader(HOLO_AGSL) }
    val brush = remember(shader) { ShaderBrush(shader) }
    Canvas(modifier = modifier) {
        shader.setFloatUniform("uRes", size.width, size.height)
        shader.setFloatUniform("uTilt", tiltX, tiltY)
        shader.setFloatUniform("uTime", phase)
        shader.setFloatUniform("uDarkMode", if (isDarkVariant) 1f else 0f)
        drawRect(brush = brush)
    }
}

@Composable
fun BrexMemberIdCard(
    identity: MemberIdentity,
    spaceName: String,
    spaceHex: String,
    shieldEnabled: Boolean,
    aiEnabled: Boolean,
    preview: Boolean = false,
    cardWidth: Dp = 276.dp,
    onVariantChange: ((String) -> Unit)? = null,
    showControls: Boolean = true,
) {
    val context = LocalContext.current
    val density = LocalDensity.current.density
    var flipped by remember { mutableStateOf(false) }
    var variant by remember(identity.cardVariant) {
        mutableStateOf(identity.cardVariant.ifBlank { "chrome" })
    }
    var dragTiltX by remember { mutableStateOf(0f) }
    var dragTiltY by remember { mutableStateOf(0f) }

    val flipRot by animateFloatAsState(
        targetValue = if (flipped) 180f else 0f,
        animationSpec = spring(dampingRatio = 0.76f, stiffness = 260f),
        label = "flipRot",
    )
    val animTiltX by animateFloatAsState(targetValue = dragTiltX, label = "tx")
    val animTiltY by animateFloatAsState(targetValue = dragTiltY, label = "ty")

    val cleanName = identity.firstName.trim().ifBlank { "Explorer" }
    val cleanAge = identity.age.trim().takeIf { it.isNotEmpty() }?.let { "$it yrs" } ?: "—"
    val cleanRole = identity.role.trim().ifBlank { "Creator" }
    val handle = cleanName.lowercase().replace(Regex("[^a-z0-9]+"), "").take(14).ifBlank { "explorer" }
    val num = identity.memberIdNumber.ifBlank { "020037" }.padStart(6, '0')
    val serial = "BS-$num"
    val initials = cleanName.split(Regex("\\s+")).filter { it.isNotBlank() }.take(2)
        .joinToString("") { it.first().uppercaseChar().toString() }.ifBlank { "B" }

    val isDarkVariant = variant == "obsidian"
    val inkPrimary = if (isDarkVariant) Color(0xFFF8FAFC) else Color(0xFFFFFFFF)
    val inkMuted = if (isDarkVariant) Color(0xB8CBD5E1) else Color(0xCCFFFFFF)
    val hairline = if (isDarkVariant) Color(0x3894A3B8) else Color(0x45FFFFFF)
    val spaceDotColor = Color(OkLabColor.parseArgb(spaceHex))

    val cardHeight = cardWidth * 1.48f

    Column(
        horizontalAlignment = Alignment.CenterHorizontally,
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        Box(
            modifier = Modifier
                .width(cardWidth)
                .height(cardHeight)
                .pointerInput(Unit) {
                    detectDragGestures(
                        onDragEnd = { dragTiltX = 0f; dragTiltY = 0f },
                        onDragCancel = { dragTiltX = 0f; dragTiltY = 0f },
                        onDrag = { change, dragAmount ->
                            change.consume()
                            dragTiltY = (dragTiltY + dragAmount.x * 0.015f).coerceIn(-0.9f, 0.9f)
                            dragTiltX = (dragTiltX - dragAmount.y * 0.015f).coerceIn(-0.9f, 0.9f)
                        },
                    )
                }
                .graphicsLayer {
                    rotationX = animTiltX * 14f
                    rotationY = flipRot + animTiltY * 16f
                    cameraDistance = 14f * density
                }
                .clip(RoundedCornerShape(22.dp))
                .border(1.2.dp, hairline, RoundedCornerShape(22.dp))
                .clickable { flipped = !flipped },
        ) {
            HoloFoilBackdrop(
                isDarkVariant = isDarkVariant,
                tiltX = animTiltY,
                tiltY = animTiltX,
                modifier = Modifier.fillMaxSize(),
            )

            // Back side needs horizontal flip correction once rotationY > 90
            val showingBack = flipRot > 90f
            if (!showingBack) {
                // FRONT FACE
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                    horizontalAlignment = Alignment.CenterHorizontally,
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text("IDENTITY CARD", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.6.sp, color = inkMuted)
                        Text(if (preview) "DRAFT · V1.0.39" else "V1.0.39", fontSize = 9.5.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = inkMuted)
                    }

                    Spacer(Modifier.height(14.dp))

                    // Metaball silhouette badge + Monogram circular seal
                    Box(
                        contentAlignment = Alignment.Center,
                        modifier = Modifier.size(84.dp),
                    ) {
                        Canvas(modifier = Modifier.size(width = 160.dp, height = 46.dp)) {
                            val p = Path().apply {
                                moveTo(0f, size.height * 0.5f)
                                cubicTo(size.width * 0.2f, 0f, size.width * 0.35f, size.height, size.width * 0.5f, size.height * 0.5f)
                                cubicTo(size.width * 0.65f, 0f, size.width * 0.8f, size.height, size.width, size.height * 0.5f)
                                cubicTo(size.width * 0.8f, size.height * 0.9f, size.width * 0.65f, size.height * 0.1f, size.width * 0.5f, size.height * 0.5f)
                                close()
                            }
                            drawPath(p, color = Color(0x28FFFFFF), style = Fill)
                        }
                        Box(
                            contentAlignment = Alignment.Center,
                            modifier = Modifier
                                .size(68.dp)
                                .clip(CircleShape)
                                .background(Color(0x2E0B1020))
                                .border(1.5.dp, Color(0x70FFFFFF), CircleShape),
                        ) {
                            Text(
                                text = initials,
                                fontSize = 24.sp,
                                fontWeight = FontWeight.ExtraBold,
                                color = inkPrimary,
                            )
                        }
                    }

                    Spacer(Modifier.height(10.dp))

                    Text(
                        text = cleanName,
                        fontSize = 22.sp,
                        fontWeight = FontWeight.ExtraBold,
                        letterSpacing = (-0.4).sp,
                        color = inkPrimary,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis,
                    )

                    Spacer(Modifier.height(14.dp))

                    // Etched Hairline Table: Role / Age / Space
                    Surface(
                        color = Color(0x1E000000),
                        shape = RoundedCornerShape(12.dp),
                        border = BorderStroke(0.8.dp, hairline),
                        modifier = Modifier.fillMaxWidth(),
                    ) {
                        Column(modifier = Modifier.padding(horizontal = 12.dp, vertical = 10.dp)) {
                            IdMetaRow("Role", cleanRole, inkMuted, inkPrimary)
                            Box(Modifier.fillMaxWidth().padding(vertical = 6.dp).height(0.7.dp).background(hairline))
                            IdMetaRow("Age", cleanAge, inkMuted, inkPrimary)
                            Box(Modifier.fillMaxWidth().padding(vertical = 6.dp).height(0.7.dp).background(hairline))
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.SpaceBetween,
                                verticalAlignment = Alignment.CenterVertically,
                            ) {
                                Text("Space", fontSize = 11.5.sp, color = inkMuted)
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                                    Box(Modifier.size(8.dp).clip(CircleShape).background(spaceDotColor))
                                    Text(spaceName, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = inkPrimary)
                                }
                            }
                        }
                    }

                    Spacer(Modifier.weight(1f))

                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        Column {
                            Text("BREXSEARCH", fontSize = 10.5.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.2.sp, color = inkPrimary)
                            Text("ANDROID SHELL", fontSize = 9.sp, letterSpacing = 1.0.sp, color = inkMuted)
                        }
                        Column(horizontalAlignment = Alignment.End) {
                            Text(if (preview) "DRAFT PASS" else "VERIFIED", fontSize = 10.sp, fontWeight = FontWeight.Bold, color = inkPrimary)
                            Text(serial, fontSize = 9.5.sp, fontFamily = FontFamily.Monospace, color = inkMuted)
                        }
                    }
                }
            } else {
                // BACK FACE (mirrored so text reads cleanly at 180 deg)
                Column(
                    modifier = Modifier
                        .fillMaxSize()
                        .graphicsLayer { rotationY = 180f }
                        .padding(horizontal = 18.dp, vertical = 16.dp),
                    horizontalAlignment = Alignment.Start,
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                    ) {
                        Text("PASS", fontSize = 10.sp, fontWeight = FontWeight.Bold, letterSpacing = 1.8.sp, color = inkMuted)
                        Text("#$num", fontSize = 10.sp, fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Bold, color = inkPrimary)
                    }

                    Spacer(Modifier.height(14.dp))

                    Text("@$handle", fontSize = 20.sp, fontWeight = FontWeight.ExtraBold, color = inkPrimary)
                    Spacer(Modifier.height(10.dp))

                    // Metallic Mag Strip
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(26.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(
                                Brush.horizontalGradient(
                                    listOf(Color(0xAA0B0E14), Color(0x88334155), Color(0xAA0B0E14))
                                )
                            )
                            .border(0.7.dp, hairline, RoundedCornerShape(6.dp)),
                    )

                    Spacer(Modifier.height(18.dp))

                    // Dot matrix + Capability Badges
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column(verticalArrangement = Arrangement.spacedBy(3.dp)) {
                            for (r in 0 until 4) {
                                Row(horizontalArrangement = Arrangement.spacedBy(3.dp)) {
                                    for (c in 0 until 6) {
                                        val on = ((r * 6 + c + cleanName.length) % 3) == 0
                                        Box(
                                            modifier = Modifier
                                                .size(7.dp)
                                                .clip(RoundedCornerShape(2.dp))
                                                .background(if (on) Color(0xDDFFFFFF) else Color(0x28FFFFFF))
                                        )
                                    }
                                }
                            }
                        }

                        Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                            StampPill("ROLE: ${cleanRole.uppercase()}", hairline, inkPrimary)
                            StampPill("SHIELD: ${if (shieldEnabled) "ACTIVE" else "PAUSED"}", hairline, inkPrimary)
                            StampPill("AI: ${if (aiEnabled) "ENABLED" else "OFF"}", hairline, inkPrimary)
                        }
                    }

                    Spacer(Modifier.weight(1f))

                    // Barcode + Footer
                    Row(
                        modifier = Modifier.fillMaxWidth().height(26.dp),
                        horizontalArrangement = Arrangement.spacedBy(2.5.dp),
                        verticalAlignment = Alignment.Bottom,
                    ) {
                        val widths = listOf(3, 1, 2, 1, 3, 2, 1, 1, 2, 3, 1, 2, 1, 2, 1, 3, 2, 1, 2, 1)
                        widths.forEach { w ->
                            Box(
                                modifier = Modifier
                                    .width((w * 2.2).dp)
                                    .height(22.dp)
                                    .background(Color(0xCCFFFFFF))
                            )
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text(
                        "BREXSEARCH v1.0.39 · VERIFIED",
                        fontSize = 9.sp,
                        letterSpacing = 1.4.sp,
                        fontWeight = FontWeight.Bold,
                        color = inkMuted,
                    )
                }
            }
        }

        if (showControls) {
            Row(
                horizontalArrangement = Arrangement.spacedBy(8.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = if (!isDarkVariant) Color(0x33FFFFFF) else Color(0x18FFFFFF),
                    contentColor = Color.White,
                    border = BorderStroke(1.dp, Color(0x30FFFFFF)),
                    modifier = Modifier.clickable {
                        variant = "chrome"
                        onVariantChange?.invoke("chrome")
                    },
                ) {
                    Text(
                        "Holo Chrome",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                }

                Surface(
                    shape = RoundedCornerShape(999.dp),
                    color = if (isDarkVariant) Color(0x33FFFFFF) else Color(0x18FFFFFF),
                    contentColor = Color.White,
                    border = BorderStroke(1.dp, Color(0x30FFFFFF)),
                    modifier = Modifier.clickable {
                        variant = "obsidian"
                        onVariantChange?.invoke("obsidian")
                    },
                ) {
                    Text(
                        "Holo Dark",
                        fontSize = 11.5.sp,
                        fontWeight = FontWeight.SemiBold,
                        color = Color.White,
                        modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                    )
                }

                OutlinedButton(
                    onClick = { flipped = !flipped },
                    shape = RoundedCornerShape(999.dp),
                    border = BorderStroke(1.dp, Color(0x40FFFFFF)),
                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color.White),
                ) {
                    Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("Flip", fontSize = 11.5.sp)
                }

                Button(
                    onClick = {
                        shareMemberCardBitmap(
                            context = context,
                            identity = identity.copy(cardVariant = variant),
                            spaceName = spaceName,
                            spaceHex = spaceHex,
                        )
                    },
                    shape = RoundedCornerShape(999.dp),
                ) {
                    Icon(Icons.Rounded.Share, contentDescription = null, modifier = Modifier.size(15.dp))
                    Spacer(Modifier.width(5.dp))
                    Text("Share", fontSize = 11.5.sp)
                }
            }
        }
    }
}

@Composable
private fun IdMetaRow(label: String, value: String, muted: Color, primary: Color) {
    Row(
        modifier = Modifier.fillMaxWidth(),
        horizontalArrangement = Arrangement.SpaceBetween,
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Text(label, fontSize = 11.5.sp, color = muted)
        Text(value, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, color = primary)
    }
}

@Composable
private fun StampPill(text: String, border: Color, ink: Color) {
    Surface(
        color = Color(0x28000000),
        shape = RoundedCornerShape(6.dp),
        border = BorderStroke(0.7.dp, border),
    ) {
        Text(
            text = text,
            fontSize = 9.5.sp,
            fontFamily = FontFamily.Monospace,
            fontWeight = FontWeight.SemiBold,
            color = ink,
            modifier = Modifier.padding(horizontal = 7.dp, vertical = 3.dp),
        )
    }
}

private fun shareMemberCardBitmap(
    context: Context,
    identity: MemberIdentity,
    spaceName: String,
    spaceHex: String,
) {
    runCatching {
        val w = 720
        val h = 1060
        val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
        val c = AndroidCanvas(bmp)
        val dark = identity.cardVariant == "obsidian"
        val bgPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            shader = LinearGradient(
                0f, 0f, w.toFloat(), h.toFloat(),
                if (dark) intArrayOf(0xFF0A0C12.toInt(), 0xFF1F273B.toInt(), 0xFF090A0F.toInt())
                else intArrayOf(0xFF7B818E.toInt(), 0xFFB8C0CE.toInt(), 0xFF6B7280.toInt()),
                floatArrayOf(0f, 0.5f, 1f),
                Shader.TileMode.CLAMP,
            )
        }
        c.drawRoundRect(RectF(0f, 0f, w.toFloat(), h.toFloat()), 48f, 48f, bgPaint)

        val titlePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = AndroidColor.WHITE
            textSize = 24f
            typeface = Typeface.DEFAULT_BOLD
            letterSpacing = 0.14f
        }
        c.drawText("BREXSEARCH IDENTITY CARD", 48f, 76f, titlePaint)
        c.drawText("V1.0.39", 560f, 76f, titlePaint)

        val name = identity.firstName.ifBlank { "Explorer" }
        val namePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = AndroidColor.WHITE
            textSize = 60f
            typeface = Typeface.DEFAULT_BOLD
            textAlign = Paint.Align.CENTER
        }
        c.drawText(name, w / 2f, 440f, namePaint)

        val rowPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            color = AndroidColor.argb(230, 255, 255, 255)
            textSize = 32f
        }
        c.drawText("Role: ${identity.role}", 80f, 560f, rowPaint)
        c.drawText("Age: ${identity.age} yrs", 80f, 625f, rowPaint)
        c.drawText("Space: $spaceName ($spaceHex)", 80f, 690f, rowPaint)
        c.drawText("Serial: BS-${identity.memberIdNumber.padStart(6, '0')}", 80f, 960f, titlePaint)

        val outFile = File(context.cacheDir, "brexsearch_id_pass.png")
        FileOutputStream(outFile).use { bmp.compress(Bitmap.CompressFormat.PNG, 100, it) }
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", outFile)
        val shareIntent = Intent(Intent.ACTION_SEND).apply {
            type = "image/png"
            putExtra(Intent.EXTRA_STREAM, uri)
            putExtra(Intent.EXTRA_TEXT, "My BrexSearch Android Member ID Pass (${identity.role})")
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)
        }
        context.startActivity(Intent.createChooser(shareIntent, "Share BrexSearch Member ID").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
    }
}
