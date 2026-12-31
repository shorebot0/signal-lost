package com.signal_lost

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.shape.RectangleShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp

private val TerminalBackground = Color(0xFF050A07)
private val PanelBackground = Color(0xFF08130B)
private val Phosphor = Color(0xFFB8E8BF)
private val MutedPhosphor = Color(0xFF66836B)
private val TerminalBorder = Color(0xFF294331)

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme {
                SignalLostApp()
            }
        }
    }
}

@Composable
private fun SignalLostApp() {
    var section by rememberSaveable { mutableStateOf("MAP") }

    Surface(
        modifier = Modifier.fillMaxSize(),
        color = TerminalBackground
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .padding(horizontal = 18.dp, vertical = 20.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
            Row(
                modifier = Modifier.fillMaxWidth(),
                verticalAlignment = Alignment.CenterVertically,
                horizontalArrangement = Arrangement.spacedBy(12.dp)
            ) {
                Text(
                    text = "S//L",
                    color = Phosphor,
                    fontFamily = FontFamily.Monospace,
                    modifier = Modifier.border(1.dp, MutedPhosphor, RectangleShape).padding(12.dp)
                )
                Column(modifier = Modifier.weight(1f)) {
                    Text(
                        text = "SIGNAL//LOST",
                        color = Phosphor,
                        fontFamily = FontFamily.Monospace,
                        fontWeight = FontWeight.Bold,
                        fontSize = 20.sp
                    )
                    Text(
                        text = "GLOBAL RADIO INTERCEPTION SYSTEM",
                        color = MutedPhosphor,
                        fontFamily = FontFamily.Monospace,
                        fontSize = 9.sp,
                        letterSpacing = 1.5.sp
                    )
                }
                Text("● ONLINE", color = Phosphor, fontFamily = FontFamily.Monospace, fontSize = 10.sp)
            }

            Row(
                modifier = Modifier.fillMaxWidth().border(1.dp, TerminalBorder),
                horizontalArrangement = Arrangement.SpaceEvenly
            ) {
                listOf("MAP", "SCANNER", "RECEIVER", "ARCHIVE", "SYSTEM").forEach { item ->
                    TextButton(onClick = { section = item }) {
                        Text(
                            text = item,
                            color = if (section == item) Phosphor else MutedPhosphor,
                            fontFamily = FontFamily.Monospace,
                            fontSize = 10.sp
                        )
                    }
                }
            }

            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .border(1.dp, TerminalBorder)
                    .background(PanelBackground)
                    .padding(22.dp),
                verticalArrangement = Arrangement.spacedBy(14.dp)
            ) {
                Text("SYS://$section", color = MutedPhosphor, fontFamily = FontFamily.Monospace, fontSize = 10.sp)
                Text(
                    text = when (section) {
                        "MAP" -> "WORLDWIDE FREQUENCY FIELD"
                        "SCANNER" -> "BLACK CHANNEL"
                        "RECEIVER" -> "GLOBAL TRANSMISSION DECK"
                        "ARCHIVE" -> "INTERCEPTION ARCHIVE"
                        else -> "SYSTEM CONFIGURATION"
                    },
                    color = Phosphor,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 18.sp,
                    fontWeight = FontWeight.Medium
                )
                Text(
                    text = "NATIVE ANDROID PORT // FOUNDATION BUILD",
                    color = MutedPhosphor,
                    fontFamily = FontFamily.Monospace,
                    fontSize = 10.sp
                )
            }
        }
    }
}
