# dark-bot
const { default: makeWASocket, useMultiFileAuthState, downloadMediaMessage } = require('@whiskeysockets/baileys');
const fs = require('fs');
const pino = require('pino');
const sharp = require('sharp');
const OWNER = process.env.PHONE_NUMBER + '@s.whatsapp.net';
async function start() {
  const { state, saveCreds } = await useMultiFileAuthState('auth');
  const sock = makeWASocket({ auth: state, logger: pino({ level: 'silent' }) });
  sock.ev.on('creds.update', saveCreds);

  let users = fs.existsSync('./users.json') ? JSON.parse(fs.readFileSync('./users.json')) : {};
  let bans = fs.existsSync('./bans.json') ? JSON.parse(fs.readFileSync('./bans.json')) : [];
  let regeln = fs.existsSync('./regeln.txt') ? fs.readFileSync('./regeln.txt', 'utf8') : 'Keine Regeln gesetzt.';

  const save = () => {
    fs.writeFileSync('./users.json', JSON.stringify(users, null, 2));
    fs.writeFileSync('./bans.json', JSON.stringify(bans));
  };

  const getUser = (id) => {
    if (!users[id]) {
      users[id] = {
        name: 'Kein Name',
        geld: 100,
        fische: 0,
        angelLevel: 1,
        firma: null,
        booster: { daily: 0, work: 0, firma: 0 },
        warns: [],
        invest: null,
        kopfgeld: 0,
        lastDaily: 0
      };
    }
    return users[id];
  };

  const needGeld = async (from, u, b) => {
    if (!b || b <= 0) {
      await sock.sendMessage(from, { text: '❌ Gib einen Betrag an! z.B. \\casino 100' });
      return true;
    }
    if (u.geld < b) {
      await sock.sendMessage(from, { text: '❌ Nicht genug Geld!' });
      return true;
    }
    return false;
  };

  sock.ev.on('messages.upsert', async ({ messages }) => {
    const m = messages[0];
    if (!m.message || m.key.fromMe) return;
    const from = m.key.remoteJid;
    const text = m.message.conversation || m.message.extendedTextMessage?.text || m.message.imageMessage?.caption || '';
    if (!text.startsWith('\\')) return;
    const sender = m.key.participant || from;
    if (bans.includes(sender)) return;
    const u = getUser(sender);
    const args = text.slice(1).trim().split(/ +/);
    const cmd = args.shift().toLowerCase();
    const target = m.message.extendedTextMessage?.contextInfo?.mentionedJid?.[0];
    const getTarget = () => target ? getUser(target) : null;

    try {

      // ===== HELP =====
      if (cmd === 'help') {
        await sock.sendMessage(from, { text: `💰 GELD:\n\\schenken @User 100\n\\invest 100 | \\invest abholen\n\n💰 VERDIENEN:\n\\daily | \\work | \\angeln | \\schatzsuche\n\n🎰 CASINO:\n\\casino 100 | \\slots 100 | \\coinflip 100 Kopf | \\dice 100 | \\blackjack 100 | \\roulette 100 Rot | \\lotto | \\duell @User 100 | \\amos | \\kopf @User 1000\n\n🎨 FUN:\n\\sticker\n\n📜 REGELN:\n\\regeln | \\warn @User | \\warns @User | \\unwarn @User\n\n🚫 BAN:\n\\ban @User | \\unban @User | \\blacklist\n\n👤 PROFIL:\n\\me | \\setname Name | \\shop | \\buy 1/2/3 | \\firma gründen Name | \\firma arbeiten\n\n🏆 RANGLISTE:\n\\top | \\rangliste | \\rank` });
      }

      // ===== ME =====
      else if (cmd === 'me' || cmd === 'profil') {
        await sock.sendMessage(from, { text: `👤 PROFIL\nName: ${u.name}\n💰 Geld: ${u.geld}€\n🐟 Fische: ${u.fische}\n🏢 Firma: ${u.firma ? u.firma.name + ' Lv.' + u.firma.level : 'Keine'}\n⚡ Booster: Daily ${u.booster.daily}x | Work ${u.booster.work}x | Firma ${u.booster.firma}x\n🎯 Kopfgeld: ${u.kopfgeld}€` });
      }

      // ===== SETNAME =====
      else if (cmd === 'setname') {
        const n = args.join(' ');
        if (!n) return sock.sendMessage(from, { text: '\\setname NeuerName' });
        u.name = n;
        save();
        await sock.sendMessage(from, { text: `✅ Name gesetzt: ${n}` });
      }

      // ===== DAILY =====
      else if (cmd === 'daily') {
        if (Date.now() - u.lastDaily < 86400000) {
          return sock.sendMessage(from, { text: '⏳ Daily schon abgeholt!' });
        }
        const b = 500 * (1 + u.booster.daily);
        u.geld += b;
        u.lastDaily = Date.now();
        save();
        await sock.sendMessage(from, { text: `✅ Daily: +${b}€\n💰 ${u.geld}€` });
      }

      // ===== WORK =====
      else if (cmd === 'work') {
        const jobs = ['Putzer', 'Kurier', 'Bäcker', 'Programmierer', 'Dealer'];
        const j = jobs[Math.floor(Math.random() * jobs.length)];
        const lohn = (100 + Math.floor(Math.random() * 200)) * (1 + u.booster.work);
        u.geld += lohn;
        save();
        await sock.sendMessage(from, { text: `💼 ${j}: +${lohn}€\n💰 ${u.geld}€` });
      }

      // ===== ANGELN =====
      else if (cmd === 'angeln') {
        const fischeListe = ['🐟 Barsch', '🐠 Clownfisch', '🦈 Hai', '🐡 Kugelfisch', '🐙 Oktopus'];
        const f = fischeListe[Math.floor(Math.random() * 5)];
        const wert = 50 + Math.floor(Math.random() * 200);
        u.geld += wert;
        u.fische++;
        save();
        await sock.sendMessage(from, { text: `🎣 Gefangen: ${f}!\n💰 +${wert}€` });
      }

      // ===== SCHATZSUCHE =====
      else if (cmd === 'schatzsuche') {
        if (Math.random() < 0.3) {
          u.geld += 1000;
          save();
          return sock.sendMessage(from, { text: '💎 JACKPOT! +1000€!' });
        }
        const b = 50 + Math.floor(Math.random() * 100);
        u.geld += b;
        save();
        await sock.sendMessage(from, { text: `🗺️ ${b}€ gefunden!` });
      }

      // ===== SCHENKEN =====
      else if (cmd === 'schenken') {
        const t = getTarget();
        const b = parseInt(args[1]);
        if (!t || !b) return sock.sendMessage(from, { text: '\\schenken @User 100' });
        if (u.geld < b) return sock.sendMessage(from, { text: '❌ Kein Geld!' });
        u.geld -= b;
        t.geld += b;
        save();
        await sock.sendMessage(from, { text: `✅ @${target.split('@')[0]} hat ${b}€ bekommen!`, mentions: [target] });
      }

      // ===== INVEST =====
      else if (cmd === 'invest') {
        if (args[0] === 'abholen') {
          if (!u.invest) return sock.sendMessage(from, { text: 'Kein Invest aktiv.' });
          if (Date.now() - u.invest.time < 3600000) return sock.sendMessage(from, { text: '⏳ Noch 1h warten!' });
          const gewinn = Math.floor(u.invest.betrag * (Math.random() > 0.4 ? 1.5 : 0.5));
          u.geld += gewinn;
          u.invest = null;
          save();
          return sock.sendMessage(from, { text: `📈 Invest: +${gewinn}€` });
        }
        const b = parseInt(args[0]);
        if (await needGeld(from, u, b)) return;
        u.geld -= b;
        u.invest = { betrag: b, time: Date.now() };
        save();
        await sock.sendMessage(from, { text: `📈 ${b}€ investiert!` });
      }

      // ===== CASINO =====
      else if (cmd === 'casino') {
        const b = parseInt(args[0]);
        if (await needGeld(from, u, b)) return;
        if (Math.random() < 0.45) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `🎰 GEWONNEN! +${b}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🎰 VERLOREN! -${b}€` });
      }

      // ===== SLOTS =====
      else if (cmd === 'slots') {
        const b = parseInt(args[0]);
        if (await needGeld(from, u, b)) return;
        const sym = ['🍒', '🍋', '🔔', '💎', '⭐', '7️⃣'];
        const r = [sym[Math.floor(Math.random() * 6)], sym[Math.floor(Math.random() * 6)], sym[Math.floor(Math.random() * 6)]];
        if (r[0] === r[1] && r[1] === r[2]) {
          u.geld += b * 5;
          save();
          return sock.sendMessage(from, { text: `🎰 ${r.join(' | ')} JACKPOT! +${b * 5}€` });
        }
        if (r[0] === r[1] || r[1] === r[2]) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `🎰 ${r.join(' | ')} +${b}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🎰 ${r.join(' | ')} -${b}€` });
      }

      // ===== COINFLIP =====
      else if (cmd === 'coinflip' || cmd === 'cf') {
        const b = parseInt(args[0]);
        const wahl = (args[1] || 'Kopf').toLowerCase();
        if (await needGeld(from, u, b)) return;
        const res = Math.random() < 0.5 ? 'kopf' : 'zahl';
        if (res === wahl) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `🪙 ${res.toUpperCase()}! +${b}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🪙 ${res.toUpperCase()}! -${b}€` });
      }

      // ===== DICE =====
      else if (cmd === 'dice') {
        const b = parseInt(args[0]);
        if (await needGeld(from, u, b)) return;
        const d1 = 1 + Math.floor(Math.random() * 6);
        const d2 = 1 + Math.floor(Math.random() * 6);
        if (d1 + d2 >= 7) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `🎲 ${d1}+${d2}=${d1 + d2} +${b}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🎲 ${d1}+${d2}=${d1 + d2} -${b}€` });
      }

      // ===== BLACKJACK =====
      else if (cmd === 'blackjack' || cmd === 'bj') {
        const b = parseInt(args[0]);
        if (await needGeld(from, u, b)) return;
        const card = () => 1 + Math.floor(Math.random() * 11);
        const p = card() + card();
        const d = card() + card();
        if (p > 21) {
          u.geld -= b;
          save();
          return sock.sendMessage(from, { text: `🃏 Du:${p} Dealer:${d} Bust! -${b}€` });
        }
        if (p > d || d > 21) {
          u.geld += b * 2;
          save();
          return sock.sendMessage(from, { text: `🃏 Du:${p} Dealer:${d} +${b * 2}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🃏 Du:${p} Dealer:${d} -${b}€` });
      }

      // ===== ROULETTE =====
      else if (cmd === 'roulette') {
        const b = parseInt(args[0]);
        const farbe = (args[1] || 'Rot').toLowerCase();
        if (await needGeld(from, u, b)) return;
        const res = Math.random() < 0.5 ? 'rot' : 'schwarz';
        if (res === farbe) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `🎡 ${res}! +${b}€` });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `🎡 ${res}! -${b}€` });
      }

      // ===== LOTTO =====
      else if (cmd === 'lotto') {
        if (u.geld < 50) return sock.sendMessage(from, { text: 'Lotto kostet 50€!' });
        u.geld -= 50;
        const win = Math.random() < 0.05 ? 5000 : Math.random() < 0.2 ? 200 : 0;
        u.geld += win;
        save();
        await sock.sendMessage(from, { text: win ? `🎟️ GEWONNEN +${win}€` : '🎟️ Niete! -50€' });
      }

      // ===== DUELL =====
      else if (cmd === 'duell') {
        const t = getTarget();
        const b = parseInt(args[1]);
        if (!t || !b) return sock.sendMessage(from, { text: '\\duell @User 100' });
        if (await needGeld(from, u, b)) return;
        if (Math.random() < 0.5) {
          u.geld += b;
          save();
          return sock.sendMessage(from, { text: `⚔️ Gewonnen +${b}€`, mentions: [target] });
        }
        u.geld -= b;
        save();
        await sock.sendMessage(from, { text: `⚔️ Verloren -${b}€`, mentions: [target] });
      }

      // ===== AMOS / KOPF =====
      else if (cmd === 'amos') {
        await sock.sendMessage(from, { text: '🦆 AMOS: Quak quak! Amos gefunden!' });
      }
      else if (cmd === 'kopf') {
        if (!target) return sock.sendMessage(from, { text: `🎯 Kopfgeld auf dich: ${u.kopfgeld}€` });
        const b = parseInt(args[1]);
        if (await needGeld(from, u, b)) return;
        const t = getTarget();
        u.geld -= b;
        t.kopfgeld = (t.kopfgeld || 0) + b;
        save();
        await sock.sendMessage(from, { text: `🎯 Kopfgeld auf @${target.split('@')[0]}: +${b}€`, mentions: [target] });
      }

      // ===== SHOP / BUY / FIRMA =====
      else if (cmd === 'shop') {
        await sock.sendMessage(from, { text: `🛒 SHOP\n1️⃣ Daily-Booster 2000€ Lv.${u.booster.daily}/5\n2️⃣ Work-Booster 2000€ Lv.${u.booster.work}/5\n3️⃣ Firma-Booster 4000€ Lv.${u.booster.firma}/5\n\\buy 1/2/3\n💰 ${u.geld}€` });
      }
      else if (cmd === 'buy') {
        const preise = { '1': { k: 'daily', p: 2000 }, '2': { k: 'work', p: 2000 }, '3': { k: 'firma', p: 4000 } };
        if (!preise[args[0]]) return sock.sendMessage(from, { text: '\\buy 1/2/3' });
        if (u.booster[preise[args[0]].k] >= 5) return sock.sendMessage(from, { text: 'Schon Max!' });
        if (u.geld < preise[args[0]].p) return sock.sendMessage(from, { text: '❌ Kein Geld!' });
        u.geld -= preise[args[0]].p;
        u.booster[preise[args[0]].k]++;
        save();
        await sock.sendMessage(from, { text: `✅ Gekauft!` });
      }
      else if (cmd === 'firma') {
        if (args[0] === 'gründen' || args[0] === 'grunden') {
          const name = args.slice(1).join(' ');
          if (!name) return sock.sendMessage(from, { text: '\\firma gründen Name' });
          if (u.firma) return sock.sendMessage(from, { text: 'Schon eine Firma!' });
          if (u.geld < 1000) return sock.sendMessage(from, { text: 'Kostet 1000€!' });
          u.geld -= 1000;
          u.firma = { name, level: 1 };
          save();
          return sock.sendMessage(from, { text: `🏢 Firma ${name} gegründet!` });
        }
        if (!u.firma) return sock.sendMessage(from, { text: 'Keine Firma! \\firma gründen Name' });
        if (args[0] === 'arbeiten') {
          const lohn = 300 * u.firma.level * (1 + u.booster.firma);
          u.geld += lohn;
          save();
          return sock.sendMessage(from, { text: `🏢 +${lohn}€` });
        }
        await sock.sendMessage(from, { text: `🏢 ${u.firma.name} Lv.${u.firma.level}` });
      }

      // ===== ADMIN =====
      else if (cmd === 'regeln') {
        if (args[0] === 'set' && sender === OWNER) {
          regeln = args.slice(1).join(' ');
          fs.writeFileSync('./regeln.txt', regeln);
          return sock.sendMessage(from, { text: '✅ Regeln gesetzt!' });
        }
        await sock.sendMessage(from, { text: `📜 REGELN:\n${regeln}` });
      }
      else if (cmd === 'warn') {
        const t = getTarget();
        if (!t) return sock.sendMessage(from, { text: '\\warn @User Grund' });
        t.warns.push(args.slice(1).join(' ') || 'Kein Grund');
        save();
        await sock.sendMessage(from, { text: `⚠️ @${target.split('@')[0]} verwarnt! (${t.warns.length}/3)`, mentions: [target] });
      }
      else if (cmd === 'warns') {
        const t = target ? getUser(target) : u;
        await sock.sendMessage(from, { text: `⚠️ Warns: ${t.warns.length}\n${t.warns.join('\n') || 'Keine'}` });
      }
      else if (cmd === 'unwarn') {
        const t = getTarget();
        if (!t) return sock.sendMessage(from, { text: '\\unwarn @User' });
        t.warns = [];
        save();
        await sock.sendMessage(from, { text: '✅ Warns gelöscht!' });
      }
      else if (cmd === 'ban') {
        if (!target) return sock.sendMessage(from, { text: '\\ban @User' });
        if (!bans.includes(target)) bans.push(target);
        save();
        await sock.sendMessage(from, { text: `🚫 Gebannt!`, mentions: [target] });
        await sock.groupParticipantsUpdate(from, [target], 'remove').catch(() => {});
      }
      else if (cmd === 'unban') {
        if (!target) return sock.sendMessage(from, { text: '\\unban @User' });
        bans = bans.filter(x => x !== target);
        save();
        await sock.sendMessage(from, { text: '✅ Entbannt!' });
      }
      else if (cmd === 'blacklist') {
        await sock.sendMessage(from, { text: `🚫 BLACKLIST:\n${bans.map(b => '@' + b.split('@')[0]).join('\n') || 'Leer'}`, mentions: bans });
      }

      // ===== RANGLISTE =====
      else if (cmd === 'top' || cmd === 'rangliste' || cmd === 'leaderboard' || cmd === 'rank') {
        const alle = Object.entries(users).sort((a, b) => b[1].geld - a[1].geld);
        const top10 = alle.slice(0, 10);
        const meinPlatz = alle.findIndex(([id]) => id === sender) + 1;
        const medaillen = ['🥇', '🥈', '🥉', '4️⃣', '5️⃣', '6️⃣', '7️⃣', '8️⃣', '9️⃣', '🔟'];
        let text = `🏆 DARK BOT - RANGLISTE 🏆\nDie Reichsten im Bot:\n\n`;
        top10.forEach(([id, x], i) => {
          const istIch = id === sender ? ' 👈 DU' : '';
          text += `${medaillen[i]} ${x.name} - ${x.geld.toLocaleString('de-DE')}€${istIch}\n`;
        });
        text += `\n━━━━━━━━━━━━━━\n`;
        text += `📍 Dein Platz: #${meinPlatz} von ${alle.length} Spielern\n`;
        text += `💰 Dein Geld: ${u.geld.toLocaleString('de-DE')}€\n`;
        text += `🏢 Deine Firma: ${u.firma ? u.firma.name : 'Keine'}`;
        await sock.sendMessage(from, { text });
      }

      // ===== STICKER =====
      else if (cmd === 'sticker') {
        const quoted = m.message.extendedTextMessage?.contextInfo?.quotedMessage?.imageMessage;
        if (!quoted) return sock.sendMessage(from, { text: '📸 Schick ein Foto und antworte darauf mit \\sticker' });
        try {
          const stanzaId = m.message.extendedTextMessage.contextInfo.stanzaId;
          const buffer = await downloadMediaMessage({ key: { remoteJid: from, id: stanzaId, participant: sender }, message: { imageMessage: quoted } }, 'buffer', {}, { logger: pino({ level: 'silent' }) });
          const webp = await sharp(buffer).resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).webp().toBuffer();
          await sock.sendMessage(from, { sticker: webp });
        } catch (e) {
          console.log(e);
          await sock.sendMessage(from, { text: '❌ Ging nicht, anderes Bild probieren!' });
        }
      }

    } catch (e) { console.log(e); }
  });

  sock.ev.on('connection.update', ({ connection }) => {
    if (connection === 'open') console.log('DARK BOT ONLINE ✅');
  });
}
start();
