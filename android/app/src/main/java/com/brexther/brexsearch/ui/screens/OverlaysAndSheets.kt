package com.brexther.brexsearch.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.automirrored.rounded.Undo
import androidx.compose.material.icons.automirrored.rounded.VolumeOff
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Bedtime
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DeleteSweep
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.PushPin
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.ViewColumn
import androidx.compose.material3.Button
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.FilterChip
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Surface
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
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
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import com.brexther.brexsearch.core.OkLabColor
import com.brexther.brexsearch.core.OmniboxSuggestion
import com.brexther.brexsearch.core.SuggestionKind
import com.brexther.brexsearch.core.UrlClassifier
import com.brexther.brexsearch.model.AiMessage
import com.brexther.brexsearch.model.AiProviderKind
import com.brexther.brexsearch.model.AppSettings
import com.brexther.brexsearch.model.BlockedEvent
import com.brexther.brexsearch.model.BrowserSpace
import com.brexther.brexsearch.model.BrowserTab
import com.brexther.brexsearch.model.ManagementSection
import com.brexther.brexsearch.model.ShieldLevel
import com.brexther.brexsearch.viewmodel.ReaderDocument

@Composable
fun OmniboxOverlay(
    initialText: String,
    isSplitTarget: Boolean,
    buildSuggestions: (String) -> List<OmniboxSuggestion>,
    onQueryChange: (String) -> Unit,
    onSubmit: (String) -> Unit,
    onDismiss: () -> Unit,
) {
    var text by remember(initialText) { mutableStateOf(initialText) }
    val focusRequester = remember { FocusRequester() }
    val suggestions = remember(text, buildSuggestions) { buildSuggestions(text) }
    val autotypeHit = suggestions.firstOrNull { it.kind == SuggestionKind.AUTOTYPE_SITE }

    LaunchedEffect(Unit) {
        runCatching { focusRequester.requestFocus() }
    }

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        Surface(
            modifier = Modifier.fillMaxSize(),
            color = MaterialTheme.colorScheme.background.copy(alpha = 0.96f),
            contentColor = MaterialTheme.colorScheme.onBackground,
        ) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .imePadding()
                    .padding(horizontal = 16.dp, vertical = 12.dp),
                verticalArrangement = Arrangement.spacedBy(10.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp),
                ) {
                    OutlinedTextField(
                        value = text,
                        onValueChange = {
                            text = it
                            onQueryChange(it)
                        },
                        placeholder = {
                            Text(if (isSplitTarget) "Search or URL for Split Pane…" else "Search web, type URL or /command…")
                        },
                        leadingIcon = { Icon(Icons.Rounded.Search, null) },
                        trailingIcon = {
                            if (text.isNotEmpty()) {
                                IconButton(onClick = { text = ""; onQueryChange("") }) {
                                    Icon(Icons.Rounded.Close, null)
                                }
                            }
                        },
                        singleLine = true,
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                        keyboardActions = KeyboardActions(onGo = { onSubmit(text) }),
                        shape = RoundedCornerShape(18.dp),
                        modifier = Modifier.weight(1f).focusRequester(focusRequester),
                    )
                    TextButton(onClick = onDismiss) { Text("Cancel") }
                }

                if (autotypeHit != null) {
                    Surface(
                        color = MaterialTheme.colorScheme.primary.copy(alpha = 0.16f),
                        contentColor = MaterialTheme.colorScheme.primary,
                        shape = RoundedCornerShape(12.dp),
                        modifier = Modifier.fillMaxWidth().clickable {
                            text = autotypeHit.title
                            onQueryChange(autotypeHit.title)
                        },
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 9.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text("Autotype → ${autotypeHit.title}", fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                            Text("Tap to fill", fontSize = 11.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                    }
                }

                // Quick slash command pills
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    listOf("/shield", "/manage", "/ai", "/id", "/split").forEach { cmd ->
                        FilterChip(
                            selected = text.startsWith(cmd),
                            onClick = { onSubmit(cmd) },
                            label = { Text(cmd, fontSize = 11.5.sp, fontFamily = FontFamily.Monospace) },
                        )
                    }
                }

                LazyColumn(
                    modifier = Modifier.weight(1f),
                    verticalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    items(suggestions, key = { it.id }) { sug ->
                        val icon = when (sug.kind) {
                            SuggestionKind.COMMAND -> Icons.Rounded.Terminal
                            SuggestionKind.BOOKMARK -> Icons.Rounded.Bookmark
                            SuggestionKind.HISTORY -> Icons.Rounded.History
                            else -> Icons.Rounded.Search
                        }
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.55f),
                            contentColor = MaterialTheme.colorScheme.onSurface,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier
                                .fillMaxWidth()
                                .clickable { onSubmit(sug.actionTarget) },
                        ) {
                            Row(
                                modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(12.dp),
                            ) {
                                Icon(icon, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                                Column(modifier = Modifier.weight(1f)) {
                                    Text(sug.title, fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    Text(sug.subtitle, fontSize = 11.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                }
                            }
                        }
                    }
                }
            }
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun TabsSwitcherSheet(
    spaces: List<BrowserSpace>,
    activeSpace: BrowserSpace,
    tabs: List<BrowserTab>,
    activeTabId: String,
    canReopenClosed: Boolean,
    onDismiss: () -> Unit,
    onSelectSpace: (String) -> Unit,
    onSelectTab: (String) -> Unit,
    onNewTab: (Boolean) -> Unit,
    onCloseTab: (String) -> Unit,
    onPinTab: (String) -> Unit,
    onMuteTab: (String) -> Unit,
    onSleepIdleTabs: () -> Unit,
    onReopenClosed: () -> Unit,
    onOpenColorStudio: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 6.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Spaces & Tabs (${tabs.size})", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                    if (canReopenClosed) {
                        IconButton(onClick = onReopenClosed) {
                            Icon(Icons.AutoMirrored.Rounded.Undo, contentDescription = "Reopen closed tab")
                        }
                    }
                    IconButton(onClick = onSleepIdleTabs) {
                        Icon(Icons.Rounded.Bedtime, contentDescription = "Sleep idle tabs")
                    }
                    IconButton(onClick = onOpenColorStudio) {
                        Text("🎨", fontSize = 16.sp)
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                spaces.forEach { sp ->
                    val selected = sp.id == activeSpace.id
                    FilterChip(
                        selected = selected,
                        onClick = { onSelectSpace(sp.id) },
                        label = { Text("${sp.emoji} ${sp.name}") },
                    )
                }
            }

            LazyColumn(
                modifier = Modifier.height(310.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                items(tabs, key = { it.id }) { tab ->
                    val isCurrent = tab.id == activeTabId
                    Surface(
                        color = if (isCurrent) MaterialTheme.colorScheme.primary.copy(alpha = 0.16f) else MaterialTheme.colorScheme.surfaceVariant,
                        contentColor = MaterialTheme.colorScheme.onSurface,
                        border = BorderStroke(
                            1.2.dp,
                            if (isCurrent) MaterialTheme.colorScheme.primary else Color.Transparent,
                        ),
                        shape = RoundedCornerShape(16.dp),
                        modifier = Modifier.fillMaxWidth().clickable { onSelectTab(tab.id) },
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 14.dp, vertical = 11.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(10.dp),
                        ) {
                            Box(
                                modifier = Modifier
                                    .size(34.dp)
                                    .clip(RoundedCornerShape(10.dp))
                                    .background(Color(OkLabColor.parseArgb(activeSpace.accentHex)).copy(alpha = 0.22f)),
                                contentAlignment = Alignment.Center,
                            ) {
                                Text(
                                    text = if (tab.isHome) "B" else tab.title.take(1).uppercase(),
                                    fontWeight = FontWeight.ExtraBold,
                                    color = MaterialTheme.colorScheme.primary,
                                )
                            }
                            Column(modifier = Modifier.weight(1f)) {
                                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(5.dp)) {
                                    Text(tab.title, fontWeight = FontWeight.Bold, fontSize = 13.5.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                                    if (tab.isSleeping) {
                                        Text("💤", fontSize = 11.sp)
                                    }
                                    if (tab.isPrivate) {
                                        Icon(Icons.Rounded.Lock, null, modifier = Modifier.size(12.dp))
                                    }
                                    if (tab.isSplitActive) {
                                        Icon(Icons.Rounded.ViewColumn, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(13.dp))
                                    }
                                }
                                Text(
                                    text = if (tab.isHome) "Orbital Home" else tab.url,
                                    fontSize = 11.sp,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis,
                                )
                            }
                            IconButton(onClick = { onMuteTab(tab.id) }, modifier = Modifier.size(32.dp)) {
                                Icon(
                                    if (tab.isMuted) Icons.AutoMirrored.Rounded.VolumeOff else Icons.AutoMirrored.Rounded.VolumeUp,
                                    null,
                                    modifier = Modifier.size(16.dp),
                                )
                            }
                            IconButton(onClick = { onPinTab(tab.id) }, modifier = Modifier.size(32.dp)) {
                                Icon(
                                    Icons.Rounded.PushPin,
                                    null,
                                    tint = if (tab.isPinned) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(16.dp),
                                )
                            }
                            IconButton(onClick = { onCloseTab(tab.id) }, modifier = Modifier.size(32.dp)) {
                                Icon(Icons.Rounded.Close, null, modifier = Modifier.size(16.dp))
                            }
                        }
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Button(onClick = { onNewTab(false) }, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Rounded.Add, null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("New Tab")
                }
                OutlinedButton(onClick = { onNewTab(true) }, modifier = Modifier.weight(1f)) {
                    Icon(Icons.Rounded.Lock, null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text("Private Tab")
                }
            }
            Spacer(Modifier.height(10.dp))
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ShieldInspectorSheet(
    activeHost: String,
    tabBlockedCount: Int,
    settings: AppSettings,
    recentEvents: List<BlockedEvent>,
    onDismiss: () -> Unit,
    onChangeLevel: (ShieldLevel) -> Unit,
    onToggleWhitelistHost: (String) -> Unit,
    onOpenFullShieldManager: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val isWhitelisted = activeHost.isNotEmpty() && settings.whitelistedHosts.any { it.equals(activeHost, ignoreCase = true) }

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 18.dp, vertical = 8.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                    Icon(Icons.Rounded.Shield, null, tint = Color(0xFF22C55E), modifier = Modifier.size(26.dp))
                    Column {
                        Text("BrexSearch Shield", fontWeight = FontWeight.ExtraBold, fontSize = 18.sp)
                        Text(
                            if (activeHost.isBlank()) "Active on all tabs" else "Protecting $activeHost",
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                }
                TextButton(onClick = onOpenFullShieldManager) { Text("Rules & Custom") }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                StatPillCard("This Page", "$tabBlockedCount", Modifier.weight(1f))
                StatPillCard("Lifetime Blocked", "${settings.totalBlockedLifetime}", Modifier.weight(1f))
                val savedMb = "%.1f MB".format(settings.estimatedBytesSaved / (1024.0 * 1024.0))
                StatPillCard("Data Saved", savedMb, Modifier.weight(1f))
            }

            if (activeHost.isNotEmpty()) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = RoundedCornerShape(14.dp),
                    modifier = Modifier.fillMaxWidth(),
                ) {
                    Row(
                        modifier = Modifier.padding(horizontal = 14.dp, vertical = 10.dp),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Column {
                            Text("Shield for $activeHost", fontWeight = FontWeight.SemiBold, fontSize = 13.5.sp)
                            Text(if (isWhitelisted) "Site is trusted / paused" else "Blocking ads, trackers & telemetry", fontSize = 11.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                        }
                        Switch(
                            checked = !isWhitelisted && settings.shieldLevel != ShieldLevel.OFF,
                            onCheckedChange = { onToggleWhitelistHost(activeHost) },
                        )
                    }
                }
            }

            Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                ShieldLevel.entries.forEach { lvl ->
                    FilterChip(
                        selected = settings.shieldLevel == lvl,
                        onClick = { onChangeLevel(lvl) },
                        label = { Text(lvl.label) },
                    )
                }
            }

            Text("Recent Blocked Requests", fontWeight = FontWeight.Bold, fontSize = 13.sp)
            LazyColumn(
                modifier = Modifier.height(190.dp),
                verticalArrangement = Arrangement.spacedBy(6.dp),
            ) {
                if (recentEvents.isEmpty()) {
                    item {
                        Text(
                            "No blocked trackers logged yet in this session — open a news site or YouTube to inspect live ad interception.",
                            fontSize = 12.sp,
                            color = MaterialTheme.colorScheme.onSurfaceVariant,
                        )
                    }
                } else {
                    items(recentEvents.take(25), key = { it.id }) { evt ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.5f))
                                .padding(horizontal = 10.dp, vertical = 7.dp),
                            horizontalArrangement = Arrangement.SpaceBetween,
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Text(evt.host, fontSize = 12.sp, fontFamily = FontFamily.Monospace, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
                            Surface(
                                color = Color(0x28EF4444),
                                contentColor = MaterialTheme.colorScheme.error,
                                shape = RoundedCornerShape(999.dp),
                            ) {
                                Text(evt.category, fontSize = 10.5.sp, fontWeight = FontWeight.SemiBold, color = MaterialTheme.colorScheme.error, modifier = Modifier.padding(horizontal = 8.dp, vertical = 2.dp))
                            }
                        }
                    }
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
private fun StatPillCard(label: String, value: String, modifier: Modifier) {
    Surface(
        color = MaterialTheme.colorScheme.surfaceVariant,
        shape = RoundedCornerShape(14.dp),
        modifier = modifier,
    ) {
        Column(modifier = Modifier.padding(10.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text(value, fontWeight = FontWeight.ExtraBold, fontSize = 17.sp, color = MaterialTheme.colorScheme.primary)
            Text(label, fontSize = 10.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant, maxLines = 1)
        }
    }
}

@OptIn(ExperimentalMaterial3Api::class, ExperimentalLayoutApi::class)
@Composable
fun AiAssistantSheet(
    activeTab: BrowserTab,
    provider: AiProviderKind,
    messages: List<AiMessage>,
    busy: Boolean,
    onDismiss: () -> Unit,
    onRequestExtractAndAsk: (String) -> Unit,
    onClearChat: () -> Unit,
    onOpenAiSettings: () -> Unit,
) {
    val sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    var input by remember { mutableStateOf("") }

    ModalBottomSheet(onDismissRequest = onDismiss, sheetState = sheetState) {
        Column(
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 16.dp, vertical = 8.dp)
                .imePadding(),
            verticalArrangement = Arrangement.spacedBy(10.dp),
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                    Icon(Icons.Rounded.AutoAwesome, null, tint = MaterialTheme.colorScheme.primary)
                    Column {
                        Text("BrexSearch AI Assistant", fontWeight = FontWeight.ExtraBold, fontSize = 17.sp)
                        Text("Engine: ${provider.label}", fontSize = 11.5.sp, color = MaterialTheme.colorScheme.onSurfaceVariant)
                    }
                }
                Row {
                    TextButton(onClick = onClearChat) { Text("Clear") }
                    TextButton(onClick = onOpenAiSettings) { Text("Keys") }
                }
            }

            FlowRow(horizontalArrangement = Arrangement.spacedBy(6.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                listOf("Summarize this page", "Key takeaways", "Explain simply", "Fact-check highlights").forEach { quick ->
                    FilterChip(
                        selected = false,
                        onClick = { onRequestExtractAndAsk(quick) },
                        label = { Text(quick, fontSize = 11.5.sp) },
                    )
                }
            }

            LazyColumn(
                modifier = Modifier.height(260.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                if (messages.isEmpty()) {
                    item {
                        Surface(
                            color = MaterialTheme.colorScheme.surfaceVariant.copy(alpha = 0.6f),
                            contentColor = MaterialTheme.colorScheme.onSurface,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Text(
                                text = "Ask about \"${activeTab.title}\" — Local Offline Analyzer runs zero-config right now, or connect Gemini / OpenAI / Claude / Ollama in Keys.",
                                fontSize = 12.5.sp,
                                modifier = Modifier.padding(12.dp),
                            )
                        }
                    }
                } else {
                    items(messages, key = { it.id }) { m ->
                        Surface(
                            color = when {
                                m.isError -> Color(0x28EF4444)
                                m.isUser -> MaterialTheme.colorScheme.primary.copy(alpha = 0.2f)
                                else -> MaterialTheme.colorScheme.surfaceVariant
                            },
                            contentColor = MaterialTheme.colorScheme.onSurface,
                            shape = RoundedCornerShape(14.dp),
                            modifier = Modifier.fillMaxWidth(),
                        ) {
                            Column(modifier = Modifier.padding(12.dp), verticalArrangement = Arrangement.spacedBy(3.dp)) {
                                if (!m.isUser) {
                                    Text(m.providerLabel, fontSize = 10.sp, fontWeight = FontWeight.Bold, color = MaterialTheme.colorScheme.primary)
                                }
                                Text(m.content, fontSize = 13.sp)
                            }
                        }
                    }
                }
                if (busy) {
                    item {
                        Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                            CircularProgressIndicator(modifier = Modifier.size(16.dp), strokeWidth = 2.dp)
                            Text("Analyzing page context…", fontSize = 12.sp)
                        }
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                OutlinedTextField(
                    value = input,
                    onValueChange = { input = it },
                    placeholder = { Text("Ask anything about this page…") },
                    singleLine = true,
                    shape = RoundedCornerShape(16.dp),
                    modifier = Modifier.weight(1f),
                )
                IconButton(
                    enabled = input.isNotBlank() && !busy,
                    onClick = {
                        val q = input
                        input = ""
                        onRequestExtractAndAsk(q)
                    },
                ) {
                    Icon(Icons.AutoMirrored.Rounded.Send, contentDescription = "Send")
                }
            }
            Spacer(Modifier.height(8.dp))
        }
    }
}

@Composable
fun ReaderModeDialog(
    doc: ReaderDocument,
    onDismiss: () -> Unit,
) {
    var fontScale by remember { mutableIntStateOf(16) }
    var sepia by remember { mutableStateOf(true) }
    val bg = if (sepia) Color(0xFFF6EFE2) else Color(0xFF0F1218)
    val ink = if (sepia) Color(0xFF231F1A) else Color(0xFFE8ECEF)

    Dialog(
        onDismissRequest = onDismiss,
        properties = DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false),
    ) {
        Surface(color = bg, contentColor = ink, modifier = Modifier.fillMaxSize()) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .statusBarsPadding()
                    .navigationBarsPadding()
                    .padding(horizontal = 20.dp, vertical = 12.dp),
            ) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("Reader Mode", fontWeight = FontWeight.Bold, fontSize = 14.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        TextButton(onClick = { fontScale = (fontScale - 2).coerceAtLeast(13) }) { Text("A-") }
                        TextButton(onClick = { fontScale = (fontScale + 2).coerceAtMost(24) }) { Text("A+") }
                        TextButton(onClick = { sepia = !sepia }) { Text(if (sepia) "Dark" else "Sepia") }
                        IconButton(onClick = onDismiss) { Icon(Icons.Rounded.Close, null) }
                    }
                }

                Column(
                    modifier = Modifier
                        .weight(1f)
                        .verticalScroll(rememberScrollState()),
                    verticalArrangement = Arrangement.spacedBy(12.dp),
                ) {
                    Text(doc.title, fontSize = (fontScale + 7).sp, fontWeight = FontWeight.ExtraBold, lineHeight = (fontScale + 12).sp)
                    Text(UrlClassifier.extractHost(doc.url), fontSize = 12.sp, color = ink.copy(alpha = 0.6f))
                    Text(
                        text = doc.body.ifBlank { "No article paragraphs extracted on this view." },
                        fontSize = fontScale.sp,
                        lineHeight = (fontScale * 1.55).sp,
                    )
                }
            }
        }
    }
}
