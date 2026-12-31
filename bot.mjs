// SII — دەزگای زیرەکیی زیوی سلێمانی (Live RSS + Gemini Telegram Bot)
// Zero external npm packages. Uses Node 20+ built-in fetch().
// Fetches FREE real-time Google News RSS headlines (World Wars, Silver/Gold, Iraq Economy/USD-IQD)
// and sends them to gemini-3.5-flash-lite to produce a verified Kurdish Sorani Telegram brief.

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID || !GEMINI_API_KEY) {
  console.error("Missing required secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, or GEMINI_API_KEY.");
  process.exit(1);
}

const MODEL = "gemini-3.5-flash-lite";

const RSS_FEEDS = [
  {
    name: "شەڕ و جیۆسیاسەتی جیهان",
    url: "https://news.google.com/rss/search?q=Iran+OR+Cuba+OR+Ukraine+OR+Sudan+OR+Israel+OR+Lebanon+OR+Mexico+war+when:1d&hl=en-US&gl=US&ceid=US:en",
    limit: 6
  },
  {
    name: "بازاڕی زێڕ و زیو و فیدراڵ",
    url: "https://news.google.com/rss/search?q=%22silver+price%22+OR+%22gold+price%22+OR+XAG+OR+XAU+OR+%22Fed+minutes%22+OR+Brent+when:1d&hl=en-US&gl=US&ceid=US:en",
    limit: 5
  },
  {
    name: "ئابووریی عێراق و دینار",
    url: "https://news.google.com/rss/search?q=Iraq+dinar+OR+Iraq+economy+OR+%22Central+Bank+of+Iraq%22+OR+Iraq+oil+when:3d&hl=en-US&gl=US&ceid=US:en",
    limit: 5
  }
];

function decodeXml(str = "") {
  return str
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .trim();
}

async function fetchRssItems(feed) {
  try {
    const res = await fetch(feed.url, { headers: { "User-Agent": "Mozilla/5.0" } });
    if (!res.ok) return [];
    const xml = await res.text();
    const items = [];
    const matches = xml.matchAll(/<item>([\s\S]*?)<\/item>/g);
    for (const m of matches) {
      const block = m[1];
      const title = decodeXml((block.match(/<title>([\s\S]*?)<\/title>/) || [])[1] || "");
      const pubDate = decodeXml((block.match(/<pubDate>([\s\S]*?)<\/pubDate>/) || [])[1] || "");
      const source = decodeXml((block.match(/<source[^>]*>([\s\S]*?)<\/source>/) || [])[1] || "");
      if (title) {
        items.push(`- [${source || "News"}] ${title} (${pubDate})`);
      }
      if (items.length >= feed.limit) break;
    }
    return items;
  } catch (err) {
    console.warn(`RSS fetch failed for ${feed.name}:`, err.message);
    return [];
  }
}

async function gatherLiveNews() {
  const sections = [];
  for (const feed of RSS_FEEDS) {
    const items = await fetchRssItems(feed);
    sections.push(`### ${feed.name}\n${items.length ? items.join("\n") : "- هیچ هەواڵێکی نوێ لە RSS دەست نەکەوت."}`);
  }
  return sections.join("\n\n");
}

async function generateBrief(liveNewsText) {
  const today = new Date().toLocaleString("en-GB", {
    timeZone: "Asia/Baghdad",
    dateStyle: "short",
    timeStyle: "short"
  });

  const prompt = `تۆ «ئەمین (11)» سەرپەرشتیاری گشتیی «SII — دەزگای زیرەکیی زیوی سلێمانی»یت.
کاتی ئێستا لە سلێمانی (GMT+3): ${today}.

ئەمانە هەواڵی ڕاستەوخۆ و تازەی RSS ی ئەمڕۆن — تەنها لەسەر بنەمای ئەم هەواڵانە بنووسە و هیچ نرخ یان ژمارەیەک لە خۆتەوە دروست مەکە:
${liveNewsText}

ڕاپۆرتەکە بە کوردیی سۆرانیی ستاندارد (ڕێنووسی 2026، ژمارەی ئینگلیزی 0-9 و %، بێ مارکداونی ** و #) و بەم ئایکۆنانە بنووسە تا لە تیلیگرامدا جوان و ڕوون بێت:
📌 سەردێڕ: SII — دەزگای زیرەکیی زیوی سلێمانی
🟢 یان 🟡 یان 🔴 گڵۆپی بڕیاری ئەمڕۆ و هۆکارەکەی لە 2 دێڕدا.
⚔️ پوختەی گرنگترین هەواڵەکانی جەنگ و جیۆسیاسەتی ئەمڕۆ (تەنها لە هەواڵەکاندا).
🥈🥇 پوختەی بازاڕی زیو، زێڕ، نەوت و فیدراڵ (تەنها ئەو نرخانەی لە هەواڵەکاندا هەن؛ سپرێدی سلێمانی $1–$2/kg و 1 kg = 32.1507 oz).
🇮🇶 ئابووریی عێراق و دۆلار/دینار (پوختەی هەواڵەکان).
📊 شیکاریی کاروان حەسەن (01) — دەرفەتی چاودێریی زیو (XAG/USD):
ئاستی بەرگری/فرۆشتن: $42.65–$43.00/oz ($1,371.23–$1,382.48/kg)
ناوچەی Flip Zone: $41.60–$41.70/oz ($1,337.47–$1,340.68/kg)
پاڵپشتی: $40.90–$41.00/oz ($1,314.96–$1,318.18/kg)
لەسەر بنەمای هەواڵەکانی ئەمڕۆ بڵێ ئایا هەلەکە زیاتر بۆ «چاوەڕوانی» یان «چاودێریی فرۆشتن لە بەرگری» یان «چاودێریی کڕین لە پاڵپشتی» گونجاوترە (تەنها بە مەرجی مۆمی داخراوی 15m و 1H و بێ هیچ بەڵێنێکی گەرەنتیکراو).
⏱️ ئایا بەپێی ئەم هەواڵانە پێویست بە وەستانی 30–45 خولەک هەیە یان نا؟

یاسای ڕاستگۆیی و سەرچاوە: هەموو هەواڵێک یان ژمارەیەک ڕاستەوخۆ لە تەنیشتیدا ناوی سەرچاوەکەی بنووسە بەم شێوەیە: (ناوی سەرچاوە) — بۆ نموونە (Reuters)، (AP)، (Trading Economics). هەرگیز قازانجی گەرەنتیکراو مەڵێ و ئەگەر لە هەواڵەکاندا نرخێک دیار نەبوو بە ڕوونی بنووسە «لە هەواڵەکاندا نەهاتووە».`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      generationConfig: { temperature: 0.2 }
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Gemini API error ${res.status}: ${errText}`);
  }

  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts
    ?.map((p) => p.text || "")
    .join("")
    .trim();

  if (!text) throw new Error("Empty response from Gemini API.");
  return text;
}

async function sendTelegramMessage(text) {
  const MAX = 3900;
  const chunks = [];
  for (let i = 0; i < text.length; i += MAX) {
    chunks.push(text.slice(i, i + MAX));
  }
  for (const chunk of chunks) {
    const res = await fetch(
      `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          chat_id: TELEGRAM_CHAT_ID,
          text: chunk,
          disable_web_page_preview: true
        })
      }
    );
    if (!res.ok) {
      const errText = await res.text();
      throw new Error(`Telegram API error ${res.status}: ${errText}`);
    }
  }
}

(async () => {
  try {
    console.log("Fetching live RSS news...");
    const liveNews = await gatherLiveNews();
    console.log("Generating verified SII brief...");
    const brief = await generateBrief(liveNews);
    await sendTelegramMessage(brief);
    console.log("Sent to Telegram successfully!");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
