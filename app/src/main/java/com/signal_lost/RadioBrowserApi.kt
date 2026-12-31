package com.signal_lost

import org.json.JSONArray
import java.net.HttpURLConnection
import java.net.URL

class RadioBrowserApi {
    private val servers = listOf(
        "https://de1.api.radio-browser.info",
        "https://all.api.radio-browser.info"
    )

    fun search(limit: Int = 60): List<RadioStation> {
        val query = "/json/stations/search?hidebroken=true&is_https=true&order=clickcount&reverse=true&limit=$limit"
        var lastError: Exception? = null

        for (server in servers) {
            try {
                val connection = (URL(server + query).openConnection() as HttpURLConnection).apply {
                    requestMethod = "GET"
                    connectTimeout = 10_000
                    readTimeout = 15_000
                    setRequestProperty("User-Agent", "SIGNAL-LOST/0.1 Android")
                    setRequestProperty("Accept", "application/json")
                }

                try {
                    if (connection.responseCode !in 200..299) {
                        throw IllegalStateException("Directory returned HTTP ${connection.responseCode}")
                    }
                    val body = connection.inputStream.bufferedReader().use { it.readText() }
                    return parseStations(JSONArray(body))
                } finally {
                    connection.disconnect()
                }
            } catch (error: Exception) {
                lastError = error
            }
        }

        throw IllegalStateException(
            lastError?.message ?: "Radio directory is currently unavailable.",
            lastError
        )
    }

    private fun parseStations(json: JSONArray): List<RadioStation> = buildList {
        for (index in 0 until json.length()) {
            val item = json.optJSONObject(index) ?: continue
            val stream = item.optString("url_resolved").ifBlank {
                item.optString("url")
            }
            val id = item.optString("stationuuid")
            if (id.isBlank() || stream.isBlank() || !stream.startsWith("https://")) continue

            add(
                RadioStation(
                    id = id,
                    name = item.optString("name").ifBlank { "UNKNOWN STATION" },
                    streamUrl = stream,
                    country = item.optString("country").takeIf(String::isNotBlank),
                    state = item.optString("state").takeIf(String::isNotBlank),
                    language = item.optString("language").takeIf(String::isNotBlank),
                    tags = item.optString("tags").takeIf(String::isNotBlank),
                    codec = item.optString("codec").takeIf(String::isNotBlank),
                    bitrate = item.optInt("bitrate", 0)
                )
            )
        }
    }
}
