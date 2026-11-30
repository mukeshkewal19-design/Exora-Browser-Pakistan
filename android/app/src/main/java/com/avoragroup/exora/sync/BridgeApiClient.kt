package com.avoragroup.exora.sync

import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

data class BridgeAuthResult(
    val ok: Boolean,
    val token: String? = null,
    val email: String? = null,
    val displayName: String? = null,
    val error: String? = null
)

data class BridgeSyncResult(
    val ok: Boolean,
    val snapshotId: String? = null,
    val bundle: JSONObject? = null,
    val error: String? = null
)

/**
 * Shared API contract client connecting EXORA Mobile (Android) to EXORA Bridge & EXORA AI backend.
 */
object BridgeApiClient {
    private fun cleanBase(serverUrl: String): String =
        serverUrl.trim().trimEnd('/')

    suspend fun loginOrRegister(
        serverUrl: String,
        isRegister: Boolean,
        email: String,
        password: String,
        displayName: String
    ): BridgeAuthResult = withContext(Dispatchers.IO) {
        val base = cleanBase(serverUrl)
        if (!base.startsWith("https://") && !base.startsWith("http://10.0.2.2")) {
            return@withContext BridgeAuthResult(
                ok = false,
                error = "EXORA Bridge requires an HTTPS server URL (or Android emulator localhost)."
            )
        }
        val endpoint = if (isRegister) "$base/api/bridge/register" else "$base/api/bridge/login"
        val body = JSONObject().apply {
            put("email", email.trim())
            put("password", password)
            if (isRegister) {
                put("displayName", displayName.trim().ifBlank { email.substringBefore("@") })
            }
        }
        runCatching {
            val conn = (URL(endpoint).openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 12000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = JSONObject(text.ifBlank { "{}" })
            if (code in 200..299) {
                val account = json.optJSONObject("account")
                BridgeAuthResult(
                    ok = true,
                    token = json.optString("token"),
                    email = account?.optString("email") ?: email,
                    displayName = account?.optString("displayName") ?: displayName
                )
            } else {
                BridgeAuthResult(ok = false, error = json.optString("error", "Authentication failed ($code)"))
            }
        }.getOrElse { err ->
            BridgeAuthResult(ok = false, error = err.message ?: "Network error")
        }
    }

    suspend fun pushSync(
        serverUrl: String,
        token: String,
        deviceName: String,
        tabs: JSONArray
    ): BridgeSyncResult = withContext(Dispatchers.IO) {
        val base = cleanBase(serverUrl)
        val body = JSONObject().apply {
            put("deviceName", deviceName.ifBlank { "EXORA Android" })
            put("platform", "android-mobile")
            put("tabs", tabs)
        }
        runCatching {
            val conn = (URL("$base/api/bridge/push").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 12000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $token")
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = JSONObject(text.ifBlank { "{}" })
            if (code in 200..299) {
                val snapshot = json.optJSONObject("snapshot")
                BridgeSyncResult(ok = true, snapshotId = snapshot?.optString("id"))
            } else {
                BridgeSyncResult(ok = false, error = json.optString("error", "Push failed ($code)"))
            }
        }.getOrElse { err ->
            BridgeSyncResult(ok = false, error = err.message ?: "Network error")
        }
    }

    suspend fun pullSync(
        serverUrl: String,
        token: String
    ): BridgeSyncResult = withContext(Dispatchers.IO) {
        val base = cleanBase(serverUrl)
        val body = JSONObject()
        runCatching {
            val conn = (URL("$base/api/bridge/pull").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 12000
                readTimeout = 15000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
                setRequestProperty("Authorization", "Bearer $token")
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            val stream = if (code in 200..299) conn.inputStream else conn.errorStream
            val text = stream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
            val json = JSONObject(text.ifBlank { "{}" })
            if (code in 200..299) {
                BridgeSyncResult(
                    ok = true,
                    snapshotId = json.optString("snapshotId"),
                    bundle = json.optJSONObject("bundle")
                )
            } else {
                BridgeSyncResult(ok = false, error = json.optString("error", "Pull failed ($code)"))
            }
        }.getOrElse { err ->
            BridgeSyncResult(ok = false, error = err.message ?: "Network error")
        }
    }

    suspend fun askExoraAi(
        serverUrl: String,
        prompt: String,
        pageTitle: String,
        pageUrl: String,
        extractedText: String,
        usePageContext: Boolean,
        onChunk: (String) -> Unit
    ): Result<Unit> = withContext(Dispatchers.IO) {
        if (usePageContext && extractedText.trim().length < 20) {
            return@withContext Result.failure(
                IllegalStateException("Page text could not be extracted from the active tab; EXORA AI will not guess page contents.")
            )
        }
        val base = cleanBase(serverUrl)
        val body = JSONObject().apply {
            put("prompt", prompt)
            put("taskType", "chat")
            put("contextMode", if (usePageContext) "current_page" else "none")
            put("contextPages", JSONArray().apply {
                if (usePageContext) {
                    put(JSONObject().apply {
                        put("title", pageTitle)
                        put("url", pageUrl)
                        put("content", extractedText.take(12000))
                    })
                }
            })
        }
        runCatching {
            val conn = (URL("$base/api/ai/stream").openConnection() as HttpURLConnection).apply {
                requestMethod = "POST"
                connectTimeout = 15000
                readTimeout = 45000
                doOutput = true
                setRequestProperty("Content-Type", "application/json")
            }
            OutputStreamWriter(conn.outputStream).use { it.write(body.toString()) }
            val code = conn.responseCode
            if (code !in 200..299) {
                val errText = conn.errorStream?.bufferedReader()?.use(BufferedReader::readText).orEmpty()
                val errMsg = runCatching { JSONObject(errText).optString("error") }.getOrNull()
                error(errMsg?.ifBlank { null } ?: "AI request failed ($code)")
            }
            BufferedReader(InputStreamReader(conn.inputStream)).use { reader ->
                while (true) {
                    val line = reader.readLine() ?: break
                    if (line.startsWith("data:")) {
                        val raw = line.removePrefix("data:").trim()
                        if (raw.isBlank()) continue
                        val event = runCatching { JSONObject(raw) }.getOrNull() ?: continue
                        val chunk = event.optString("text")
                        if (chunk.isNotEmpty()) {
                            onChunk(chunk)
                        }
                        if (event.optString("error").isNotEmpty()) {
                            error(event.getString("error"))
                        }
                    }
                }
            }
        }
    }
}
