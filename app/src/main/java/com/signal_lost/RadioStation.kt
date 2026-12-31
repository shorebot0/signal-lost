package com.signal_lost

data class RadioStation(
    val id: String,
    val name: String,
    val streamUrl: String,
    val country: String?,
    val state: String?,
    val language: String?,
    val tags: String?,
    val codec: String?,
    val bitrate: Int
)
