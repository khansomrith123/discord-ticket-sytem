// utils/transcript.js — Generates a beautiful HTML transcript
const { AttachmentBuilder } = require("discord.js");

async function generateTranscript(channel) {
  const messages = [];
  let lastId;

  while (true) {
    const options = { limit: 100 };
    if (lastId) options.before = lastId;
    const batch = await channel.messages.fetch(options);
    if (!batch.size) break;
    messages.push(...batch.values());
    lastId = batch.last().id;
    if (batch.size < 100) break;
  }

  messages.sort((a, b) => a.createdTimestamp - b.createdTimestamp);

  const rows = messages.map((m) => {
    const time = new Date(m.createdTimestamp).toLocaleString("en-GB", {
      day: "2-digit", month: "short", year: "numeric",
      hour: "2-digit", minute: "2-digit",
    });

    const avatar = m.author.displayAvatarURL({ size: 32, extension: "png" });
    const isBot  = m.author.bot;

    const content = m.content
      ? escapeHtml(m.content).replace(/\n/g, "<br>")
      : "";

    const attachments = [...m.attachments.values()]
      .map((a) => {
        if (/\.(png|jpe?g|gif|webp)$/i.test(a.name)) {
          return `<a href="${a.url}" target="_blank"><img class="att-img" src="${a.url}" alt="${escapeHtml(a.name)}"></a>`;
        }
        return `<a class="att-file" href="${a.url}" target="_blank">📎 ${escapeHtml(a.name)}</a>`;
      })
      .join("");

    const embeds = m.embeds
      .map((e) => {
        const title = e.title ? `<div class="e-title">${escapeHtml(e.title)}</div>` : "";
        const desc  = e.description ? `<div class="e-desc">${escapeHtml(e.description).replace(/\n/g, "<br>")}</div>` : "";
        const color = e.color ? `border-left: 4px solid #${e.color.toString(16).padStart(6,"0")}` : "";
        return `<div class="embed" style="${color}">${title}${desc}</div>`;
      })
      .join("");

    return `
    <div class="msg${isBot ? " bot" : ""}">
      <img class="ava" src="${avatar}" alt="">
      <div class="body">
        <div class="meta">
          <span class="name" style="color:${idToColor(m.author.id)}">${escapeHtml(m.author.tag)}</span>
          ${isBot ? '<span class="badge">BOT</span>' : ""}
          <span class="time">${time}</span>
        </div>
        ${content ? `<div class="content">${content}</div>` : ""}
        ${attachments}
        ${embeds}
      </div>
    </div>`;
  }).join("\n");

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Transcript · #${channel.name}</title>
<style>
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  body{background:#313338;color:#dbdee1;font-family:"gg sans","Noto Sans",sans-serif;font-size:15px}
  a{color:#00a8fc;text-decoration:none} a:hover{text-decoration:underline}
  header{background:#1e1f22;padding:18px 28px;border-bottom:1px solid #2b2d31;position:sticky;top:0;z-index:9;display:flex;align-items:center;gap:16px}
  .hicon{font-size:28px}
  .htitle{font-size:18px;font-weight:700;color:#f2f3f5}
  .hmeta{font-size:12px;color:#949ba4;margin-top:3px}
  .badge{background:#5865f2;color:#fff;border-radius:4px;font-size:10px;font-weight:700;padding:1px 6px;margin-left:4px;vertical-align:middle}
  main{max-width:980px;margin:0 auto;padding:12px 0 60px}
  .msg{display:flex;gap:14px;padding:6px 20px;border-radius:6px;transition:background .1s}
  .msg:hover{background:#2e3035}
  .msg.bot{opacity:.9}
  .ava{width:40px;height:40px;border-radius:50%;margin-top:2px;flex-shrink:0}
  .body{flex:1;min-width:0}
  .meta{display:flex;align-items:baseline;gap:6px;margin-bottom:3px}
  .name{font-weight:600;font-size:14px}
  .time{font-size:11px;color:#949ba4}
  .content{line-height:1.6;word-break:break-word}
  .att-img{max-width:360px;max-height:260px;border-radius:6px;margin-top:6px;display:block}
  .att-file{display:inline-flex;align-items:center;gap:6px;background:#2b2d31;border:1px solid #1e1f22;border-radius:6px;padding:8px 12px;margin-top:6px;font-size:13px}
  .embed{background:#2b2d31;border-radius:4px;padding:10px 14px;margin-top:6px;font-size:13px;border-left:4px solid #5865f2}
  .e-title{font-weight:700;margin-bottom:4px}
  .e-desc{opacity:.85;line-height:1.5}
  footer{text-align:center;color:#4e5058;font-size:12px;padding:28px}
</style>
</head>
<body>
<header>
  <div class="hicon">🎫</div>
  <div>
    <div class="htitle">#${escapeHtml(channel.name)}</div>
    <div class="hmeta">${messages.length} messages &bull; Generated ${new Date().toUTCString()}</div>
  </div>
</header>
<main>${rows}</main>
<footer>Ticket Bot v2 &bull; discord.js v14</footer>
</body>
</html>`;

  return new AttachmentBuilder(Buffer.from(html, "utf-8"), {
    name: `transcript-${channel.name}.html`,
  });
}

function escapeHtml(t) {
  return String(t)
    .replace(/&/g,"&amp;").replace(/</g,"&lt;")
    .replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}

function idToColor(id) {
  let h = 0;
  for (const c of id) h = (h << 5) - h + c.charCodeAt(0);
  return `hsl(${Math.abs(h) % 360},55%,72%)`;
}

module.exports = { generateTranscript };
