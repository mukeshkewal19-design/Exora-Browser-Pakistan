package com.avoragroup.exora

import android.Manifest
import android.annotation.SuppressLint
import android.app.Activity
import android.app.DownloadManager
import android.content.ActivityNotFoundException
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.net.http.SslError
import android.os.Bundle
import android.os.Environment
import android.speech.RecognizerIntent
import android.webkit.CookieManager
import android.webkit.SslErrorHandler
import android.webkit.URLUtil
import android.webkit.ValueCallback
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebStorage
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.core.content.ContextCompat
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.filled.ArrowBack
import androidx.compose.material.icons.automirrored.filled.ArrowForward
import androidx.compose.material.icons.filled.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.PasswordVisualTransformation
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.viewinterop.AndroidView
import com.avoragroup.exora.data.*
import com.avoragroup.exora.security.VaultCrypto
import com.avoragroup.exora.shield.TrackerBlocker
import com.avoragroup.exora.sync.BridgeApiClient
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayInputStream
import java.util.UUID

data class MobileBrowserTab(
    val id: String = UUID.randomUUID().toString(),
    val title: String = "EXORA Start",
    val url: String = "https://duckduckgo.com",
    val isPrivate: Boolean = false,
    val blockedTrackers: Int = 0
)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        val initialIntentUrl = intent?.dataString
        setContent {
            ExoraMobileTheme {
                ExoraMobileApp(initialUrl = initialIntentUrl)
            }
        }
    }
}

@Composable
fun ExoraMobileTheme(content: @Composable () -> Unit) {
    MaterialTheme(
        colorScheme = darkColorScheme(
            primary = Color(0xFF3B82F6),
            onPrimary = Color.White,
            background = Color(0xFF0A0D14),
            surface = Color(0xFF111622),
            surfaceVariant = Color(0xFF182032),
            onBackground = Color(0xFFF1F5F9),
            onSurface = Color(0xFFE2E8F0),
            outline = Color(0xFF26324A)
        ),
        content = content
    )
}

private fun normalizeOmniboxInput(raw: String): String {
    val trimmed = raw.trim()
    if (trimmed.isEmpty()) return "https://duckduckgo.com"
    if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) return trimmed
    if (trimmed.contains('.') && !trimmed.contains(' ')) return "https://$trimmed"
    return "https://duckduckgo.com/?q=${Uri.encode(trimmed)}"
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExoraMobileApp(initialUrl: String?) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val db = remember { ExoraDatabase.getInstance(context) }

    val bookmarks by db.bookmarkDao().observeAll().collectAsState(initial = emptyList())
    val history by db.historyDao().observeRecent().collectAsState(initial = emptyList())
    val notes by db.noteDao().observeAll().collectAsState(initial = emptyList())

    var tabs by remember {
        mutableStateOf(
            listOf(
                MobileBrowserTab(
                    title = "EXORA Start",
                    url = initialUrl ?: "https://duckduckgo.com",
                    isPrivate = false
                )
            )
        )
    }
    var activeTabId by remember { mutableStateOf(tabs.first().id) }
    val activeTab = tabs.firstOrNull { it.id == activeTabId } ?: tabs.first()

    var omniboxText by remember(activeTab.id, activeTab.url) { mutableStateOf(activeTab.url) }
    var loadProgress by remember { mutableIntStateOf(100) }
    var canGoBack by remember { mutableStateOf(false) }
    var canGoForward by remember { mutableStateOf(false) }
    var shieldEnabled by remember { mutableStateOf(true) }

    // Modal sheets / dialogs
    var showTabSwitcher by remember { mutableStateOf(false) }
    var showMenuSheet by remember { mutableStateOf(false) }
    var showBookmarksDialog by remember { mutableStateOf(false) }
    var showHistoryDialog by remember { mutableStateOf(false) }
    var showMemoryDialog by remember { mutableStateOf(false) }
    var showAiSheet by remember { mutableStateOf(false) }
    var showBridgeDialog by remember { mutableStateOf(false) }
    var showAboutDialog by remember { mutableStateOf(false) }
    var sslWarningUrl by remember { mutableStateOf<String?>(null) }

    // WebView reference per active tab
    var webViewRef by remember { mutableStateOf<WebView?>(null) }

    // Restore non-private session tabs once on startup
    LaunchedEffect(Unit) {
        if (initialUrl == null) {
            val saved = withContext(Dispatchers.IO) { db.tabSnapshotDao().getSavedNonPrivateTabs() }
            if (saved.isNotEmpty()) {
                val restored = saved.map {
                    MobileBrowserTab(id = it.id, title = it.title, url = it.url, isPrivate = false)
                }
                tabs = restored
                activeTabId = restored.first().id
            }
        }
    }

    // Persist non-private tab snapshots
    LaunchedEffect(tabs) {
        val nonPrivate = tabs.filter { !it.isPrivate }.map {
            TabSnapshotEntity(id = it.id, title = it.title, url = it.url, isPrivate = false)
        }
        withContext(Dispatchers.IO) {
            db.tabSnapshotDao().clearAll()
            if (nonPrivate.isNotEmpty()) {
                db.tabSnapshotDao().upsertAll(nonPrivate)
            }
        }
    }

    BackHandler(enabled = canGoBack) {
        webViewRef?.goBack()
    }

    fun updateActiveTab(transform: (MobileBrowserTab) -> MobileBrowserTab) {
        tabs = tabs.map { if (it.id == activeTab.id) transform(it) else it }
    }

    fun navigateTo(raw: String) {
        val target = normalizeOmniboxInput(raw)
        omniboxText = target
        updateActiveTab { it.copy(url = target) }
        webViewRef?.loadUrl(target)
    }

    Scaffold(
        containerColor = MaterialTheme.colorScheme.background,
        topBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(
                        if (activeTab.isPrivate) Color(0xFF1A1230) else MaterialTheme.colorScheme.surface
                    )
                    .statusBarsPadding()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 12.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.SpaceBetween
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(
                            imageVector = if (activeTab.isPrivate) Icons.Default.VisibilityOff
                            else if (activeTab.url.startsWith("https://")) Icons.Default.Lock
                            else Icons.Default.Warning,
                            contentDescription = "Security state",
                            tint = if (activeTab.isPrivate) Color(0xFFA78BFA)
                            else if (activeTab.url.startsWith("https://")) Color(0xFF34D399)
                            else Color(0xFFFBBF24),
                            modifier = Modifier.size(16.dp)
                        )
                        Text(
                            text = if (activeTab.isPrivate) "Private • ${activeTab.title}" else activeTab.title,
                            style = MaterialTheme.typography.labelLarge,
                            maxLines = 1,
                            overflow = TextOverflow.Ellipsis
                        )
                    }
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        TextButton(
                            onClick = { shieldEnabled = !shieldEnabled },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 2.dp)
                        ) {
                            Icon(
                                Icons.Default.Shield,
                                contentDescription = "EXORA Shield",
                                tint = if (shieldEnabled) Color(0xFF34D399) else Color(0xFF94A3B8),
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = "${activeTab.blockedTrackers}",
                                fontSize = 12.sp,
                                color = if (shieldEnabled) Color(0xFF34D399) else Color(0xFF94A3B8)
                            )
                        }
                        IconButton(onClick = { showAiSheet = true }, modifier = Modifier.size(32.dp)) {
                            Icon(Icons.Default.AutoAwesome, contentDescription = "EXORA AI", tint = MaterialTheme.colorScheme.primary)
                        }
                    }
                }
                if (loadProgress in 1..99) {
                    LinearProgressIndicator(
                        progress = { loadProgress / 100f },
                        modifier = Modifier.fillMaxWidth().height(2.dp)
                    )
                }
                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
            }
        },
        bottomBar = {
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surface)
                    .navigationBarsPadding()
            ) {
                HorizontalDivider(color = MaterialTheme.colorScheme.outline)
                // Thumb-first URL omnibox
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 10.dp, vertical = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    OutlinedTextField(
                        value = omniboxText,
                        onValueChange = { omniboxText = it },
                        singleLine = true,
                        placeholder = { Text("Search or enter URL") },
                        keyboardOptions = KeyboardOptions(imeAction = ImeAction.Go),
                        keyboardActions = KeyboardActions(onGo = { navigateTo(omniboxText) }),
                        modifier = Modifier.weight(1f),
                        shape = RoundedCornerShape(10.dp),
                        textStyle = LocalTextStyle.current.copy(fontSize = 14.sp),
                        trailingIcon = {
                            IconButton(onClick = { webViewRef?.reload() }) {
                                Icon(Icons.Default.Refresh, contentDescription = "Reload", modifier = Modifier.size(18.dp))
                            }
                        }
                    )
                }
                // Thumb action strip
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 6.dp, vertical = 4.dp),
                    horizontalArrangement = Arrangement.SpaceAround,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    IconButton(onClick = { webViewRef?.goBack() }, enabled = canGoBack) {
                        Icon(Icons.AutoMirrored.Filled.ArrowBack, contentDescription = "Back")
                    }
                    IconButton(onClick = { webViewRef?.goForward() }, enabled = canGoForward) {
                        Icon(Icons.AutoMirrored.Filled.ArrowForward, contentDescription = "Forward")
                    }
                    IconButton(onClick = { navigateTo("https://duckduckgo.com") }) {
                        Icon(Icons.Default.Home, contentDescription = "Home")
                    }
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .border(1.5.dp, MaterialTheme.colorScheme.onSurface, RoundedCornerShape(6.dp))
                            .clickable { showTabSwitcher = true },
                        contentAlignment = Alignment.Center
                    ) {
                        Text("${tabs.size}", fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    }
                    IconButton(onClick = { showMenuSheet = true }) {
                        Icon(Icons.Default.MoreVert, contentDescription = "Menu")
                    }
                }
            }
        }
    ) { innerPadding ->
        Box(
            modifier = Modifier
                .fillMaxSize()
                .padding(innerPadding)
        ) {
            key(activeTab.id) {
                ExoraAndroidWebView(
                    url = activeTab.url,
                    isPrivate = activeTab.isPrivate,
                    shieldEnabled = shieldEnabled,
                    onWebViewReady = { webViewRef = it },
                    onProgress = { loadProgress = it },
                    onPageChanged = { newUrl, newTitle, back, forward ->
                        sslWarningUrl = null
                        canGoBack = back
                        canGoForward = forward
                        omniboxText = newUrl
                        val cleanTitle = newTitle.ifBlank { newUrl }
                        updateActiveTab { it.copy(url = newUrl, title = cleanTitle) }
                        if (!activeTab.isPrivate && (newUrl.startsWith("http://") || newUrl.startsWith("https://"))) {
                            scope.launch(Dispatchers.IO) {
                                db.historyDao().insert(
                                    HistoryEntity(
                                        id = UUID.randomUUID().toString(),
                                        title = cleanTitle,
                                        url = newUrl
                                    )
                                )
                            }
                        }
                    },
                    onTrackerBlocked = {
                        updateActiveTab { it.copy(blockedTrackers = it.blockedTrackers + 1) }
                    },
                    onSslError = { failingUrl ->
                        sslWarningUrl = failingUrl
                    }
                )
            }
            sslWarningUrl?.let { blockedUrl ->
                Surface(
                    color = Color(0xFF450A0A),
                    contentColor = Color(0xFFFECACA),
                    shape = RoundedCornerShape(12.dp),
                    modifier = Modifier
                        .align(Alignment.TopCenter)
                        .padding(12.dp)
                        .fillMaxWidth()
                ) {
                    Row(
                        modifier = Modifier.padding(12.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Column(modifier = Modifier.weight(1f)) {
                            Text("EXORA Shield Blocked Untrusted SSL", fontWeight = FontWeight.Bold, fontSize = 13.sp)
                            Text(blockedUrl, maxLines = 1, overflow = TextOverflow.Ellipsis, fontSize = 11.sp)
                        }
                        TextButton(onClick = { sslWarningUrl = null }) {
                            Text("Dismiss", color = Color.White)
                        }
                    }
                }
            }
        }
    }

    // Multi-Tab Switcher
    if (showTabSwitcher) {
        ModalBottomSheet(onDismissRequest = { showTabSwitcher = false }) {
            Column(modifier = Modifier.fillMaxWidth().padding(16.dp)) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text("Tabs (${tabs.size})", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedButton(onClick = {
                            val next = MobileBrowserTab(title = "Private Tab", url = "https://duckduckgo.com", isPrivate = true)
                            tabs = tabs + next
                            activeTabId = next.id
                            showTabSwitcher = false
                        }) {
                            Text("Private")
                        }
                        Button(onClick = {
                            val next = MobileBrowserTab()
                            tabs = tabs + next
                            activeTabId = next.id
                            showTabSwitcher = false
                        }) {
                            Text("New Tab")
                        }
                    }
                }
                Spacer(Modifier.height(12.dp))
                LazyColumn(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    items(tabs, key = { it.id }) { tab ->
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .clip(RoundedCornerShape(10.dp))
                                .background(
                                    if (tab.id == activeTab.id) MaterialTheme.colorScheme.primary.copy(alpha = 0.18f)
                                    else MaterialTheme.colorScheme.surfaceVariant
                                )
                                .clickable {
                                    activeTabId = tab.id
                                    showTabSwitcher = false
                                }
                                .padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Column(modifier = Modifier.weight(1f)) {
                                Text(
                                    text = if (tab.isPrivate) "Private • ${tab.title}" else tab.title,
                                    fontWeight = FontWeight.SemiBold,
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                                Text(
                                    text = tab.url,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color(0xFF94A3B8),
                                    maxLines = 1,
                                    overflow = TextOverflow.Ellipsis
                                )
                            }
                            IconButton(onClick = {
                                if (tab.isPrivate) {
                                    CookieManager.getInstance().removeSessionCookies(null)
                                    WebStorage.getInstance().deleteAllData()
                                }
                                val remaining = tabs.filterNot { it.id == tab.id }
                                if (remaining.isEmpty()) {
                                    val fresh = MobileBrowserTab()
                                    tabs = listOf(fresh)
                                    activeTabId = fresh.id
                                } else {
                                    tabs = remaining
                                    if (activeTabId == tab.id) activeTabId = remaining.first().id
                                }
                            }) {
                                Icon(Icons.Default.Close, contentDescription = "Close tab")
                            }
                        }
                    }
                }
                Spacer(Modifier.height(16.dp))
            }
        }
    }

    // Browser Tools Menu
    if (showMenuSheet) {
        ModalBottomSheet(onDismissRequest = { showMenuSheet = false }) {
            Column(modifier = Modifier.fillMaxWidth().padding(16.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
                Text("EXORA Mobile", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                Text("Avora Group • The Browser Beyond Browsing", style = MaterialTheme.typography.bodySmall, color = Color(0xFF94A3B8))
                HorizontalDivider(modifier = Modifier.padding(vertical = 8.dp))

                ListItem(
                    headlineContent = { Text("Bookmark This Page") },
                    leadingContent = { Icon(Icons.Default.BookmarkAdd, null) },
                    modifier = Modifier.clickable {
                        scope.launch(Dispatchers.IO) {
                            db.bookmarkDao().upsert(
                                BookmarkEntity(
                                    id = UUID.randomUUID().toString(),
                                    title = activeTab.title,
                                    url = activeTab.url
                                )
                            )
                        }
                        showMenuSheet = false
                    }
                )
                ListItem(
                    headlineContent = { Text("Bookmarks (${bookmarks.size})") },
                    leadingContent = { Icon(Icons.Default.Bookmarks, null) },
                    modifier = Modifier.clickable { showMenuSheet = false; showBookmarksDialog = true }
                )
                ListItem(
                    headlineContent = { Text("History (${history.size})") },
                    leadingContent = { Icon(Icons.Default.History, null) },
                    modifier = Modifier.clickable { showMenuSheet = false; showHistoryDialog = true }
                )
                ListItem(
                    headlineContent = { Text("EXORA Memory (${notes.size})") },
                    leadingContent = { Icon(Icons.Default.NoteAlt, null) },
                    modifier = Modifier.clickable { showMenuSheet = false; showMemoryDialog = true }
                )
                ListItem(
                    headlineContent = { Text("EXORA Bridge Sync") },
                    supportingContent = { Text("End-to-end encrypted Desktop sync") },
                    leadingContent = { Icon(Icons.Default.Sync, null) },
                    modifier = Modifier.clickable { showMenuSheet = false; showBridgeDialog = true }
                )
                ListItem(
                    headlineContent = { Text("About EXORA & Avora Group") },
                    leadingContent = { Icon(Icons.Default.Info, null) },
                    modifier = Modifier.clickable { showMenuSheet = false; showAboutDialog = true }
                )
                Spacer(Modifier.height(12.dp))
            }
        }
    }

    if (showBookmarksDialog) {
        AlertDialog(
            onDismissRequest = { showBookmarksDialog = false },
            title = { Text("Bookmarks") },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 320.dp)) {
                    items(bookmarks, key = { it.id }) { bm ->
                        ListItem(
                            headlineContent = { Text(bm.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            supportingContent = { Text(bm.url, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            trailingContent = {
                                IconButton(onClick = { scope.launch(Dispatchers.IO) { db.bookmarkDao().delete(bm) } }) {
                                    Icon(Icons.Default.Delete, contentDescription = "Delete")
                                }
                            },
                            modifier = Modifier.clickable {
                                navigateTo(bm.url)
                                showBookmarksDialog = false
                            }
                        )
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showBookmarksDialog = false }) { Text("Close") } }
        )
    }

    if (showHistoryDialog) {
        AlertDialog(
            onDismissRequest = { showHistoryDialog = false },
            title = { Text("History") },
            text = {
                LazyColumn(modifier = Modifier.heightIn(max = 320.dp)) {
                    items(history, key = { it.id }) { item ->
                        ListItem(
                            headlineContent = { Text(item.title, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            supportingContent = { Text(item.url, maxLines = 1, overflow = TextOverflow.Ellipsis) },
                            modifier = Modifier.clickable {
                                navigateTo(item.url)
                                showHistoryDialog = false
                            }
                        )
                    }
                }
            },
            dismissButton = {
                TextButton(onClick = { scope.launch(Dispatchers.IO) { db.historyDao().clearAll() } }) {
                    Text("Clear")
                }
            },
            confirmButton = { TextButton(onClick = { showHistoryDialog = false }) { Text("Close") } }
        )
    }

    if (showMemoryDialog) {
        var noteTitle by remember { mutableStateOf(activeTab.title) }
        var noteBody by remember { mutableStateOf("") }
        AlertDialog(
            onDismissRequest = { showMemoryDialog = false },
            title = { Text("EXORA Memory") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    OutlinedTextField(value = noteTitle, onValueChange = { noteTitle = it }, label = { Text("Title") })
                    OutlinedTextField(value = noteBody, onValueChange = { noteBody = it }, label = { Text("Note") })
                    Button(onClick = {
                        if (noteBody.isNotBlank()) {
                            scope.launch(Dispatchers.IO) {
                                db.noteDao().upsert(
                                    NoteEntity(
                                        id = UUID.randomUUID().toString(),
                                        title = noteTitle.ifBlank { "Untitled Note" },
                                        content = noteBody,
                                        sourceUrl = activeTab.url
                                    )
                                )
                            }
                            noteBody = ""
                        }
                    }) { Text("Save to Memory") }
                    LazyColumn(modifier = Modifier.heightIn(max = 180.dp)) {
                        items(notes, key = { it.id }) { n ->
                            ListItem(
                                headlineContent = { Text(n.title) },
                                supportingContent = { Text(n.content, maxLines = 2, overflow = TextOverflow.Ellipsis) }
                            )
                        }
                    }
                }
            },
            confirmButton = { TextButton(onClick = { showMemoryDialog = false }) { Text("Close") } }
        )
    }

    if (showAiSheet) {
        ExoraMobileAiSheet(
            contextTitle = activeTab.title,
            contextUrl = activeTab.url,
            webView = webViewRef,
            serverUrlDefault = VaultCrypto.readBridgeSession(context)?.first ?: "",
            onDismiss = { showAiSheet = false }
        )
    }

    if (showBridgeDialog) {
        ExoraMobileBridgeDialog(
            db = db,
            tabs = tabs,
            bookmarks = bookmarks,
            notes = notes,
            onPulledBookmarks = { imported ->
                scope.launch(Dispatchers.IO) {
                    imported.forEach { db.bookmarkDao().upsert(it) }
                }
            },
            onDismiss = { showBridgeDialog = false }
        )
    }

    if (showAboutDialog) {
        AlertDialog(
            onDismissRequest = { showAboutDialog = false },
            title = { Text("EXORA Browser — Android") },
            text = {
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("The Browser Beyond Browsing.", fontWeight = FontWeight.SemiBold)
                    Text("EXORA is a product of Avora Group, Pakistan.")
                    Text("Founded and led by Mukesh Heerani, Founder & CEO of Avora Group.")
                    Text("Engine: Android Chromium WebView • Persistence: Room • Vault: AndroidKeyStore AES-256-GCM", style = MaterialTheme.typography.bodySmall)
                }
            },
            confirmButton = { TextButton(onClick = { showAboutDialog = false }) { Text("Done") } }
        )
    }
}

@SuppressLint("SetJavaScriptEnabled")
@Composable
fun ExoraAndroidWebView(
    url: String,
    isPrivate: Boolean,
    shieldEnabled: Boolean,
    onWebViewReady: (WebView) -> Unit,
    onProgress: (Int) -> Unit,
    onPageChanged: (String, String, Boolean, Boolean) -> Unit,
    onTrackerBlocked: () -> Unit,
    onSslError: (String) -> Unit
) {
    val context = LocalContext.current
    var pendingFileCallback by remember { mutableStateOf<ValueCallback<Array<Uri>>?>(null) }

    val fileChooserLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        val uris = WebChromeClient.FileChooserParams.parseResult(result.resultCode, result.data)
        pendingFileCallback?.onReceiveValue(uris)
        pendingFileCallback = null
    }

    AndroidView(
        modifier = Modifier.fillMaxSize(),
        factory = { ctx ->
            WebView(ctx).apply {
                settings.apply {
                    javaScriptEnabled = true
                    domStorageEnabled = !isPrivate
                    databaseEnabled = !isPrivate
                    setSupportZoom(true)
                    builtInZoomControls = true
                    displayZoomControls = false
                    useWideViewPort = true
                    loadWithOverviewMode = true
                    mixedContentMode = WebSettings.MIXED_CONTENT_NEVER_ALLOW
                    safeBrowsingEnabled = true
                    cacheMode = if (isPrivate) WebSettings.LOAD_NO_CACHE else WebSettings.LOAD_DEFAULT
                }
                CookieManager.getInstance().setAcceptCookie(!isPrivate)
                setDownloadListener { downloadUrl, userAgent, contentDisposition, mimetype, _ ->
                    if (downloadUrl.startsWith("http://") || downloadUrl.startsWith("https://")) {
                        runCatching {
                            val fileName = URLUtil.guessFileName(downloadUrl, contentDisposition, mimetype)
                            val request = DownloadManager.Request(Uri.parse(downloadUrl)).apply {
                                setMimeType(mimetype)
                                addRequestHeader("User-Agent", userAgent)
                                setTitle(fileName)
                                setDescription("Downloaded by EXORA Browser")
                                setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED)
                                setDestinationInExternalPublicDir(Environment.DIRECTORY_DOWNLOADS, fileName)
                            }
                            val dm = context.getSystemService(Context.DOWNLOAD_SERVICE) as DownloadManager
                            dm.enqueue(request)
                            Toast.makeText(context, "Downloading $fileName", Toast.LENGTH_SHORT).show()
                        }.onFailure {
                            Toast.makeText(context, "Download failed: ${it.message}", Toast.LENGTH_SHORT).show()
                        }
                    }
                }
                webChromeClient = object : WebChromeClient() {
                    override fun onProgressChanged(view: WebView?, newProgress: Int) {
                        onProgress(newProgress)
                    }

                    override fun onShowFileChooser(
                        webView: WebView?,
                        filePathCallback: ValueCallback<Array<Uri>>?,
                        fileChooserParams: FileChooserParams?
                    ): Boolean {
                        pendingFileCallback?.onReceiveValue(null)
                        pendingFileCallback = filePathCallback
                        val chooserIntent = runCatching {
                            fileChooserParams?.createIntent()
                        }.getOrNull() ?: Intent(Intent.ACTION_GET_CONTENT).apply {
                            addCategory(Intent.CATEGORY_OPENABLE)
                            type = "*/*"
                        }
                        return try {
                            fileChooserLauncher.launch(chooserIntent)
                            true
                        } catch (_: ActivityNotFoundException) {
                            pendingFileCallback = null
                            false
                        }
                    }
                }
                webViewClient = object : WebViewClient() {
                    override fun shouldInterceptRequest(
                        view: WebView?,
                        request: WebResourceRequest?
                    ): WebResourceResponse? {
                        val reqUrl = request?.url?.toString()
                        val pageHost = runCatching { Uri.parse(url).host?.lowercase() }.getOrNull()
                        if (shieldEnabled && TrackerBlocker.isTrackerRequest(reqUrl, pageHost)) {
                            onTrackerBlocked()
                            return WebResourceResponse("text/plain", "utf-8", ByteArrayInputStream(ByteArray(0)))
                        }
                        return super.shouldInterceptRequest(view, request)
                    }

                    override fun onReceivedSslError(
                        view: WebView?,
                        handler: SslErrorHandler?,
                        error: SslError?
                    ) {
                        handler?.cancel()
                        onSslError(error?.url ?: url)
                    }

                    override fun onPageFinished(view: WebView?, finishedUrl: String?) {
                        super.onPageFinished(view, finishedUrl)
                        val resolvedUrl = finishedUrl ?: url
                        view?.tag = resolvedUrl
                        onPageChanged(
                            resolvedUrl,
                            view?.title.orEmpty(),
                            view?.canGoBack() ?: false,
                            view?.canGoForward() ?: false
                        )
                    }
                }
                tag = url
                loadUrl(url)
                onWebViewReady(this)
            }
        },
        update = { view ->
            if (view.tag != url && (url.startsWith("http://") || url.startsWith("https://"))) {
                view.tag = url
                view.loadUrl(url)
            }
        }
    )
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ExoraMobileAiSheet(
    contextTitle: String,
    contextUrl: String,
    webView: WebView?,
    serverUrlDefault: String,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    var serverUrl by remember { mutableStateOf(serverUrlDefault) }
    var prompt by remember { mutableStateOf("") }
    var includePage by remember { mutableStateOf(false) }
    var responseText by remember { mutableStateOf("") }
    var errorText by remember { mutableStateOf<String?>(null) }
    var isStreaming by remember { mutableStateOf(false) }

    val speechLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.StartActivityForResult()
    ) { result ->
        if (result.resultCode == Activity.RESULT_OK) {
            val spoken = result.data?.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS)?.firstOrNull()
            if (!spoken.isNullOrBlank()) {
                prompt = if (prompt.isBlank()) spoken else "$prompt $spoken"
            }
        }
    }

    fun launchSpeechRecognizer() {
        val intent = Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH).apply {
            putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
            putExtra(RecognizerIntent.EXTRA_PROMPT, "Speak to EXORA AI")
        }
        runCatching { speechLauncher.launch(intent) }.onFailure {
            errorText = "Speech recognition unavailable on this device."
        }
    }

    val micPermissionLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.RequestPermission()
    ) { granted ->
        if (granted) launchSpeechRecognizer()
        else errorText = "Microphone permission is required for voice prompts."
    }

    ModalBottomSheet(onDismissRequest = onDismiss) {
        Column(
            modifier = Modifier.fillMaxWidth().padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(10.dp)
        ) {
            Text("EXORA AI", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
            OutlinedTextField(
                value = serverUrl,
                onValueChange = { serverUrl = it },
                label = { Text("EXORA Backend HTTPS URL") },
                singleLine = true,
                modifier = Modifier.fillMaxWidth()
            )
            Row(
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.SpaceBetween,
                modifier = Modifier.fillMaxWidth()
            ) {
                Text("Include current page text", style = MaterialTheme.typography.bodyMedium)
                Switch(checked = includePage, onCheckedChange = { includePage = it })
            }
            OutlinedTextField(
                value = prompt,
                onValueChange = { prompt = it },
                label = { Text("Ask EXORA AI...") },
                modifier = Modifier.fillMaxWidth(),
                trailingIcon = {
                    IconButton(onClick = {
                        val hasPerm = ContextCompat.checkSelfPermission(
                            context,
                            Manifest.permission.RECORD_AUDIO
                        ) == PackageManager.PERMISSION_GRANTED
                        if (hasPerm) launchSpeechRecognizer()
                        else micPermissionLauncher.launch(Manifest.permission.RECORD_AUDIO)
                    }) {
                        Icon(Icons.Default.Mic, contentDescription = "Voice Input")
                    }
                }
            )
            errorText?.let {
                Text(it, color = Color(0xFFF87171), style = MaterialTheme.typography.bodySmall)
            }
            if (responseText.isNotEmpty()) {
                Surface(
                    color = MaterialTheme.colorScheme.surfaceVariant,
                    shape = RoundedCornerShape(10.dp),
                    modifier = Modifier.fillMaxWidth().heightIn(max = 220.dp)
                ) {
                    Text(responseText, modifier = Modifier.padding(12.dp), style = MaterialTheme.typography.bodySmall)
                }
            }
            Button(
                enabled = !isStreaming && serverUrl.isNotBlank() && prompt.isNotBlank(),
                onClick = {
                    errorText = null
                    responseText = ""
                    isStreaming = true
                    if (includePage && webView != null) {
                        webView.evaluateJavascript("(document.body && document.body.innerText) ? document.body.innerText : ''") { raw ->
                            val decoded = runCatching { JSONArray("[$raw]").optString(0) }.getOrDefault("")
                            scope.launch {
                                val res = BridgeApiClient.askExoraAi(
                                    serverUrl = serverUrl,
                                    prompt = prompt,
                                    pageTitle = contextTitle,
                                    pageUrl = contextUrl,
                                    extractedText = decoded,
                                    usePageContext = true
                                ) { chunk -> responseText += chunk }
                                isStreaming = false
                                res.onFailure { errorText = it.message }
                            }
                        }
                    } else {
                        scope.launch {
                            val res = BridgeApiClient.askExoraAi(
                                serverUrl = serverUrl,
                                prompt = prompt,
                                pageTitle = contextTitle,
                                pageUrl = contextUrl,
                                extractedText = "",
                                usePageContext = false
                            ) { chunk -> responseText += chunk }
                            isStreaming = false
                            res.onFailure { errorText = it.message }
                        }
                    }
                },
                modifier = Modifier.fillMaxWidth()
            ) {
                Text(if (isStreaming) "Thinking..." else "Send to EXORA AI")
            }
            Spacer(Modifier.height(12.dp))
        }
    }
}

@Composable
fun ExoraMobileBridgeDialog(
    db: ExoraDatabase,
    tabs: List<MobileBrowserTab>,
    bookmarks: List<BookmarkEntity>,
    notes: List<NoteEntity>,
    onPulledBookmarks: (List<BookmarkEntity>) -> Unit,
    onDismiss: () -> Unit
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val saved = remember { VaultCrypto.readBridgeSession(context) }

    var serverUrl by remember { mutableStateOf(saved?.first ?: "") }
    var email by remember { mutableStateOf(saved?.second ?: "") }
    var token by remember { mutableStateOf(saved?.third ?: "") }
    var password by remember { mutableStateOf("") }
    var deviceName by remember { mutableStateOf("EXORA Android") }
    var status by remember { mutableStateOf<String?>(null) }

    AlertDialog(
        onDismissRequest = onDismiss,
        title = { Text("EXORA Bridge Sync") },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                OutlinedTextField(value = serverUrl, onValueChange = { serverUrl = it }, label = { Text("Bridge Server URL") }, singleLine = true)
                OutlinedTextField(value = email, onValueChange = { email = it }, label = { Text("Account Email") }, singleLine = true)
                if (token.isBlank()) {
                    OutlinedTextField(
                        value = password,
                        onValueChange = { password = it },
                        label = { Text("Account Password") },
                        visualTransformation = PasswordVisualTransformation(),
                        singleLine = true
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            scope.launch {
                                val res = BridgeApiClient.loginOrRegister(serverUrl, false, email, password, email.substringBefore("@"))
                                if (res.ok && !res.token.isNullOrBlank()) {
                                    token = res.token
                                    VaultCrypto.saveBridgeSession(context, serverUrl, email, res.token)
                                    status = "Signed in as ${res.email}"
                                } else {
                                    status = res.error
                                }
                            }
                        }) { Text("Sign In") }
                        OutlinedButton(onClick = {
                            scope.launch {
                                val res = BridgeApiClient.loginOrRegister(serverUrl, true, email, password, email.substringBefore("@"))
                                if (res.ok && !res.token.isNullOrBlank()) {
                                    token = res.token
                                    VaultCrypto.saveBridgeSession(context, serverUrl, email, res.token)
                                    status = "Registered & linked"
                                } else {
                                    status = res.error
                                }
                            }
                        }) { Text("Register") }
                    }
                } else {
                    OutlinedTextField(
                        value = deviceName,
                        onValueChange = { deviceName = it },
                        label = { Text("Device Name") },
                        singleLine = true
                    )
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        Button(onClick = {
                            scope.launch {
                                val tabArr = JSONArray().apply {
                                    tabs.filterNot { it.isPrivate }.forEach {
                                        put(JSONObject().apply { put("title", it.title); put("url", it.url) })
                                    }
                                }
                                val res = BridgeApiClient.pushSync(serverUrl, token, deviceName, tabArr)
                                status = if (res.ok) "Encrypted sync pushed (${res.snapshotId})" else res.error
                            }
                        }) { Text("Push") }
                        OutlinedButton(onClick = {
                            scope.launch {
                                val res = BridgeApiClient.pullSync(serverUrl, token)
                                if (res.ok && res.bundle != null) {
                                    val arr = res.bundle.optJSONArray("bookmarks") ?: JSONArray()
                                    val imported = buildList {
                                        for (i in 0 until arr.length()) {
                                            val obj = arr.optJSONObject(i) ?: continue
                                            add(
                                                BookmarkEntity(
                                                    id = obj.optString("id", UUID.randomUUID().toString()),
                                                    title = obj.optString("title", "Bookmark"),
                                                    url = obj.optString("url", "https://duckduckgo.com"),
                                                    folder = "Synced"
                                                )
                                            )
                                        }
                                    }
                                    onPulledBookmarks(imported)
                                    status = "Pulled ${imported.size} bookmarks (${res.snapshotId})"
                                } else {
                                    status = res.error
                                }
                            }
                        }) { Text("Pull") }
                    }
                    TextButton(onClick = {
                        VaultCrypto.clearBridgeSession(context)
                        token = ""
                        status = "Signed out"
                    }) { Text("Sign Out") }
                }
                status?.let { Text(it, style = MaterialTheme.typography.bodySmall) }
            }
        },
        confirmButton = { TextButton(onClick = onDismiss) { Text("Close") } }
    )
}
