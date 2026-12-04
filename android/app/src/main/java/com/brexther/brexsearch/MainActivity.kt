package com.brexther.brexsearch

import android.content.Intent
import android.os.Bundle
import android.view.ViewGroup
import android.webkit.WebView
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.activity.viewModels
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.detectVerticalDragGestures
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.ArrowForward
import androidx.compose.material.icons.automirrored.rounded.MenuBook
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Badge
import androidx.compose.material.icons.rounded.Bookmark
import androidx.compose.material.icons.rounded.BookmarkBorder
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.DragHandle
import androidx.compose.material.icons.rounded.Home
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.ViewColumn
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.LocalContentColor
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.fragment.app.FragmentActivity
import com.brexther.brexsearch.core.UrlClassifier
import com.brexther.brexsearch.model.BrowserTab
import com.brexther.brexsearch.model.ManagementSection
import com.brexther.brexsearch.model.NavigationLayout
import com.brexther.brexsearch.model.ShieldLevel
import com.brexther.brexsearch.ui.browser.WebHostCallbacks
import com.brexther.brexsearch.ui.browser.WebViewHostManager
import com.brexther.brexsearch.ui.components.BrexMemberIdCard
import com.brexther.brexsearch.ui.components.MintedIdCelebrationOverlay
import com.brexther.brexsearch.ui.components.SetupGuideOverlay
import com.brexther.brexsearch.ui.components.SpaceColorStudioSheet
import com.brexther.brexsearch.ui.screens.AiAssistantSheet
import com.brexther.brexsearch.ui.screens.HomeScreen
import com.brexther.brexsearch.ui.screens.ManagementHubScreen
import com.brexther.brexsearch.ui.screens.OmniboxOverlay
import com.brexther.brexsearch.ui.screens.ReaderModeDialog
import com.brexther.brexsearch.ui.screens.ShieldInspectorSheet
import com.brexther.brexsearch.ui.screens.TabsSwitcherSheet
import com.brexther.brexsearch.ui.theme.BrexSearchTheme
import com.brexther.brexsearch.viewmodel.BrowserUiState
import com.brexther.brexsearch.viewmodel.BrowserViewModel

class MainActivity : FragmentActivity() {
    private val vm: BrowserViewModel by viewModels()
    private lateinit var webHost: WebViewHostManager

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()

        webHost = WebViewHostManager(
            appContext = applicationContext,
            callbacks = WebHostCallbacks(
                getSettings = { vm.uiState.value.workspace.settings },
                getSiteRules = { vm.uiState.value.workspace.sitePermissions },
                getUserscripts = { vm.uiState.value.workspace.userscripts },
                isDesktopMode = { tabId -> vm.uiState.value.workspace.tabs.find { it.id == tabId }?.desktopMode == true },
                isPrivateTab = { tabId -> vm.uiState.value.workspace.tabs.find { it.id == tabId }?.isPrivate == true },
                onPageStarted = { _, tabId, url -> vm.onWebPageStarted(tabId, url) },
                onProgressChanged = { tabId, progress -> vm.onWebPageProgress(tabId, progress) },
                onPageFinished = { _, tabId, url, title, back, fwd ->
                    vm.onWebPageFinished(tabId, url, title, back, fwd)
                },
                onRequestBlocked = { tabId, reqUrl, verdict ->
                    vm.onRequestBlocked(tabId, reqUrl, verdict)
                },
                onDownload = { url, ua, disp, mime, len ->
                    vm.enqueueDownload(this, url, ua, disp, mime, len)
                },
            ),
        )

        handleExternalIntent(intent)

        setContent {
            val state by vm.uiState.collectAsState()
            val sysDark = isSystemInDarkTheme()
            val snackbarHostState = remember { SnackbarHostState() }

            LaunchedEffect(state.toastMessage) {
                val msg = state.toastMessage ?: return@LaunchedEffect
                snackbarHostState.showSnackbar(msg)
                vm.clearToast()
            }

            DisposableEffect(Unit) {
                onDispose { webHost.detachActivityContexts() }
            }

            BrexSearchTheme(
                look = state.workspace.settings.look,
                homeTheme = state.workspace.settings.homeTheme,
                activeSpace = state.activeSpace,
                isSystemDark = sysDark,
            ) { isDarkUi, wash ->
                LaunchedEffect(isDarkUi) {
                    enableEdgeToEdge(
                        statusBarStyle = if (isDarkUi) {
                            SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
                        } else {
                            SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
                        },
                        navigationBarStyle = if (isDarkUi) {
                            SystemBarStyle.dark(android.graphics.Color.TRANSPARENT)
                        } else {
                            SystemBarStyle.light(android.graphics.Color.TRANSPARENT, android.graphics.Color.TRANSPARENT)
                        },
                    )
                }
                BrexRootContainer(
                    state = state,
                    vm = vm,
                    webHost = webHost,
                    isDarkUi = isDarkUi,
                    washTop = Color(wash.topArgb),
                    washBottom = Color(wash.bottomArgb),
                    snackbarHostState = snackbarHostState,
                )
            }
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleExternalIntent(intent)
    }

    private fun handleExternalIntent(intent: Intent?) {
        if (intent?.action == Intent.ACTION_VIEW) {
            val uri = intent.dataString ?: return
            if (uri.startsWith("http://") || uri.startsWith("https://")) {
                vm.submitInput(uri)
            }
        }
    }

    override fun onDestroy() {
        if (isFinishing) {
            webHost.destroyAll()
        } else {
            webHost.detachActivityContexts()
        }
        super.onDestroy()
    }
}

@Composable
private fun BrexRootContainer(
    state: BrowserUiState,
    vm: BrowserViewModel,
    webHost: WebViewHostManager,
    isDarkUi: Boolean,
    washTop: Color,
    washBottom: Color,
    snackbarHostState: SnackbarHostState,
) {
    val activeTab = state.activeTab
    val activeSpace = state.activeSpace
    val settings = state.workspace.settings
    val mainPaneKey = "${activeTab.id}_main"
    val splitPaneKey = "${activeTab.id}_split"

    BackHandler(enabled = true) {
        when {
            state.findInPageVisible -> {
                vm.toggleFindInPage(false)
                webHost.findInPage(mainPaneKey, "")
            }
            state.readerDocument != null -> vm.closeReaderMode()
            state.showManagementHub -> vm.closeManagement()
            state.showAiSheet -> vm.closeAiSheet()
            state.showShieldInspector -> vm.setShowShieldInspector(false)
            state.showSpaceColorStudio -> vm.setShowSpaceColorStudio(false)
            state.showTabsSheet -> vm.setShowTabsSheet(false)
            state.showIdCardModal -> vm.setShowIdCardModal(false)
            !activeTab.isHome && webHost.goBack(mainPaneKey) -> Unit
            !activeTab.isHome -> vm.goHome()
        }
    }

    Scaffold(
        snackbarHost = { SnackbarHost(snackbarHostState) },
        containerColor = Color.Transparent,
        contentColor = MaterialTheme.colorScheme.onBackground,
    ) { _ ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .background(Brush.verticalGradient(listOf(washTop, washBottom)))
                .statusBarsPadding()
                .navigationBarsPadding(),
        ) {
            Column(modifier = Modifier.fillMaxSize()) {
                val barSlot: @Composable () -> Unit = {
                    BrowserNavBar(
                        tab = activeTab,
                        isDarkUi = isDarkUi,
                        spaceTabCount = state.spaceTabs.size,
                        shieldLevel = settings.shieldLevel,
                        isBookmarked = state.workspace.bookmarks.any { it.url == activeTab.url },
                        onOpenOmnibox = { vm.openOmnibox(if (activeTab.isHome) "" else activeTab.url, false) },
                        onBack = { if (!webHost.goBack(mainPaneKey)) vm.goHome() },
                        onForward = { webHost.goForward(mainPaneKey) },
                        onReload = { webHost.reload(mainPaneKey) },
                        onHome = { vm.goHome() },
                        onShieldClick = { vm.setShowShieldInspector(true) },
                        onAiClick = { vm.openAiSheet() },
                        onTabsClick = { vm.setShowTabsSheet(true) },
                        onManageClick = { vm.openManagement(ManagementSection.SHIELD) },
                        onBookmarkToggle = { vm.toggleBookmarkForCurrentTab() },
                        onReadLater = { vm.saveToReadLater(activeTab.title, activeTab.url) },
                        onReaderMode = {
                            webHost.extractPageContent(mainPaneKey) { title, url, body ->
                                vm.openReaderMode(title, url, body)
                            }
                        },
                        onSplitToggle = { vm.toggleSplitView() },
                        onFindInPage = { vm.toggleFindInPage(true) },
                        onDesktopToggle = {
                            vm.toggleDesktopModeForActiveTab()
                            webHost.reload(mainPaneKey)
                        },
                        onDuskToggle = {
                            vm.updateSettings { it.copy(darkenLightPages = !it.darkenLightPages) }
                            webHost.reload(mainPaneKey)
                        },
                        onColorStudio = { vm.setShowSpaceColorStudio(true) },
                        onMemberId = { vm.setShowIdCardModal(true) },
                    )
                }

                if (settings.navLayout == NavigationLayout.TOP_CLASSIC) {
                    barSlot()
                }

                if (state.findInPageVisible) {
                    Surface(color = MaterialTheme.colorScheme.surface, modifier = Modifier.fillMaxWidth()) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 6.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                        ) {
                            OutlinedTextField(
                                value = state.findQuery,
                                onValueChange = { q ->
                                    vm.updateFindQuery(q)
                                    webHost.findInPage(mainPaneKey, q)
                                },
                                placeholder = { Text("Find on page…") },
                                singleLine = true,
                                modifier = Modifier.weight(1f),
                            )
                            IconButton(onClick = { webHost.findNext(mainPaneKey, false) }) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowBack, null)
                            }
                            IconButton(onClick = { webHost.findNext(mainPaneKey, true) }) {
                                Icon(Icons.AutoMirrored.Rounded.ArrowForward, null)
                            }
                            IconButton(onClick = { vm.toggleFindInPage(false); webHost.findInPage(mainPaneKey, "") }) {
                                Icon(Icons.Rounded.Close, null)
                            }
                        }
                    }
                }

                if (!activeTab.isHome && activeTab.isLoading) {
                    LinearProgressIndicator(
                        progress = { (activeTab.progress / 100f).coerceIn(0.05f, 1f) },
                        modifier = Modifier.fillMaxWidth().height(2.5.dp),
                    )
                }

                // Main Content Area (+ Optional Mobile Split View)
                Box(modifier = Modifier.weight(1f).fillMaxWidth()) {
                    Column(modifier = Modifier.fillMaxSize()) {
                        val primaryWeight = if (activeTab.isSplitActive) activeTab.splitRatio else 1f
                        Box(modifier = Modifier.weight(primaryWeight).fillMaxWidth()) {
                            if (activeTab.isHome) {
                                HomeScreen(
                                    homeTheme = settings.homeTheme,
                                    isDarkUi = isDarkUi,
                                    activeSpace = activeSpace,
                                    identity = settings.identity,
                                    shieldLevel = settings.shieldLevel,
                                    totalBlockedLifetime = settings.totalBlockedLifetime,
                                    estimatedBytesSaved = settings.estimatedBytesSaved,
                                    bookmarks = state.workspace.bookmarks,
                                    onOpenOmnibox = { vm.openOmnibox("", false) },
                                    onNavigate = { url -> vm.navigateActiveTab(url, false) },
                                    onOpenSpacesStudio = { vm.setShowSpaceColorStudio(true) },
                                    onOpenShieldInspector = { vm.setShowShieldInspector(true) },
                                    onOpenIdCard = { vm.setShowIdCardModal(true) },
                                    onOpenAi = { vm.openAiSheet() },
                                    onToggleSplit = { vm.toggleSplitView() },
                                    onOpenManage = { sec -> vm.openManagement(sec) },
                                    onOpenSetupGuide = { vm.openSetupWizard(0) },
                                )
                            } else {
                                LiveWebViewport(
                                    webHost = webHost,
                                    paneKey = mainPaneKey,
                                    tabId = activeTab.id,
                                    targetUrl = activeTab.url,
                                    isSecondary = false,
                                )
                            }
                        }

                        val splitUrl = activeTab.splitSecondaryUrl
                        if (!splitUrl.isNullOrBlank()) {
                            // Draggable Split Divider + Secondary Bar
                            Surface(
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .height(34.dp)
                                    .pointerInput(activeTab.id) {
                                        detectVerticalDragGestures { change, dragAmount ->
                                            change.consume()
                                            val delta = dragAmount / 1200f
                                            vm.updateSplitRatio(activeTab.splitRatio + delta)
                                        }
                                    },
                            ) {
                                Row(
                                    modifier = Modifier.fillMaxSize().padding(horizontal = 12.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.SpaceBetween,
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp),
                                        modifier = Modifier.weight(1f).clickable { vm.openOmnibox(splitUrl, forSplitPane = true) },
                                    ) {
                                        Icon(Icons.Rounded.DragHandle, null, modifier = Modifier.size(16.dp))
                                        Text(
                                            UrlClassifier.extractHost(splitUrl).ifBlank { splitUrl },
                                            fontSize = 12.sp,
                                            fontWeight = FontWeight.SemiBold,
                                            maxLines = 1,
                                            overflow = TextOverflow.Ellipsis,
                                        )
                                    }
                                    IconButton(onClick = { vm.toggleSplitView() }, modifier = Modifier.size(26.dp)) {
                                        Icon(Icons.Rounded.Close, null, modifier = Modifier.size(16.dp))
                                    }
                                }
                            }

                            Box(modifier = Modifier.weight((1f - activeTab.splitRatio).coerceAtLeast(0.22f)).fillMaxWidth()) {
                                LiveWebViewport(
                                    webHost = webHost,
                                    paneKey = splitPaneKey,
                                    tabId = activeTab.id,
                                    targetUrl = splitUrl,
                                    isSecondary = true,
                                )
                            }
                        }
                    }
                }

                if (settings.navLayout == NavigationLayout.BOTTOM_ARC) {
                    barSlot()
                }
            }

            // Overlays & Sheets
            if (state.showOmnibox) {
                OmniboxOverlay(
                    initialText = state.omniboxInitialText,
                    isSplitTarget = state.omniboxTargetSplitPane,
                    buildSuggestions = { q -> vm.buildAutotypeSuggestions(q) },
                    onQueryChange = { q -> vm.fetchAutocomplete(q) },
                    onSubmit = { q -> vm.submitInput(q, state.omniboxTargetSplitPane) },
                    onDismiss = { vm.closeOmnibox() },
                )
            }

            if (state.showTabsSheet) {
                TabsSwitcherSheet(
                    spaces = state.workspace.spaces,
                    activeSpace = activeSpace,
                    tabs = state.spaceTabs,
                    activeTabId = activeTab.id,
                    canReopenClosed = state.closedTabs.isNotEmpty(),
                    onDismiss = { vm.setShowTabsSheet(false) },
                    onSelectSpace = { vm.switchSpace(it) },
                    onSelectTab = { vm.selectTab(it) },
                    onNewTab = { priv ->
                        if (priv && !activeSpace.isPrivate) {
                            vm.createSpace("Incognito", "🕶️", "#C1575C", isPrivate = true)
                        } else {
                            vm.newTab("brex://home")
                        }
                        vm.setShowTabsSheet(false)
                    },
                    onCloseTab = { vm.closeTab(it) },
                    onPinTab = { vm.togglePinTab(it) },
                    onMuteTab = { vm.toggleMuteTab(it) },
                    onSleepIdleTabs = { vm.sleepInactiveTabs() },
                    onReopenClosed = { vm.reopenLastClosedTab() },
                    onOpenColorStudio = { vm.setShowTabsSheet(false); vm.setShowSpaceColorStudio(true) },
                )
            }

            if (state.showSpaceColorStudio) {
                SpaceColorStudioSheet(
                    spaces = state.workspace.spaces,
                    activeSpace = activeSpace,
                    currentLook = settings.look,
                    onDismiss = { vm.setShowSpaceColorStudio(false) },
                    onSwitchSpace = { vm.switchSpace(it) },
                    onCreateSpace = { name, emoji, hex, priv -> vm.createSpace(name, emoji, hex, priv) },
                    onUpdateSpaceAppearance = { hex, str -> vm.updateActiveSpaceAppearance(hex, str) },
                    onChangeLook = { vm.setLook(it) },
                )
            }

            if (state.showShieldInspector) {
                ShieldInspectorSheet(
                    activeHost = UrlClassifier.extractHost(activeTab.url),
                    tabBlockedCount = activeTab.blockedCount,
                    settings = settings,
                    recentEvents = state.blockedEvents,
                    onDismiss = { vm.setShowShieldInspector(false) },
                    onChangeLevel = { vm.setShieldLevel(it) },
                    onToggleWhitelistHost = { vm.toggleWhitelistForHost(it) },
                    onOpenFullShieldManager = { vm.openManagement(ManagementSection.SHIELD) },
                )
            }

            if (state.showAiSheet) {
                AiAssistantSheet(
                    activeTab = activeTab,
                    provider = settings.activeAiProvider,
                    messages = state.aiMessages,
                    busy = state.aiBusy,
                    onDismiss = { vm.closeAiSheet() },
                    onRequestExtractAndAsk = { prompt ->
                        if (activeTab.isHome) {
                            vm.askAi(prompt, "")
                        } else {
                            webHost.extractPageContent(mainPaneKey) { _, _, body ->
                                vm.updateExtractedBody(body)
                                vm.askAi(prompt, body)
                            }
                        }
                    },
                    onClearChat = { vm.clearAiConversation() },
                    onOpenAiSettings = {
                        vm.closeAiSheet()
                        vm.openManagement(ManagementSection.SETTINGS_AI)
                    },
                )
            }

            if (state.showManagementHub) {
                ManagementHubScreen(
                    state = state,
                    vm = vm,
                    onClose = { vm.closeManagement() },
                )
            }

            state.readerDocument?.let { doc ->
                ReaderModeDialog(doc = doc, onDismiss = { vm.closeReaderMode() })
            }

            if (state.showIdCardModal) {
                Dialog(
                    onDismissRequest = { vm.setShowIdCardModal(false) },
                    properties = DialogProperties(usePlatformDefaultWidth = false),
                ) {
                    Surface(
                        color = Color(0xEA080A10),
                        contentColor = Color.White,
                        modifier = Modifier.fillMaxSize().clickable { vm.setShowIdCardModal(false) },
                    ) {
                        Column(
                            modifier = Modifier.fillMaxSize().padding(20.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center,
                        ) {
                            BrexMemberIdCard(
                                identity = settings.identity,
                                spaceName = activeSpace.name,
                                spaceHex = activeSpace.accentHex,
                                shieldEnabled = settings.shieldLevel != ShieldLevel.OFF,
                                aiEnabled = settings.aiEnabled,
                                preview = false,
                                cardWidth = 276.dp,
                                onVariantChange = { vm.toggleIdCardVariant(it) },
                                showControls = true,
                            )
                            Spacer(Modifier.height(14.dp))
                            Text("Tap outside card to close · Drag to tilt in 3D", fontSize = 11.5.sp, color = Color(0xFF94A3B8))
                        }
                    }
                }
            }

            if (state.showSetupWizard) {
                SetupGuideOverlay(
                    initialStep = state.setupInitialStep,
                    settings = settings,
                    activeSpace = activeSpace,
                    onSelectHomeTheme = { vm.setHomeTheme(it) },
                    onSelectLook = { vm.setLook(it) },
                    onSelectNavLayout = { vm.setNavLayout(it) },
                    onSelectSearchEngine = { vm.setSearchEngine(it) },
                    onLoadDemoWorkspace = { vm.loadDemoWorkspace() },
                    onUpdateShieldLevel = { vm.setShieldLevel(it) },
                    onToggleClickStripper = { v -> vm.updateSettings { it.copy(stripClickTrackers = v) } },
                    onToggleHttpsFirst = { v -> vm.updateSettings { it.copy(httpsFirst = v) } },
                    onToggleDusk = { v -> vm.updateSettings { it.copy(darkenLightPages = v) } },
                    onToggleAi = { v -> vm.updateSettings { it.copy(aiEnabled = v) } },
                    onPickSpaceColor = { hex -> vm.updateActiveSpaceAppearance(accentHex = hex) },
                    onSkip = { vm.skipSetupWizard() },
                    onMintAndFinish = { name, age, role -> vm.mintIdentityAndFinishSetup(name, age, role) },
                )
            }

            if (state.showMintedIdCelebration) {
                MintedIdCelebrationOverlay(
                    identity = settings.identity,
                    activeSpace = activeSpace,
                    shieldEnabled = settings.shieldLevel != ShieldLevel.OFF,
                    aiEnabled = settings.aiEnabled,
                    onVariantChange = { vm.toggleIdCardVariant(it) },
                    onDone = { vm.dismissMintedIdCelebration() },
                )
            }
        }
    }
}

@Composable
private fun LiveWebViewport(
    webHost: WebViewHostManager,
    paneKey: String,
    tabId: String,
    targetUrl: String,
    isSecondary: Boolean,
) {
    val context = LocalContext.current
    AndroidView(
        factory = {
            webHost.obtainWebView(context, paneKey, tabId, targetUrl, isSecondary).also { wv ->
                (wv.parent as? ViewGroup)?.removeView(wv)
                wv.layoutParams = ViewGroup.LayoutParams(
                    ViewGroup.LayoutParams.MATCH_PARENT,
                    ViewGroup.LayoutParams.MATCH_PARENT,
                )
            }
        },
        update = { _ ->
            webHost.obtainWebView(context, paneKey, tabId, targetUrl, isSecondary)
        },
        modifier = Modifier.fillMaxSize(),
    )
}

@Composable
private fun BrowserNavBar(
    tab: BrowserTab,
    isDarkUi: Boolean,
    spaceTabCount: Int,
    shieldLevel: ShieldLevel,
    isBookmarked: Boolean,
    onOpenOmnibox: () -> Unit,
    onBack: () -> Unit,
    onForward: () -> Unit,
    onReload: () -> Unit,
    onHome: () -> Unit,
    onShieldClick: () -> Unit,
    onAiClick: () -> Unit,
    onTabsClick: () -> Unit,
    onManageClick: () -> Unit,
    onBookmarkToggle: () -> Unit,
    onReadLater: () -> Unit,
    onReaderMode: () -> Unit,
    onSplitToggle: () -> Unit,
    onFindInPage: () -> Unit,
    onDesktopToggle: () -> Unit,
    onDuskToggle: () -> Unit,
    onColorStudio: () -> Unit,
    onMemberId: () -> Unit,
) {
    var menuExpanded by remember { mutableStateOf(false) }

    val barContainer = if (isDarkUi) Color(0xF20C0C10) else Color(0xFAFFFFFF)
    val barInk = if (isDarkUi) Color(0xFFFAFAFA) else Color(0xFF09090B)
    val barBorder = if (isDarkUi) Color(0xFF27272A) else Color(0xFFE4E4E7)
    val pillContainer = if (isDarkUi) Color(0xFF18181B) else Color(0xFFF4F4F5)
    val shieldGreen = if (isDarkUi) Color(0xFF4ADE80) else Color(0xFF16A34A)
    val shieldText = if (isDarkUi) Color(0xFFBBF7D0) else Color(0xFF166534)
    val shieldBg = if (shieldLevel == ShieldLevel.OFF) pillContainer else if (isDarkUi) Color(0x2622C55E) else Color(0x1C16A34A)
    val disabledInk = barInk.copy(alpha = 0.34f)

    CompositionLocalProvider(LocalContentColor provides barInk) {
        Surface(
            color = barContainer,
            contentColor = barInk,
            border = BorderStroke(1.dp, barBorder),
            shape = RoundedCornerShape(18.dp),
            shadowElevation = 12.dp,
            modifier = Modifier
                .fillMaxWidth()
                .padding(horizontal = 10.dp, vertical = 7.dp),
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                // Aceternity subtle top specular light beam on Floating Dock
                Box(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(1.dp)
                        .background(
                            Brush.horizontalGradient(
                                listOf(
                                    Color.Transparent,
                                    MaterialTheme.colorScheme.primary.copy(alpha = if (isDarkUi) 0.55f else 0.35f),
                                    Color.Transparent,
                                ),
                            ),
                        ),
                )
            Column(modifier = Modifier.padding(horizontal = 8.dp, vertical = 6.dp)) {
                // Row 1: Omnibox Pill + Shield Counter + Reload
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(6.dp),
                ) {
                    Surface(
                        color = pillContainer,
                        contentColor = barInk,
                        shape = RoundedCornerShape(999.dp),
                        modifier = Modifier.weight(1f).clickable(onClick = onOpenOmnibox),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                        ) {
                            Icon(
                                if (tab.isPrivate) Icons.Rounded.Lock else Icons.Rounded.Search,
                                null,
                                tint = MaterialTheme.colorScheme.primary,
                                modifier = Modifier.size(16.dp),
                            )
                            Text(
                                text = if (tab.isHome) "Search or enter URL…" else UrlClassifier.extractHost(tab.url).ifBlank { tab.url },
                                color = if (tab.isHome) barInk.copy(alpha = 0.72f) else barInk,
                                fontSize = 13.sp,
                                fontWeight = FontWeight.Medium,
                                maxLines = 1,
                                overflow = TextOverflow.Ellipsis,
                                modifier = Modifier.weight(1f),
                            )
                        }
                    }

                    // Live Shield Pill
                    Surface(
                        color = shieldBg,
                        contentColor = if (shieldLevel == ShieldLevel.OFF) barInk.copy(alpha = 0.7f) else shieldText,
                        shape = RoundedCornerShape(999.dp),
                        border = BorderStroke(0.8.dp, if (shieldLevel == ShieldLevel.OFF) Color.Transparent else shieldGreen.copy(alpha = 0.45f)),
                        modifier = Modifier.clickable(onClick = onShieldClick),
                    ) {
                        Row(
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 7.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(5.dp),
                        ) {
                            Icon(
                                Icons.Rounded.Shield,
                                null,
                                tint = if (shieldLevel == ShieldLevel.OFF) barInk.copy(alpha = 0.65f) else shieldGreen,
                                modifier = Modifier.size(15.dp),
                            )
                            if (tab.blockedCount > 0) {
                                Text(
                                    text = "${tab.blockedCount}",
                                    color = shieldText,
                                    fontSize = 11.5.sp,
                                    fontWeight = FontWeight.Bold,
                                )
                            }
                        }
                    }

                    IconButton(onClick = onReload, modifier = Modifier.size(34.dp)) {
                        Icon(Icons.Rounded.Refresh, contentDescription = "Reload", tint = barInk, modifier = Modifier.size(18.dp))
                    }
                }

                // Row 2: Compact Navigation & Tool Actions
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    val backEnabled = tab.canGoBack || !tab.isHome
                    IconButton(onClick = onBack, enabled = backEnabled, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowBack, null, tint = if (backEnabled) barInk else disabledInk, modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onForward, enabled = tab.canGoForward, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.AutoMirrored.Rounded.ArrowForward, null, tint = if (tab.canGoForward) barInk else disabledInk, modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onHome, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.Rounded.Home, null, tint = barInk, modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onAiClick, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.Rounded.AutoAwesome, null, tint = MaterialTheme.colorScheme.primary, modifier = Modifier.size(18.dp))
                    }
                    IconButton(onClick = onManageClick, modifier = Modifier.size(36.dp)) {
                        Icon(Icons.Rounded.Tune, contentDescription = "Software Manager", tint = barInk, modifier = Modifier.size(18.dp))
                    }

                    // Tabs Counter Pill
                    Surface(
                        color = Color.Transparent,
                        contentColor = barInk,
                        shape = RoundedCornerShape(8.dp),
                        border = BorderStroke(1.5.dp, barInk),
                        modifier = Modifier.size(24.dp).clickable(onClick = onTabsClick),
                    ) {
                        Box(contentAlignment = Alignment.Center) {
                            Text("$spaceTabCount", color = barInk, fontSize = 11.sp, fontWeight = FontWeight.ExtraBold)
                        }
                    }

                    Box {
                        IconButton(onClick = { menuExpanded = true }, modifier = Modifier.size(36.dp)) {
                            Icon(Icons.Rounded.MoreVert, contentDescription = "More tools", tint = barInk, modifier = Modifier.size(18.dp))
                        }
                        DropdownMenu(expanded = menuExpanded, onDismissRequest = { menuExpanded = false }) {
                            DropdownMenuItem(
                                text = { Text(if (isBookmarked) "Remove Bookmark" else "Bookmark Page") },
                                leadingIcon = { Icon(if (isBookmarked) Icons.Rounded.Bookmark else Icons.Rounded.BookmarkBorder, null) },
                                onClick = { menuExpanded = false; onBookmarkToggle() },
                            )
                            DropdownMenuItem(
                                text = { Text("Save to Read Later") },
                                leadingIcon = { Icon(Icons.Rounded.BookmarkBorder, null) },
                                onClick = { menuExpanded = false; onReadLater() },
                            )
                            DropdownMenuItem(
                                text = { Text("Reader Mode") },
                                leadingIcon = { Icon(Icons.AutoMirrored.Rounded.MenuBook, null) },
                                onClick = { menuExpanded = false; onReaderMode() },
                            )
                            DropdownMenuItem(
                                text = { Text(if (tab.isSplitActive) "Close Split View" else "Split View") },
                                leadingIcon = { Icon(Icons.Rounded.ViewColumn, null) },
                                onClick = { menuExpanded = false; onSplitToggle() },
                            )
                            DropdownMenuItem(
                                text = { Text("Find on Page") },
                                leadingIcon = { Icon(Icons.Rounded.Search, null) },
                                onClick = { menuExpanded = false; onFindInPage() },
                            )
                            DropdownMenuItem(
                                text = { Text(if (tab.desktopMode) "Mobile Site" else "Desktop Site") },
                                leadingIcon = { Icon(Icons.Rounded.DesktopWindows, null) },
                                onClick = { menuExpanded = false; onDesktopToggle() },
                            )
                            DropdownMenuItem(
                                text = { Text("Toggle Dusk Dark Mode") },
                                leadingIcon = { Icon(Icons.Rounded.Palette, null) },
                                onClick = { menuExpanded = false; onDuskToggle() },
                            )
                            DropdownMenuItem(
                                text = { Text("Space Color Studio") },
                                leadingIcon = { Icon(Icons.Rounded.Palette, null) },
                                onClick = { menuExpanded = false; onColorStudio() },
                            )
                            DropdownMenuItem(
                                text = { Text("Member ID Card") },
                                leadingIcon = { Icon(Icons.Rounded.Badge, null) },
                                onClick = { menuExpanded = false; onMemberId() },
                            )
                        }
                    }
                }
            }
            }
        }
    }
}
