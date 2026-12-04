package com.brexther.brexsearch.ui.components

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.runtime.Composable
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.unit.dp
import com.brexther.brexsearch.model.HomeTheme
import kotlin.math.PI
import kotlin.math.cos
import kotlin.math.min
import kotlin.math.sin

private data class StippleDot(
    val xNorm: Float,
    val yNorm: Float,
    val radiusDp: Float,
    val color: Color,
    val alpha: Float,
)

private class Mulberry32(seed: UInt) {
    private var a: UInt = seed
    fun nextFloat(): Float {
        a += 0x6D2B79F5u
        var t = (a xor (a shr 15)) * (1u or a)
        t = (t + (t xor (t shr 7)) * (61u or t)) xor t
        return ((t xor (t shr 14)).toDouble() / 4294967296.0).toFloat()
    }
}

private fun generateBandDots(
    rng: Mulberry32,
    cxNorm: Float,
    cyNorm: Float,
    rInner: Float,
    rOuter: Float,
    count: Int,
    palette: List<Pair<Color, Int>>,
    sizeMin: Float,
    sizeMax: Float,
    startAngle: Float,
    endAngle: Float,
): List<StippleDot> {
    val totalWeight = palette.sumOf { it.second }.toFloat()
    val span = endAngle - startAngle
    val list = ArrayList<StippleDot>(count)
    for (i in 0 until count) {
        val t = rng.nextFloat()
        val shaped = 0.5f + 0.5f * sin((t - 0.5f) * PI.toFloat() * 1.05f)
        val radius = rInner + shaped * (rOuter - rInner)
        val ang = startAngle + rng.nextFloat() * span
        val dx = cos(ang) * radius
        val dy = sin(ang) * radius

        var pick = rng.nextFloat() * totalWeight
        var chosen = palette.first().first
        for ((c, w) in palette) {
            pick -= w
            if (pick <= 0f) {
                chosen = c
                break
            }
        }
        list += StippleDot(
            xNorm = cxNorm + dx,
            yNorm = cyNorm + dy,
            radiusDp = sizeMin + rng.nextFloat() * (sizeMax - sizeMin),
            color = chosen,
            alpha = 0.36f + rng.nextFloat() * 0.58f,
        )
    }
    return list
}

private fun buildWallpaperDots(theme: HomeTheme): List<StippleDot> {
    return when (theme) {
        HomeTheme.ORBITAL_ZENITH -> {
            val rng = Mulberry32(108881u)
            val outer = generateBandDots(
                rng, 0.5f, 0.41f, 0.36f, 0.52f, 1800,
                listOf(
                    Color(0xFF1E3552) to 5,
                    Color(0xFF425870) to 3,
                    Color(0xFFB4532A) to 1,
                    Color(0xFF0F172A) to 2,
                ),
                0.7f, 1.85f, 0f, (PI * 2).toFloat(),
            )
            val core = generateBandDots(
                rng, 0.5f, 0.41f, 0f, 0.12f, 750,
                listOf(
                    Color(0xFF1E293B) to 5,
                    Color(0xFF475569) to 3,
                    Color(0xFF94A3B8) to 2,
                ),
                0.6f, 1.55f, 0f, (PI * 2).toFloat(),
            )
            outer + core
        }
        HomeTheme.ORBITAL_ECLIPSE -> {
            val rng = Mulberry32(108882u)
            val vermilion = generateBandDots(
                rng, -0.18f, 0.50f, 0.42f, 0.78f, 2200,
                listOf(
                    Color(0xFFB83E25) to 5,
                    Color(0xFF7C2516) to 4,
                    Color(0xFFE06444) to 2,
                    Color(0xFFD6D3CD) to 1,
                ),
                0.7f, 1.9f, -1.05f, 1.05f,
            )
            val sage = generateBandDots(
                rng, -0.18f, 0.50f, 0.79f, 0.96f, 1200,
                listOf(
                    Color(0xFF9CA3AF) to 4,
                    Color(0xFF6B7280) to 4,
                    Color(0xFFE5E7EB) to 2,
                    Color(0xFFD9482B) to 1,
                ),
                0.6f, 1.65f, -1.0f, 1.0f,
            )
            vermilion + sage
        }
        HomeTheme.ORBITAL_TERRACOTTA -> {
            val rng = Mulberry32(108883u)
            generateBandDots(
                rng, -0.22f, 0.50f, 0.56f, 0.94f, 2400,
                listOf(
                    Color(0xFF9C3627) to 5,
                    Color(0xFFBE6A48) to 3,
                    Color(0xFF782218) to 3,
                ),
                0.7f, 1.95f, -0.95f, 0.95f,
            )
        }
        HomeTheme.ORBITAL_LUNAR -> {
            val rng = Mulberry32(108884u)
            val inner = generateBandDots(
                rng, -0.24f, 0.50f, 0.48f, 0.58f, 1000,
                listOf(
                    Color(0xFF94A3B8) to 5,
                    Color(0xFF64748B) to 3,
                    Color(0xFFEF4444) to 1,
                ),
                0.6f, 1.65f, -1.0f, 1.0f,
            )
            val outer = generateBandDots(
                rng, -0.24f, 0.50f, 0.72f, 0.96f, 1800,
                listOf(
                    Color(0xFFCBD5E1) to 4,
                    Color(0xFF64748B) to 5,
                    Color(0xFFDC2626) to 1,
                ),
                0.65f, 1.8f, -0.95f, 0.95f,
            )
            inner + outer
        }
        HomeTheme.HORIZON_BLUE -> {
            val rng = Mulberry32(108885u)
            generateBandDots(
                rng, 0.5f, 0.35f, 0.1f, 0.95f, 480,
                listOf(
                    Color(0xFF93C5FD) to 4,
                    Color(0xFFFFFFFF) to 3,
                    Color(0xFF38BDF8) to 3,
                ),
                0.5f, 1.5f, 0f, (PI * 2).toFloat(),
            )
        }
        HomeTheme.MIDNIGHT_VIOLET -> {
            val rng = Mulberry32(108886u)
            generateBandDots(
                rng, 0.65f, 0.40f, 0.1f, 0.95f, 520,
                listOf(
                    Color(0xFFC4B5FD) to 4,
                    Color(0xFFF0ABFC) to 2,
                    Color(0xFFFFFFFF) to 3,
                ),
                0.55f, 1.55f, 0f, (PI * 2).toFloat(),
            )
        }
    }
}

@Composable
fun OrbitalWallpaper(
    theme: HomeTheme,
    modifier: Modifier = Modifier,
) {
    val dots = remember(theme) { buildWallpaperDots(theme) }

    Canvas(modifier = modifier.fillMaxSize()) {
        val w = size.width
        val h = size.height
        val minDim = min(w, h)
        val maxDim = maxOf(w, h)

        when (theme) {
            HomeTheme.ORBITAL_ZENITH -> {
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFFF3F1EA), Color(0xFFE6E2D8)),
                        center = Offset(w * 0.5f, h * 0.44f),
                        radius = maxDim * 0.85f,
                    )
                )
                val cx = w * 0.5f
                val cy = h * 0.41f
                val gStart = minDim * 0.14f
                val gEnd = minDim * 0.355f
                val rings = 34
                for (i in 0..rings) {
                    val r = gStart + (i / rings.toFloat()) * (gEnd - gStart)
                    drawCircle(
                        color = if (i == rings) Color(0x6B0F172A) else Color(0x361E293B),
                        radius = r,
                        center = Offset(cx, cy),
                        style = Stroke(width = if (i == rings) 1.6f else 1f),
                    )
                }
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(d.xNorm * minDim + (w - minDim) * 0.5f, d.yNorm * minDim + (h - minDim) * 0.35f),
                    )
                }
            }

            HomeTheme.ORBITAL_ECLIPSE -> {
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF1A1112), Color(0xFF0B0C10), Color(0xFF07080B)),
                        center = Offset(w * 0.18f, h * 0.5f),
                        radius = maxDim * 0.95f,
                    )
                )
                val cx = -w * 0.18f
                val cy = h * 0.50f
                for (i in 0 until 22) {
                    val r = maxDim * (0.28f + i * 0.032f)
                    drawCircle(
                        color = Color(0x0DFFFFFF),
                        radius = r,
                        center = Offset(cx, cy),
                        style = Stroke(width = 1.1f),
                    )
                }
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(
                            cx + (d.xNorm + 0.18f) * maxDim,
                            cy + (d.yNorm - 0.50f) * maxDim,
                        ),
                    )
                }
                val arcR = maxDim * 0.78f
                val p1 = Offset(cx + cos(-0.24f) * arcR, cy + sin(-0.24f) * arcR)
                val r1 = minDim * 0.030f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Color.White, Color(0xFFE2DFD8), Color(0xFF5B5852)),
                        center = Offset(p1.x - r1 * 0.3f, p1.y - r1 * 0.3f),
                        radius = r1,
                    ),
                    radius = r1,
                    center = p1,
                )
                val p2 = Offset(cx + cos(0.42f) * (arcR * 0.96f), cy + sin(0.42f) * (arcR * 0.96f))
                val r2 = minDim * 0.044f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Color(0xFFF8FAFC), Color(0xFFD8D5CE), Color(0xFF3F434A)),
                        center = Offset(p2.x - r2 * 0.3f, p2.y - r2 * 0.3f),
                        radius = r2,
                    ),
                    radius = r2,
                    center = p2,
                )
                val p3 = Offset(cx + cos(-0.38f) * (arcR * 1.12f), cy + sin(-0.38f) * (arcR * 1.12f))
                val r3 = minDim * 0.020f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Color(0xFFFB923C), Color(0xFFCB4529), Color(0xFF45130A)),
                        center = Offset(p3.x - r3 * 0.3f, p3.y - r3 * 0.3f),
                        radius = r3,
                    ),
                    radius = r3,
                    center = p3,
                )
            }

            HomeTheme.ORBITAL_TERRACOTTA -> {
                drawRect(
                    brush = Brush.linearGradient(
                        colors = listOf(Color(0xFFEFE8DC), Color(0xFFE5DAC9)),
                        start = Offset.Zero,
                        end = Offset(w, h),
                    )
                )
                val cx = -w * 0.22f
                val cy = h * 0.50f
                for (i in 0 until 18) {
                    drawCircle(
                        color = Color(0x42784A38),
                        radius = maxDim * (0.40f + i * 0.008f),
                        center = Offset(cx, cy),
                        style = Stroke(width = 1.1f),
                    )
                }
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(
                            cx + (d.xNorm + 0.22f) * maxDim,
                            cy + (d.yNorm - 0.50f) * maxDim,
                        ),
                    )
                }
                val sp = Offset(cx + maxDim * 0.62f, cy - minDim * 0.06f)
                val sr = minDim * 0.14f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Color(0xFFB94635), Color(0xFF9E3425), Color(0xFF5B1810)),
                        center = Offset(sp.x - sr * 0.32f, sp.y - sr * 0.32f),
                        radius = sr,
                    ),
                    radius = sr,
                    center = sp,
                )
                drawRect(
                    color = Color(0x3618181B),
                    topLeft = Offset(10f, 10f),
                    size = Size(w - 20f, h - 20f),
                    style = Stroke(width = 2f),
                )
            }

            HomeTheme.ORBITAL_LUNAR -> {
                drawRect(Color(0xFF07090D))
                val cx = -w * 0.24f
                val cy = h * 0.50f
                drawCircle(
                    color = Color(0xFF111621),
                    radius = maxDim * 0.44f,
                    center = Offset(cx, cy),
                )
                for (i in 0 until 20) {
                    drawCircle(
                        color = Color(0x1C94A3B8),
                        radius = maxDim * (0.18f + i * 0.012f),
                        center = Offset(cx, cy),
                        style = Stroke(width = 1.1f),
                    )
                }
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(
                            cx + (d.xNorm + 0.24f) * maxDim,
                            cy + (d.yNorm - 0.50f) * maxDim,
                        ),
                    )
                }
                val rSp = Offset(cx + maxDim * 0.72f, cy + minDim * 0.05f)
                val rR = minDim * 0.036f
                drawCircle(
                    brush = Brush.radialGradient(
                        listOf(Color(0xFFF87171), Color(0xFFCF3A24), Color(0xFF5B130A)),
                        center = Offset(rSp.x - rR * 0.3f, rSp.y - rR * 0.3f),
                        radius = rR,
                    ),
                    radius = rR,
                    center = rSp,
                )
            }

            HomeTheme.HORIZON_BLUE -> {
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF1E3A8A), Color(0xFF0F172A), Color(0xFF060913)),
                        center = Offset(w * 0.5f, h * 0.32f),
                        radius = maxDim * 0.9f,
                    )
                )
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha * 0.65f),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(d.xNorm * w, d.yNorm * h),
                    )
                }
            }

            HomeTheme.MIDNIGHT_VIOLET -> {
                drawRect(
                    brush = Brush.radialGradient(
                        colors = listOf(Color(0xFF3B1D6E), Color(0xFF160E2B), Color(0xFF080612)),
                        center = Offset(w * 0.5f, h * 0.34f),
                        radius = maxDim * 0.9f,
                    )
                )
                dots.forEach { d ->
                    drawCircle(
                        color = d.color.copy(alpha = d.alpha * 0.7f),
                        radius = d.radiusDp.dp.toPx(),
                        center = Offset(d.xNorm * w, d.yNorm * h),
                    )
                }
            }
        }
    }
}
