package com.signal_lost

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.weight
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.Alignment
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.common.MediaItem
import androidx.media3.common.Player
import androidx.media3.exoplayer.ExoPlayer
import java.util.concurrent.Executors

private val TerminalBackground = Color(0xFF050A07)
private val PanelBackground = Color(0xFF08130B)
private val Phosphor = Color(0xFFB8E8BF)
private val MutedPhosphor = Color(0xFF66836B)
private val TerminalBorder = Color(0xFF294331)

class MainActivity : ComponentActivity() {
    private lateinit var player: ExoPlayer
    private val io = Executors.newSingleThreadExecutor()

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        player = ExoPlayer.Builder(this).build().apply {
            setAudioAttributes(AudioAttributes.Builder().setUsage(C.USAGE_MEDIA).setContentType(C.AUDIO_CONTENT_TYPE_MUSIC).build(), true)
            setHandleAudioBecomingNoisy(true)
        }
        setContent {
            MaterialTheme {
                SignalLostApp(
                    player = player,
                    onScan = ::scanDirectory,
                    onPlay = ::play,
                    onStop = { player.stop() }
                )
            }
        }
    }

    private fun scanDirectory(onResult: (Result<List<RadioStation>>) -> Unit) {
        io.execute {
            val result = runCatching { RadioBrowserApi().search() }
            runOnUiThread { onResult(result) }
        }
    }

    private fun play(station: RadioStation) {
        player.setMediaItem(MediaItem.fromUri(station.streamUrl))
        player.prepare()
        player.play()
    }

    override fun onDestroy() {
        player.release()
        io.shutdownNow()
        super.onDestroy()
    }
}

@Composable
private fun SignalLostApp(
    player: ExoPlayer,
    onScan: ((Result<List<RadioStation>>) -> Unit) -> Unit,
    onPlay: (RadioStation) -> Unit,
    onStop: () -> Unit
) {
    var section by remember { mutableStateOf("RECEIVER") }
    var stations by remember { mutableStateOf(emptyList<RadioStation>()) }
    var selected by remember { mutableIntStateOf(-1) }
    var status by remember { mutableStateOf("DIRECTORY STANDBY") }
    var scanning by remember { mutableStateOf(false) }
    var playbackState by remember { mutableIntStateOf(player.playbackState) }
    var isPlaying by remember { mutableStateOf(player.isPlaying) }

    DisposableEffect(player) {
        val listener = object : Player.Listener {
            override fun onPlaybackStateChanged(state: Int) {
                playbackState = state
            }
            override fun onIsPlayingChanged(playing: Boolean) {
                isPlaying = playing
            }
            override fun onPlayerError(error: androidx.media3.common.PlaybackException) {
                status = "STREAM ERROR // " + error.errorCodeName
                isPlaying = false
            }
        }
        player.addListener(listener)
        onDispose { player.removeListener(listener) }
    }

    Surface(modifier = Modifier.fillMaxSize(), color = TerminalBackground) {
        Column(
            modifier = Modifier.fillMaxSize().padding(horizontal = 16.dp, vertical = 18.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                Text("S//L", color = Phosphor, fontFamily = FontFamily.Monospace,
                    modifier = Modifier.border(1.dp, MutedPhosphor).padding(10.dp))
                Column(modifier = Modifier.weight(1f)) {
                    Text("SIGNAL//LOST", color = Phosphor, fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold, fontSize = 19.sp)
                    Text("GLOBAL RADIO INTERCEPTION SYSTEM", color = MutedPhosphor,
                        fontFamily = FontFamily.Monospace, fontSize = 8.sp, letterSpacing = 1.sp)
                }
                Text("● ONLINE", color = Phosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp)
            }

            Row(
                modifier = Modifier.fillMaxWidth().border(1.dp, TerminalBorder),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                listOf("MAP", "SCANNER", "RECEIVER", "ARCHIVE", "SYSTEM").forEach { item ->
                    TextButton(onClick = { section = item }) {
                        Text(item, color = if (section == item) Phosphor else MutedPhosphor,
                            fontFamily = FontFamily.Monospace, fontSize = 9.sp)
                    }
                }
            }

            if (section == "RECEIVER") {
                Column(
                    modifier = Modifier.fillMaxWidth().weight(1f)
                        .border(1.dp, TerminalBorder).background(PanelBackground).padding(16.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text("SYS://RECEIVER", color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp)
                    Text("GLOBAL TRANSMISSION DECK", color = Phosphor,
                        fontFamily = FontFamily.Monospace, fontWeight = FontWeight.Medium, fontSize = 17.sp)
                    Text("SIGNAL STATUS", color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp)
                    Text(
                        text = when {
                            isPlaying -> "SIGNAL ACQUIRED"
                            playbackState == Player.STATE_BUFFERING -> "BUFFERING"
                            scanning -> "SCANNING DIRECTORY"
                            else -> status
                        },
                        color = Phosphor, fontFamily = FontFamily.Monospace, fontSize = 14.sp
                    )
                    Text(stations.getOrNull(selected)?.name ?: "NO TARGET SELECTED",
                        color = Phosphor, fontSize = 16.sp)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        TerminalAction("SCAN DIRECTORY", enabled = !scanning) {
                            scanning = true
                            status = "CONTACTING RADIO BROWSER"
                            onScan { result ->
                                scanning = false
                                result.onSuccess {
                                    stations = it
                                    selected = if (it.isEmpty()) -1 else 0
                                    status = it.size.toString() + " TRANSMISSIONS INDEXED"
                                }.onFailure {
                                    status = "DIRECTORY UNAVAILABLE // " + (it.message ?: "UNKNOWN ERROR")
                                }
                            }
                        }
                        TerminalAction("STOP", enabled = isPlaying || playbackState == Player.STATE_BUFFERING, onClick = onStop)
                    }
                    Text("AVAILABLE TRANSMISSIONS // " + stations.size,
                        color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp)
                    LazyColumn(
                        modifier = Modifier.fillMaxWidth().weight(1f),
                        verticalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        items(stations, key = { it.id }) { station ->
                            Column(
                                modifier = Modifier.fillMaxWidth()
                                    .border(1.dp, if (stations.indexOf(station) == selected) MutedPhosphor else TerminalBorder)
                                    .clickable {
                                        selected = stations.indexOf(station)
                                        status = "ESTABLISHING STREAM"
                                        onPlay(station)
                                    }.padding(10.dp)
                            ) {
                                Text(station.name, color = Phosphor,
                                    fontFamily = FontFamily.Monospace, fontSize = 12.sp)
                                Text(
                                    listOfNotNull(
                                        station.country, station.codec,
                                        station.bitrate.takeIf { it > 0 }?.let { it.toString() + " KBPS" }
                                    ).joinToString(" // "),
                                    color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp
                                )
                            }
                        }
                    }
                    Text("DIRECT HTTPS STREAM // RADIO BROWSER", color = MutedPhosphor,
                        fontFamily = FontFamily.Monospace, fontSize = 8.sp)
                }
            } else {
                Column(
                    modifier = Modifier.fillMaxWidth().weight(1f)
                        .border(1.dp, TerminalBorder).background(PanelBackground).padding(20.dp),
                    verticalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Text("SYS://" + section, color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 9.sp)
                    Text(
                        when (section) {
                            "MAP" -> "WORLDWIDE FREQUENCY FIELD"
                            "SCANNER" -> "BLACK CHANNEL"
                            "ARCHIVE" -> "INTERCEPTION ARCHIVE"
                            else -> "SYSTEM CONFIGURATION"
                        },
                        color = Phosphor, fontFamily = FontFamily.Monospace, fontSize = 18.sp
                    )
                    Text("MODULE NOT YET PORTED", color = MutedPhosphor,
                        fontFamily = FontFamily.Monospace, fontSize = 10.sp)
                }
            }
        }
    }
}

@Composable
private fun TerminalAction(label: String, enabled: Boolean = true, onClick: () -> Unit) {
    TextButton(
        onClick = onClick,
        enabled = enabled,
        modifier = Modifier.border(1.dp, if (enabled) TerminalBorder else TerminalBackground)
    ) {
        Text(label, color = if (enabled) Phosphor else MutedPhosphor,
            fontFamily = FontFamily.Monospace, fontSize = 9.sp)
    }
}
