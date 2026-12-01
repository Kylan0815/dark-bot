const express = require('express');
const app = express();
const PORT = process.env.PORT || 3000;
app.get('/', (req, res) => res.send('Dark-Bot läuft! ✅'));
app.listen(PORT, () => console.log('Server läuft auf Port ' + PORT));

const { default: makeWASocket, useMultiFileAuthState, DisconnectReason } = require('@whiskeysockets/baileys');
const pino = require('pino');

async function startBot() {
    const { state, saveCreds } = await useMultiFileAuthState('auth');
    
    const sock = makeWASocket({
        auth: state,
        logger: pino({ level: 'silent' }),
        printQRInTerminal: true
    });

    sock.ev.on('creds.update', saveCreds);

    // Pairing Code - deine Nummer hier eintragen, ohne + , z.B. 491512345678
    if (!sock.authState.creds.registered) {
        const phoneNumber = process.env.PHONE_NUMBER || "491512345678";
        setTimeout(async () => {
            try {
                const code = await sock.requestPairingCode(phoneNumber);
                console.log("PAIRING CODE:", code);
            } catch (e) {
                console.log("Pairing Fehler:", e);
            }
        }, 3000);
    }

    sock.ev.on('connection.update', (update) => {
        const { connection, lastDisconnect } = update;
        if (connection === 'close') {
            const shouldReconnect = lastDisconnect?.error?.output?.statusCode !== DisconnectReason.loggedOut;
            console.log('Verbindung geschlossen, neu starten...', shouldReconnect);
            if (shouldReconnect) startBot();
        } else if (connection === 'open') {
            console.log('✅ DARK-BOT IST ONLINE!');
        }
    });

    sock.ev.on('messages.upsert', async ({ messages }) => {
        const msg = messages[0];
        if (!msg.message || msg.key.fromMe) return;
        
        const from = msg.key.remoteJid;
        const text = msg.message.conversation || msg.message.extendedTextMessage?.text || "";
        
        if (text === ".menu" || text === ".help") {
            await sock.sendMessage(from, { text: `*DARK-BOT MENU*\n\n.menu - Menü anzeigen\n.ping - Bot testen\n.hallo - Begrüßung\n\n_Dark Bot by Aydin_` });
        }
        if (text === ".ping") {
            await sock.sendMessage(from, { text: "Pong! ✅ Bot läuft!" });
        }
        if (text === ".hallo") {
            await sock.sendMessage(from, { text: "Hallo! 👋 Ich bin Dark-Bot" });
        }
    });
}

startBot();
