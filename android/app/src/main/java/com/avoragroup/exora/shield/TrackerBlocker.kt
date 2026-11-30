package com.avoragroup.exora.shield

import android.net.Uri

/**
 * EXORA Shield tracker & telemetry blocker for Android Chromium WebView.
 * Evaluates sub-resource requests inside shouldInterceptRequest.
 */
object TrackerBlocker {
    private val blockedHosts = setOf(
        "doubleclick.net",
        "googlesyndication.com",
        "google-analytics.com",
        "googletagmanager.com",
        "facebook.net",
        "connect.facebook.net",
        "scorecardresearch.com",
        "quantserve.com",
        "taboola.com",
        "outbrain.com",
        "adnxs.com",
        "criteo.com",
        "hotjar.com",
        "mixpanel.com",
        "segment.io",
        "amplitude.com",
        "adsrvr.org",
        "pubmatic.com",
        "rubiconproject.com"
    )

    fun isTrackerRequest(urlString: String?, pageHost: String?): Boolean {
        if (urlString.isNullOrBlank()) return false
        val uri = runCatching { Uri.parse(urlString) }.getOrNull() ?: return false
        val host = uri.host?.lowercase() ?: return false
        if (pageHost != null && (host == pageHost || host.endsWith(".$pageHost"))) {
            return false
        }
        return blockedHosts.any { tracker ->
            host == tracker || host.endsWith(".$tracker")
        }
    }
}
