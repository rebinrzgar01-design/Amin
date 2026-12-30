// SII — دەزگای زیرەکیی زیوی سلێمانی (Daily Telegram Bot)
// Runs on Node 20+ via GitHub Actions with ZERO external npm packages.

const TELEGRAM_BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN;
const TELEGRAM_CHAT_ID = process.env.TELEGRAM_CHAT_ID;
const GEMINI_API_KEY = process.env.GEMINI_API_KEY;

if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID || !GEMINI_API_KEY) {
  console.error("Missing required secrets: TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID, or GEMINI_API_KEY.");
  process.exit(1);
}

const MODEL = "gemini-3.5-flash-lite";

async function generateBrief() {
  const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Baghdad" });
  const prompt = `تۆ «ئەمین (11)» سەرپەرشتیاری گشتیی «SII — دەزگای زیرەکیی زیوی سلێمانی»یت.
ڕێکەوتی ئەمڕۆ: ${today}.
بە کوردیی سۆرانیی ستاندارد (ڕێنووسی 2026، ژمارەی ئینگلیزی 0-9 و %، بێ مارکداونی ** و # و خشتە)، ڕاپۆرتی ڕۆژانەی خێرا و پشتبەستوو بە باوەڕپێکراوترین سەرچاوەکان (Reuters، AP، CBI، IEA، Trading Economics) ئامادە بکە:

1. گڵۆپی بڕیاری ئەمڕۆ (سەوز / زەرد / سوور) و هۆکارەکەی لە 2 دێڕدا.
2. نرخی ئێستای زیو (XAG/USD) و زێڕ (XAU/USD) بە $/oz و $/kg (1 kg = 32.1507 oz)، پێنوێنی دۆلار (DXY)، نەوتی برێنت، و سپرێدی ئاساییی سلێمانی ($1–$2/kg).
3. گرنگترین هەواڵی 24 کاتژمێری ڕابردوو لەسەر شەڕە جیهانییەکان (ڕۆژهەڵاتی ناوەڕاست، ڕووسیا و ئۆکرانیا، کوبا و ئەمریکا، سوودان، مەکسیک) و لێدوانە کتوپڕەکانی سەرۆکی ئەمریکا.
4. بەشی «هەواڵە شاردراوە و کەم-باسکراوەکان» (2 خاڵی پشتڕاستکراو).
5. ئابووریی عێراق، هەڵاوسان و نرخی دۆلار بەرامبەر دینار (فەرمیی CBI بەرامبەر بازاڕی هاوتەریبی بەغدا، هەولێر، سلێمانی).
6. ئایا ئەمڕۆ پێویستی بە ڤیتۆی 30–45 خولەک هەیە لە دەوری هەواڵی گەورە (وەک فیدراڵ) یان نا؟

یاسای ڕاستگۆیی: هەرگیز قازانجی گەرەنتیکراو مەڵێ، هیچ ژمارەیەک مەتەنە، و کورت و کاریگەر بینووسە.`;

  const url = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent?key=${encodeURIComponent(GEMINI_API_KEY)}`;

  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      contents: [{ role: "user", parts: [{ text: prompt }] }],
      tools: [{ google_search: {} }],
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
  const MAX = 3900; // Telegram limit is 4096 chars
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
    console.log("Generating daily SII brief...");
    const brief = await generateBrief();
    await sendTelegramMessage(brief);
    console.log("Sent to Telegram successfully!");
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
