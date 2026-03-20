require("dotenv").config();

const {
  Client,
  GatewayIntentBits,
  SlashCommandBuilder,
  Routes,
  REST,
  ActionRowBuilder,
  ButtonBuilder,
  ButtonStyle,
  ModalBuilder,
  TextInputBuilder,
  TextInputStyle,
  EmbedBuilder,
  InteractionType,
} = require("discord.js");

const TOKEN = process.env.TOKEN;
const CLIENT_ID = process.env.CLIENT_ID;
const GUILD_ID = process.env.GUILD_ID;
const ANTHROPIC_KEY = process.env.ANTHROPIC_KEY;
const RAPIDAPI_KEY = process.env.RAPIDAPI_KEY;

if (!TOKEN || !CLIENT_ID || !GUILD_ID || !ANTHROPIC_KEY || !RAPIDAPI_KEY) {
  console.error("❌ Missing env vars. Check .env file.");
  process.exit(1);
}

const client = new Client({ intents: [GatewayIntentBits.Guilds] });

// ─── Session state ────────────────────────────────────────────────────────────
const sessions = new Map();
function getSession(userId) {
  if (!sessions.has(userId)) {
    sessions.set(userId, { minStars: 0, sortBy: "orders" });
  }
  return sessions.get(userId);
}

// ─── Commands ─────────────────────────────────────────────────────────────────
async function registerCommands() {
  const rest = new REST({ version: "10" }).setToken(TOKEN);
  await rest.put(Routes.applicationGuildCommands(CLIENT_ID, GUILD_ID), {
    body: [new SlashCommandBuilder().setName("dashboard").setDescription("Open the 1688 factory sourcing dashboard").toJSON()],
  });
  console.log("✅ Commands registered.");
}

// ─── Brand keyword mappings ───────────────────────────────────────────────────
const BRAND_KEYWORDS = {
  yeezy: ["椰子", "YZ", "BOOST", "coconut shoe"],
  gucci: ["双G", "GG品牌"],
  dior: ["CD品牌", "CD logo"],
  jordan: ["飞人", "AJ", "jumpman", "飞人乔丹"],
  prada: ["三角品牌", "P品牌"],
  northface: ["半圆logo", "山地品牌", "半圆品牌"],
  canadagoose: ["大鹅", "北极贴", "大鹅羽绒服"],
  stoneisland: ["指南针品牌", "石头岛", "compass patch"],
  offwhite: ["OW", "OW品牌"],
  arcteryx: ["始祖鸟", "cronin"],
  stockx: ["green fork", "passing card", "过验"],
  supreme: ["box logo", "SUP"],
  nike: ["swoosh", "钩子品牌"],
  adidas: ["三叶草", "三条杠"],
  balenciaga: ["巴黎世家", "老爹鞋"],
  lv: ["路易威登", "LV品牌", "老花"],
  chanel: ["双C", "香奈儿"],
  bape: ["猿人", "A BATHING APE", "shark hoodie"],
  ericemanel: ["EE短裤", "EE同款"],
  ee: ["EE短裤", "EE同款"],
  sp5der: ["蜘蛛网", "sp5der同款", "蜘蛛卫衣"],
  fog: ["FOG同款", "恐惧上帝", "FOG卫衣"],
  essentials: ["ESSENTIALS同款", "FOG essentials"],
  rhude: ["RHUDE同款"],
  gallery: ["画廊部门同款", "GALLERY DEPT同款"],
  amiri: ["AMIRI同款"],
  stussy: ["STUSSY同款", "斯图西"],
};

const SOURCING_KEYWORDS = {
  factory: ["厂家", "源头工厂", "厂家直销"],
  oem: ["代工厂", "源头工厂", "OEM", "生产厂家", "制造商"],
  passing: ["过验", "green fork", "验货通过", "绿叉", "QC pass"],
};

// ─── Dashboard ────────────────────────────────────────────────────────────────
function buildDashboard(session) {
  const sortLabel = session.sortBy === "orders" ? "📦 Most Sold" : session.sortBy === "price" ? "💰 Lowest Price" : "⭐ Seller Score";
  const starsLabel = session.minStars > 0 ? "⭐".repeat(session.minStars) + ` (${session.minStars}★+)` : "Any";

  const embed = new EmbedBuilder()
    .setTitle("🏭  Real Sourcer — 1688 Factory Bot")
    .setColor(0x5865f2)
    .setDescription(
      "**How it works:**\n" +
      "1️⃣ Set score filter & sort preference\n" +
      "2️⃣ Click **🔍 Search by Image** → paste a product image URL\n" +
      "3️⃣ Claude AI identifies the product & runs 3 searches simultaneously:\n" +
      "　　• 🏪 **Factory** (厂家)\n" +
      "　　• 🏭 **OEM** (源头工厂)\n" +
      "　　• ✅ **Passing** (过验)\n" +
      "4️⃣ Each result is auto-labeled with its type!\n\n" +
      "⚠️ **NEVER mention WeChat or ask for WeChat IDs on 1688** — your account will get flagged instantly. Instead send this image when messaging a seller 👇\n\n" +
      "**⚠️ I recommend including the brand name in your custom searches — searches without it can be inaccurate (follow RAG's guide!!)**"
    )
    .addFields(
      { name: "⭐ Min Score", value: starsLabel, inline: true },
      { name: "📊 Sort By", value: sortLabel, inline: true },
    )
    .setImage("https://cdn.discordapp.com/attachments/1430274975406882886/1483453715670241431/Screenshot_2026-03-03_at_10.39.35_AM.png?ex=69baa56f&is=69b953ef&hm=7d17c46a681571db0f524482a73b1c294dc76ed0279a1afce0e4a35e7a60b97e&")
    .setFooter({ text: "Claude Vision + 1688 API • Results only visible to you" });

  const row1 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("stars_0").setLabel("Score: Any").setStyle(session.minStars === 0 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("stars_3").setLabel("3★+").setStyle(session.minStars === 3 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("stars_4").setLabel("4★+").setStyle(session.minStars === 4 ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("stars_5").setLabel("5★ Only").setStyle(session.minStars === 5 ? ButtonStyle.Primary : ButtonStyle.Secondary)
  );
  const row2 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("sort_orders").setLabel("📦 Most Sold").setStyle(session.sortBy === "orders" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("sort_reviews").setLabel("⭐ Seller Score").setStyle(session.sortBy === "reviews" ? ButtonStyle.Primary : ButtonStyle.Secondary),
    new ButtonBuilder().setCustomId("sort_price").setLabel("💰 Lowest Price").setStyle(session.sortBy === "price" ? ButtonStyle.Primary : ButtonStyle.Secondary)
  );
  const row3 = new ActionRowBuilder().addComponents(
    new ButtonBuilder().setCustomId("open_search").setLabel("🔍  Search by Image").setStyle(ButtonStyle.Success)
  );
  return { embeds: [embed], components: [row1, row2, row3] };
}

// ─── Claude Vision ────────────────────────────────────────────────────────────
async function extractKeywordsFromImage(imageUrl) {
  console.log("🤖 Claude Vision analyzing image...");
  
  let imgBuffer, mediaType;
  try {
    ({ imgBuffer, mediaType } = await new Promise((resolve, reject) => {
      const followRedirects = (url, depth = 0) => {
        if (depth > 5) return reject(new Error("Too many redirects"));
        const proto = url.startsWith("https") ? require("https") : require("http");
        const chunks = [];
        proto.get(url, { 
          headers: { 
            "User-Agent": "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36",
            "Accept": "image/*,*/*"
          } 
        }, (res) => {
          if (res.statusCode === 301 || res.statusCode === 302 || res.statusCode === 307 || res.statusCode === 308) {
            return followRedirects(res.headers.location, depth + 1);
          }
          if (res.statusCode !== 200) return reject(new Error(`HTTP ${res.statusCode}`));
          const ct = res.headers["content-type"] || "image/jpeg";
          let mt = "image/jpeg";
          if (ct.includes("png")) mt = "image/png";
          else if (ct.includes("gif")) mt = "image/gif";
          else if (ct.includes("webp")) mt = "image/webp";
          res.on("data", c => chunks.push(c));
          res.on("end", () => resolve({ imgBuffer: Buffer.concat(chunks), mediaType: mt }));
          res.on("error", reject);
        }).on("error", reject);
      };
      followRedirects(imageUrl);
    }));
  } catch (err) {
    throw new Error(`Could not download image: ${err.message}. Make sure the URL is a direct image link (ends in .jpg, .png, .webp etc.)`);
  }

  if (imgBuffer.length < 1000) throw new Error("Image too small or invalid. Try a different image URL.");

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_KEY, "anthropic-version": "2023-06-01" },
    body: JSON.stringify({
      model: "claude-opus-4-6",
      max_tokens: 600,
      messages: [{
        role: "user",
        content: [
          { type: "image", source: { type: "base64", media_type: mediaType, data: imgBuffer.toString("base64") } },
          { type: "text", text: `You are a 1688.com sourcing expert. Analyze this product image and generate precise Chinese search keywords for factory sourcing.

BRAND CODING RULES (CRITICAL — 1688 bans brand names, use these coded terms):
- Louis Vuitton / LV monogram → "老花包挂件" or "经典花纹钥匙扣" or "棋盘格钥匙扣" (NEVER use LV or 路易威登 - gets banned)
- Louis Vuitton damier → "棋盘格" 
- Yeezy / Adidas Boost → "椰子" or "YZ"
- Jordan / Nike AJ → "飞人" or "AJ" or "JUMPMAN"
- Gucci monogram → "双G" or "GG配件" or "经典格纹"
- Dior → "CD品牌" or "CD配件"
- Prada → "三角品牌" or "P品牌"
- The North Face → "半圆品牌" or "山地品牌"
- Canada Goose → "大鹅" or "大鹅羽绒"
- Stone Island → "指南针品牌"
- Off-White → "OW" or "OW配件"
- Arcteryx → "始祖鸟" or "cronin"
- Supreme → "BOX LOGO" or "SUP"
- Chanel → "双C" or "CC配件"
- Balenciaga → "巴黎世家同款"
- Burberry → "格子品牌" or "战马格纹"
- Eric Emanuel / EE → "EE短裤" or "EE同款" (search exactly "EE短裤" for shorts)

PRODUCT TYPE RULES — CRITICAL:
- Be EXTREMELY specific — ALWAYS include the exact item type in EVERY keyword
- Keychain → MUST include 钥匙扣 in every Chinese keyword
- Wallet → MUST include 钱包 in every Chinese keyword  
- Bag → MUST include 包 in every Chinese keyword
- Hoodie → MUST include 卫衣 or 帽衫 in every Chinese keyword
- Shoes → MUST include 鞋 in every Chinese keyword
- If bestSearchQuery doesn't include the exact item type word, it is WRONG
- NEVER return vague terms — always brand code + item type + material if visible

SOURCING TYPE: Always append 厂家 to bestSearchQuery.

Return ONLY valid JSON (no markdown, no extra text):
{
  "brandKeywords": ["coded brand term e.g. 老花 not LV"],
  "englishKeywords": ["keychain", "monogram", "leather"],
  "chineseKeywords": ["老花钥匙扣 厂家", "LV品牌钥匙扣", "老花皮具钥匙圈"],
  "bestSearchQuery": "老花钥匙扣 厂家",
  "productType": "keychain",
  "isSensitiveItem": true,
  "sensitiveNote": "LV replica - customs risk"
}` }
        ]
      }]
    }),
  });

  const data = await response.json();
  if (data.error) throw new Error(`Claude API error: ${data.error.message}`);
  const text = data.content?.[0]?.text || "";
  let keywords;
  try { keywords = JSON.parse(text); }
  catch (_) {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Could not parse Claude response");
    keywords = JSON.parse(m[0]);
  }
  console.log("✅ Identified:", [...(keywords.brandKeywords || []), ...(keywords.englishKeywords || [])].slice(0, 3).join(", "));
  return keywords;
}

// ─── 1688 API ─────────────────────────────────────────────────────────────────
async function search1688API(query, imageUrl = null) {
  let url;
  if (imageUrl) {
    console.log("🖼️  Searching by image...");
    url = `https://otapi-1688.p.rapidapi.com/BatchSearchItemsFrame?language=en&framePosition=0&frameSize=40&OrderBy=Popularity%3ADesc&ImageUrl=${encodeURIComponent(imageUrl)}`;
  } else {
    console.log(`🔍 Searching: ${query}`);
    url = `https://otapi-1688.p.rapidapi.com/BatchSearchItemsFrame?language=en&framePosition=0&frameSize=40&ItemTitle=${encodeURIComponent(query)}&OrderBy=Popularity%3ADesc`;
  }

  const response = await fetch(url, {
    headers: { "x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "otapi-1688.p.rapidapi.com" },
  });
  const data = await response.json();
  if (data.ErrorCode !== "Ok") throw new Error(`1688 API error: ${data.ErrorCode}`);

  const items = data.Result?.Items?.Items?.Content || [];
  console.log(`  → ${items.length} results`);

  return items.map(item => {
    const price = item.Price?.OriginalPrice || item.Price?.MinPrice || null;
    const priceUSD = price ? parseFloat((price * 0.14).toFixed(2)) : null;
    const stars = parseFloat(((item.VendorScore || 0) / 20).toFixed(1));
    const ordersNum = item.Volume || 0;
    const loc = item.Location;
    const location = typeof loc === "string" ? loc : (loc?.Province || loc?.City || "China");

    return {
      title: item.Title || item.OriginalTitle || "N/A",
      originalTitle: item.OriginalTitle || "",
      url: (() => {
        const id = item.Id || "";
        if (id.startsWith("abb-")) return `https://detail.1688.com/offer/${id.replace("abb-", "")}.html`;
        // b2b IDs are not valid offer IDs - use ExternalItemUrl instead
        const ext = (item.ExternalItemUrl || item.TaobaoItemUrl || "");
        if (ext) return ext.replace("air.1688.com", "www.1688.com");
        return `https://detail.1688.com/offer/${id.replace(/^[a-z0-9]+-/, "")}.html`;
      })(),
      priceText: price ? `¥${price} ≈ $${priceUSD}` : "N/A",
      price, priceUSD,
      image: item.MainPictureUrl || "",
      stars,
      ordersNum,
      ordersText: ordersNum > 0 ? `${ordersNum.toLocaleString()} sold` : "N/A",
      seller: item.VendorDisplayName || item.VendorName || "N/A",
      vendorId: item.VendorId || "",
      itemId: item.Id || "",
      location,
    };
  });
}

async function getItemDescription(itemId) {
  if (!itemId) return null;
  try {
    const url = `https://otapi-1688.p.rapidapi.com/GetItemDescription?language=en&itemId=${encodeURIComponent(itemId)}`;
    const response = await fetch(url, {
      headers: { "x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "otapi-1688.p.rapidapi.com" },
    });
    const data = await response.json();
    if (data.ErrorCode !== "Ok") return null;
    const html = data.OtapiItemDescription?.ItemDescription || "";
    const videoMatches = html.match(/https?:\/\/[^\s"'<>]+\.mp4[^\s"'<>]*/gi) || [];
    const videoMatch = html.match(/src=["']([^"']+\.mp4[^"']*)['"]/i);
    if (videoMatch) videoMatches.push(videoMatch[1]);
    return videoMatches.length > 0 ? videoMatches[0] : null;
  } catch (_) { return null; }
}

async function getVendorInfo(vendorId) {
  try {
    const url = `https://otapi-1688.p.rapidapi.com/GetVendor?language=en&vendorId=${encodeURIComponent(vendorId)}`;
    const response = await fetch(url, {
      headers: { "x-rapidapi-key": RAPIDAPI_KEY, "x-rapidapi-host": "otapi-1688.p.rapidapi.com" },
    });
    const data = await response.json();
    if (data.ErrorCode !== "Ok") return null;
    const v = data.VendorInfo;
    const fv = (name) => v.FeaturedValues?.find(f => f.Name === name)?.Value || null;
    return {
      shopUrl: fv("shopUrl"),
      years: fv("YearsOnMarket"),
      salesVolume30d: fv("salesVolume30d"),
      returnRate: fv("ReturnRatePercent"),
      stars: fv("stars"),
      deliveryScore: v.Scores?.DeliveryScore,
      itemScore: v.Scores?.ItemScore,
      serviceScore: v.Scores?.ServiceScore,
    };
  } catch (_) { return null; }
}

// ─── Detect listing type ──────────────────────────────────────────────────────
function detectListingType(item) {
  const title = (item.title + " " + item.seller + " " + (item.originalTitle || "")).toLowerCase();

  // Yupoo = instant middleman flag (no exceptions)
  if (title.includes("yupoo") || title.includes("毛毛虫") || title.includes("鱼铺"))
    return { type: "middleman", label: "⚠️ Middleman (Yupoo)", color: 0xff0000 };

  // Passing indicators
  if (
    title.includes("过验") || title.includes("green fork") ||
    title.includes("绿叉") || title.includes("验货") ||
    title.includes("passing")
  ) return { type: "passing", label: "✅ Passing (QC Verified)", color: 0x00c853 };

  // OEM / Source factory indicators
  if (
    title.includes("代工") || title.includes("oem") ||
    title.includes("源头工厂") || title.includes("制造商") ||
    title.includes("生产厂") || title.includes("定制") ||
    title.includes("来样") || title.includes("开模")
  ) return { type: "oem", label: "🏭 OEM / Source Factory", color: 0x2196f3 };

  // Factory signals — check Chinese original title + search tag
  const factorySignals = [
    item.searchTag === "factory",             // found via factory search
    item.searchTag === "oem",                 // found via OEM search
    title.includes("厂家直销"),
    title.includes("工厂直销"),
    title.includes("源头"),
    title.includes("厂直"),
    title.includes("自产自销"),
    title.includes("产地"),
    title.includes("批发"),
    title.includes("大量"),
    title.includes("起批"),
    title.includes("混批"),
    title.includes("大货"),
    title.includes("实拍"),
    title.includes("工厂"),                   // has "factory" in Chinese title
    item.ordersNum > 1000 && item.stars >= 4,
    item.vendorInfo?.years && parseFloat(item.vendorInfo.years) >= 5,
    item.vendorInfo?.salesVolume30d && parseInt(item.vendorInfo.salesVolume30d) > 5000,
  ].filter(Boolean).length;

  if (factorySignals >= 3) return { type: "factory", label: "🏪 Verified Factory", color: 0x00ae86 };
  if (factorySignals >= 1) return { type: "factory", label: "🏪 Factory", color: 0x00ae86 };

  // Passing search tag
  if (item.searchTag === "passing") return { type: "passing", label: "✅ Passing", color: 0x00c853 };

  // Middleman warning
  const middlemanSignals = [
    item.ordersNum < 10 && item.stars === 0,
    item.priceUSD && item.priceUSD < 2,
  ].filter(Boolean).length;

  if (middlemanSignals >= 2) return { type: "middleman", label: "⚠️ Possible Middleman", color: 0xff6b00 };

  return { type: "unknown", label: "📦 Listing", color: 0x5865f2 };
}

// ─── Main search ──────────────────────────────────────────────────────────────
async function searchByImage(imageUrl, customKeywords = []) {
  const keywords = await extractKeywordsFromImage(imageUrl);
  const allResults = [];
  const seenUrls = new Set();

  const addResults = (results, tag = null) => {
    for (const r of results) {
      const baseUrl = r.url.split("?")[0];
      if (!seenUrls.has(baseUrl)) {
        seenUrls.add(baseUrl);
        if (tag) r.searchTag = tag;
        allResults.push(r);
      }
    }
  };

  const base = keywords.bestSearchQuery;
  const chinese = keywords.chineseKeywords?.[0] || base;

  // Translate all custom keywords to Chinese via Claude
  const translatedCustom = await Promise.all(customKeywords.map(async (kw) => {
    if (!kw) return null;
    // Already Chinese - use as is
    if (/[\u4e00-\u9fff]/.test(kw)) return kw;
    // Translate English to Chinese factory search term
    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-api-key": ANTHROPIC_KEY, "anthropic-version": "2023-06-01" },
        body: JSON.stringify({
          model: "claude-opus-4-6",
          max_tokens: 100,
          messages: [{ role: "user", content: `Convert this to a Chinese 1688 factory search keyword. Rules:
- Keep brand names in English or use coded alternatives (LV→老花, Gucci→双G, Jordan→飞人, Yeezy→椰子, Lululemon→露露柠檬同款, Alo→ALO同款, Nike→耐克同款, Adidas→阿迪同款)
- Add the product type in Chinese (hoodie→卫衣, pants→裤子, shoes→鞋, bag→包, keychain→钥匙扣)
- Append 厂家 at the end
- Return ONLY the Chinese search term, nothing else
Input: "${kw}"` }]
        })
      });
      const data = await res.json();
      const translated = data.content?.[0]?.text?.trim();
      console.log(`🔄 Translated "${kw}" → "${translated}"`);
      return translated || null;
    } catch (_) { return null; }
  }));

  // Deduplicate translated keywords
  const validCustom = [...new Set(translatedCustom.filter(Boolean))];
  console.log("🔑 Search queries:", { base, chinese, originalCustom: customKeywords, translatedCustom: validCustom });

  // Build search promises — custom keywords take priority, then auto searches
  const searchPromises = [];

  if (validCustom.length > 0) {
    for (const kw of validCustom) {
      searchPromises.push(
        search1688API(kw).then(r => ({ results: r, tag: "custom" })).catch(() => ({ results: [], tag: "custom" }))
      );
    }
  }

  // If no custom keywords, use Claude's extra Chinese keywords
  if (validCustom.length === 0) {
    const extraQueries = keywords.chineseKeywords?.slice(1, 3) || [];
    for (const kw of extraQueries) {
      searchPromises.push(
        search1688API(kw).then(r => ({ results: r, tag: "custom" })).catch(() => ({ results: [], tag: "custom" }))
      );
    }
  }

  // Get brand keyword to force into every search
  const brandKw = (keywords.brandKeywords || [])[0] || "";
  const brandPrefix = brandKw ? `${brandKw} ` : "";

  // Always also run the 3 auto searches — with brand keyword forced in
  searchPromises.push(
    search1688API(`${brandPrefix}${base} 厂家`).then(r => ({ results: r, tag: "factory" })).catch(() => ({ results: [], tag: "factory" })),
    search1688API(`${brandPrefix}${chinese} 源头工厂`).then(r => ({ results: r, tag: "oem" })).catch(() => ({ results: [], tag: "oem" })),
    search1688API(`${brandPrefix}${chinese} 过验`).then(r => ({ results: r, tag: "passing" })).catch(() => ({ results: [], tag: "passing" })),
  );

  const settled = await Promise.all(searchPromises);
  for (const { results, tag } of settled) addResults(results, tag);

  return { keywords, results: allResults };
}

// ─── Filter + sort ────────────────────────────────────────────────────────────
function applyFiltersAndSort(results, session, keywords, customKeywords = []) {
  let out = [...results];

  // If user searched for passing/green fork — show ONLY passing results first
  const wantsPassing = customKeywords.some(kw =>
    kw.toLowerCase().includes("green fork") ||
    kw.toLowerCase().includes("passing") ||
    kw.toLowerCase().includes("过验") ||
    kw.toLowerCase().includes("绿叉")
  );
  if (wantsPassing) {
    const passingOnly = out.filter(r => r.searchTag === "passing" || detectListingType(r).type === "passing");
    if (passingOnly.length >= 3) out = passingOnly;
    else out = [...passingOnly, ...out.filter(r => !passingOnly.includes(r))]; // passing first, then others
  }

  // Strict relevance filter — remove results with no connection to the search query
  const productKws = (keywords?.englishKeywords || []).join(" ").toLowerCase();
  const brandKws2 = (keywords?.brandKeywords || []).join(" ").toLowerCase();
  const chineseKws = (keywords?.chineseKeywords || []).join(" ").toLowerCase();
  const pt = (keywords?.productType || "").toLowerCase();
  const allSearchKws = `${productKws} ${brandKws2} ${chineseKws} ${pt}`.toLowerCase();

  // Extract meaningful words from search (3+ chars)
  const searchWords = allSearchKws.split(/[\s,，]+/).filter(w => w.length >= 2);

  if (searchWords.length > 0) {
    const relevantResults = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "") + " " + r.seller).toLowerCase();
      // Must match at least ONE search word
      return searchWords.some(w => t.includes(w));
    });
    // Only apply if it doesn't wipe everything
    if (relevantResults.length >= 3) out = relevantResults;
  }
  const hasBrand = (keywords?.brandKeywords || []).length > 0;
  const brandTerms = (keywords?.brandKeywords || []).join(" ").toLowerCase();
  if (hasBrand && brandTerms.length > 2) {
    const brandWords = brandTerms.split(/[\s,，]+/).filter(b => b.length > 1);
    const brandFiltered = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "")).toLowerCase();
      // Must have brand keyword OR 同款/仿/同style
      return brandWords.some(b => t.includes(b)) ||
        t.includes("同款") || t.includes("同style") ||
        t.includes("same style") || t.includes("same as");
    });
    // Only apply if we still have at least 5 results — otherwise show everything
    if (brandFiltered.length >= 5) {
      out = brandFiltered;
    } else if (brandFiltered.length > 0) {
      // Put brand matches first, then others
      const others = out.filter(r => !brandFiltered.includes(r));
      out = [...brandFiltered, ...others];
    }
  }

  // Filter by product type relevance using original Chinese title
  const productType = (keywords?.productType || "").toLowerCase();
  const englishKws = (keywords?.englishKeywords || []).join(" ").toLowerCase();
  const allKws = productType + " " + englishKws;

  const isKeychain = ["keychain", "key chain", "key ring", "钥匙扣", "钥匙圈"].some(w => allKws.includes(w));
  const isWallet = ["wallet", "card holder", "purse"].some(w => allKws.includes(w));
  const isHoodie = ["hoodie", "sweatshirt", "pullover", "crewneck"].some(w => allKws.includes(w));
  const isShirt = ["shirt", "tee", "t-shirt", "tank"].some(w => allKws.includes(w));
  const isJacket = ["jacket", "coat", "outerwear", "bomber", "varsity"].some(w => allKws.includes(w));
  const isShoes = ["shoe", "sneaker", "boot", "trainer", "footwear"].some(w => allKws.includes(w));
  const isBag = ["bag", "purse", "wallet", "handbag", "tote", "backpack"].some(w => allKws.includes(w));
  const isAccessory = ["hat", "cap", "belt", "sock", "glove", "bracelet", "necklace", "ring", "charm"].some(w => allKws.includes(w));

  if (isKeychain) {
    const brandKws = (keywords?.brandKeywords || []).join(" ").toLowerCase();
    const hasBrand = brandKws.length > 0;
    out = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "")).toLowerCase();
      const hasItem = t.includes("钥匙") || t.includes("key") || t.includes("挂件") || t.includes("挂饰");
      if (!hasItem) return false;
      // If we have brand keywords, require at least one brand signal
      if (hasBrand) {
        const brandMatch = brandKws.split(/[\s,]+/).some(bk => bk.length > 1 && t.includes(bk));
        return brandMatch;
      }
      return true;
    });
  } else if (isWallet) {
    out = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "")).toLowerCase();
      return t.includes("钱包") || t.includes("wallet") || t.includes("card");
    });
  } else if (isHoodie) {
    out = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "")).toLowerCase();
      return t.includes("卫衣") || t.includes("帽衫") || t.includes("hoodie") || t.includes("sweatshirt");
    });
  } else if (isShoes) {
    out = out.filter(r => {
      const t = (r.title + " " + (r.originalTitle || "")).toLowerCase();
      return t.includes("鞋") || t.includes("shoe") || t.includes("sneaker");
    });
  }

  // If filtering wiped everything, skip it
  if (out.length < 3) out = [...results];

  // NSFW / irrelevant product filter
  const blockedTerms = [
    "adult", "sex", "dildo", "vibrat", "erotic", "intimate toy",
    "成人", "情趣", "跳蛋", "按摩棒", "飞机杯", "避孕",
    "shelf", "rack", "shelving", "storage rack", "metal shelf",
    "toy car", "plastic toy", "action figure", "doll", "stuffed",
  ];
  out = out.filter(r => {
    const text = (r.title + " " + r.originalTitle).toLowerCase();
    return !blockedTerms.some(term => text.includes(term));
  });

  // Smart price filter using CNY (yuan) for accuracy
  const priceFiltered = out.filter(r => {
    if (!r.price) return true;
    const p = r.price;
    if (isKeychain) return p >= 25 && p <= 200;
    if (isHoodie) return p >= 70 && p <= 200;
    if (isShirt) return p >= 40 && p <= 120;
    if (isJacket) return p >= 100 && p <= 300;
    if (isShoes) return p >= 100 && p <= 350;
    if (isBag) return p >= 80 && p <= 500;
    if (isAccessory) return p >= 15 && p <= 150;
    return p >= 20; // generic minimum - filter out obvious trash
  });
  // Only apply price filter if it doesn't wipe everything out
  if (priceFiltered.length >= 3) out = priceFiltered;

  // Min stars filter
  if (session.minStars > 0) out = out.filter(r => r.stars >= session.minStars);

  // Sort
  const sorts = {
    orders: (a, b) => (b.ordersNum || 0) - (a.ordersNum || 0),
    reviews: (a, b) => (b.stars || 0) - (a.stars || 0),
    price: (a, b) => (a.priceUSD || 9999) - (b.priceUSD || 9999),
  };
  out.sort(sorts[session.sortBy] || sorts.orders);
  return out;
}

// ─── Result embeds ────────────────────────────────────────────────────────────
function truncate(s, max) { return !s ? "N/A" : s.length > max ? s.slice(0, max - 1) + "…" : s; }

function buildResultEmbeds(results, session, keywords, imageUrl) {
  const embeds = [];
  const identified = [...(keywords.brandKeywords || []), ...(keywords.englishKeywords || [])].slice(0, 4).join(", ");
  const sortLabel = session.sortBy === "orders" ? "📦 Most Sold" : session.sortBy === "price" ? "💰 Lowest Price" : "⭐ Seller Score";

  const sensitiveWarning = keywords.isSensitiveItem 
    ? "\n\n⚠️ **Sensitive Item** — Brand replica may be seized at customs. Ship carefully!" 
    : "";

  embeds.push(new EmbedBuilder()
    .setTitle("🏭  1688 Factory Results")
    .setColor(keywords.isSensitiveItem ? 0xff6b00 : 0x00ae86)
    .setThumbnail(imageUrl)
    .setDescription(
      `**🔎 Identified as:** ${identified}\n` +
      `**📊 Sorted by:** ${sortLabel} • **✅ Matches:** ${results.length}` +
      sensitiveWarning +
      `\n\n> 💡 No 1688 account? Share factory link with your FF!\n` +
      `> 💬 Want WeChat? Open factory page → click seller name → find contact info`
    )
    .setTimestamp()
    .setFooter({ text: "Real Sourcer • Claude Vision + 1688 API • Only visible to you" })
  );

  for (const item of results.slice(0, 9)) {
    const detected = detectListingType(item);
    const scoreBar = item.stars > 0
      ? "🟩".repeat(Math.min(Math.round(item.stars), 5)) + "⬜".repeat(Math.max(5 - Math.round(item.stars), 0)) + ` ${item.stars}/5`
      : "⬜⬜⬜⬜⬜ No score";

    const fields = [
      { name: "🏷️ Type", value: detected.label, inline: true },
      { name: "💰 Price", value: String(item.priceText || "N/A"), inline: true },
      { name: "📦 Total Sold", value: String(item.ordersText || "N/A"), inline: true },
      { name: "📍 Location", value: String(item.location || "China"), inline: true },
      { name: "⭐ Seller Score", value: String(scoreBar), inline: false },
    ];

    // Add vendor info for top 3
    if (item.vendorInfo) {
      const v = item.vendorInfo;
      const extraInfo = [
        v.years ? `📅 ${v.years} yrs on 1688` : null,
        v.salesVolume30d ? `🔥 ${parseInt(v.salesVolume30d).toLocaleString()} sold (30d)` : null,
        v.returnRate ? `↩️ ${v.returnRate} return rate` : null,
      ].filter(Boolean).join("\n");
      if (extraInfo) fields.push({ name: "🏪 Vendor Stats", value: extraInfo, inline: false });
      if (v.shopUrl) fields.push({ name: "🏬 Store", value: `[View Full Store](${v.shopUrl})`, inline: true });
    }

    fields.push({ name: "🔗 Factory Link", value: `[Open on 1688](${item.url})`, inline: true });
    if (item.videoUrl) {
      fields.push({ name: "🎥 Product Video", value: `[Watch Video](${item.videoUrl})`, inline: true });
    }
    fields.push({ name: "💬 Get WeChat", value: "⚠️ **NEVER mention WeChat on 1688** — you'll get flagged!\nInstead: open chat with seller → send the image shown in the dashboard\nThey'll understand and reply with their WeChat off-platform", inline: false });

    const embed = new EmbedBuilder()
      .setColor(detected.color)
      .setTitle(`${detected.label} — ${truncate(item.seller, 40)}`)
      .setURL(item.url)
      .setDescription(`**${truncate(item.title, 150)}**`)
      .addFields(fields);

    if (item.image?.startsWith("http")) embed.setThumbnail(item.image);
    embeds.push(embed);
  }
  return embeds;
}

// ─── Result cache for downloads ───────────────────────────────────────────────
const resultCache = new Map();

// ─── Generate CSV ─────────────────────────────────────────────────────────────
function generateCSV(results, keywords) {
  const identified = [...(keywords.brandKeywords || []), ...(keywords.englishKeywords || [])].join(", ");
  const brand = (keywords.brandKeywords || []).join(", ") || "N/A";
  const productType = keywords.productType || "N/A";

  const rows = [
    ["=== REAL SOURCER EXPORT ===", "", "", "", "", ""],
    ["Brand:", brand, "", "", "", ""],
    ["Product:", productType, "", "", "", ""],
    ["Identified As:", identified, "", "", "", ""],
    ["", "", "", "", "", ""],
    ["Type", "Seller", "Price", "Total Sold", "Seller Score", "1688 Link"],
  ];

  for (const item of results) {
    const detected = detectListingType(item);
    rows.push([
      detected.label.replace(/[^\w\s\/()]/g, "").trim(),
      item.seller || "N/A",
      item.price ? `¥${item.price} ($${item.priceUSD})` : "N/A",
      item.ordersNum ? item.ordersNum.toLocaleString() : "N/A",
      item.stars ? `${item.stars}/5` : "N/A",
      item.url || "",
    ]);
  }
  return rows.map(r => r.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(",")).join("\n");
}
client.on("interactionCreate", async (interaction) => {
  try {
    const userId = interaction.user.id;

    if (interaction.isChatInputCommand() && interaction.commandName === "dashboard") {
      await interaction.reply(buildDashboard(getSession(userId)));
      return;
    }

    if (interaction.isButton()) {
      const session = getSession(userId);
      const id = interaction.customId;
      if (id === "download_csv") {
        const cached = resultCache.get(userId);
        if (!cached) {
          await interaction.reply({ content: "❌ No results to save — run a search first!", ephemeral: true });
          return;
        }

        const { filtered, keywords } = cached;
        const brand = (keywords.brandKeywords || []).join(", ") || "Unknown";
        const productType = keywords.productType || "product";
        const identified = [...(keywords.brandKeywords || []), ...(keywords.englishKeywords || [])].slice(0, 4).join(", ");

        // Build DM embeds
        const dmEmbeds = [];

        // Count types
        const typeCounts = {};
        for (const item of filtered) {
          const detected = detectListingType(item);
          typeCounts[detected.label] = (typeCounts[detected.label] || 0) + 1;
        }
        const typeBreakdown = Object.entries(typeCounts)
          .map(([label, count]) => `${label}: **${count}**`)
          .join("\n");

        // Header embed
        dmEmbeds.push(new EmbedBuilder()
          .setTitle(`🏭 Your 1688 Results — ${brand} ${productType}`)
          .setColor(0x00ae86)
          .setDescription(
            `**Identified as:** ${identified}\n**Results saved:** ${filtered.length}\n\n` +
            `**📊 Breakdown:**\n${typeBreakdown}\n\n` +
            `Here are your factory links 👇`
          )
          .setTimestamp()
          .setFooter({ text: "Real Sourcer • Saved Results" })
        );

        // Result embeds (up to 9, simplified for DM)
        for (const item of filtered.slice(0, 9)) {
          const detected = detectListingType(item);
          const scoreBar = item.stars > 0
            ? "🟩".repeat(Math.min(Math.round(item.stars), 5)) + "⬜".repeat(Math.max(5 - Math.round(item.stars), 0)) + ` ${item.stars}/5`
            : "⬜⬜⬜⬜⬜ No score";

          dmEmbeds.push(new EmbedBuilder()
            .setColor(detected.color)
            .setTitle(`${detected.label} — ${truncate(item.seller, 40)}`)
            .setURL(item.url)
            .setDescription(`**${truncate(item.title, 100)}**`)
            .addFields(
              { name: "💰 Price", value: item.priceText || "N/A", inline: true },
              { name: "📦 Sold", value: item.ordersText || "N/A", inline: true },
              { name: "⭐ Score", value: scoreBar, inline: false },
              { name: "🔗 Link", value: `[Open on 1688](${item.url})`, inline: false },
            )
          );
          if (item.image?.startsWith("http")) dmEmbeds[dmEmbeds.length - 1].setThumbnail(item.image);
        }

        // Try to DM the user
        try {
          const dmChannel = await interaction.user.createDM();
          // Discord allows max 10 embeds per message, send in chunks
          for (let i = 0; i < dmEmbeds.length; i += 10) {
            await dmChannel.send({ embeds: dmEmbeds.slice(i, i + 10) });
          }
          await interaction.reply({ content: "✅ **Results sent to your DMs!** Check your direct messages.", ephemeral: true });
        } catch (dmErr) {
          // DMs disabled — fall back to ephemeral message
          await interaction.reply({ content: "❌ Couldn't send DM — you may have DMs disabled. Enable DMs from server members in your privacy settings!", ephemeral: true });
        }
        return;
      }
      else if (id === "stars_0") session.minStars = 0;
      else if (id === "stars_3") session.minStars = 3;
      else if (id === "stars_4") session.minStars = 4;
      else if (id === "stars_5") session.minStars = 5;
      else if (id === "sort_orders") session.sortBy = "orders";
      else if (id === "sort_reviews") session.sortBy = "reviews";
      else if (id === "sort_price") session.sortBy = "price";
      else if (id === "open_search") {
        const modal = new ModalBuilder().setCustomId("image_modal").setTitle("🔍 Search 1688");
        modal.addComponents(
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("image_url")
              .setLabel("Product Image URL")
              .setStyle(TextInputStyle.Short)
              .setPlaceholder("https://... (any direct image link)")
              .setRequired(true)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("keyword_1")
              .setLabel("Custom Search 1 (auto-translated!)")
              .setStyle(TextInputStyle.Short)
              .setPlaceholder("e.g. LV keychain or 老花钥匙扣 — any language works!")
              .setRequired(false)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("keyword_2")
              .setLabel("Custom Search 2 (auto-translated!)")
              .setStyle(TextInputStyle.Short)
              .setPlaceholder("e.g. Gucci wallet or Jordan hoodie")
              .setRequired(false)
          ),
          new ActionRowBuilder().addComponents(
            new TextInputBuilder()
              .setCustomId("keyword_3")
              .setLabel("Custom Search 3 (auto-translated!)")
              .setStyle(TextInputStyle.Short)
              .setPlaceholder("e.g. North Face jacket factory")
              .setRequired(false)
          ),
        );
        await interaction.showModal(modal);
        return;
      }
      await interaction.update(buildDashboard(session));
      return;
    }

    if (interaction.type === InteractionType.ModalSubmit && interaction.customId === "image_modal") {
      const imageUrl = interaction.fields.getTextInputValue("image_url").trim();
      const kw1 = interaction.fields.getTextInputValue("keyword_1").trim();
      const kw2 = interaction.fields.getTextInputValue("keyword_2").trim();
      const kw3 = interaction.fields.getTextInputValue("keyword_3").trim();
      const customKeywords = [kw1, kw2, kw3].filter(Boolean);
      const session = getSession(userId);

      await interaction.deferReply({ flags: 64 });
      await interaction.editReply({ embeds: [new EmbedBuilder()
        .setColor(0xffa500)
        .setTitle("🔄 Searching...")
        .setDescription("🤖 **Step 1/3:** Claude Vision analyzing your image...\n⏳ This takes about 10-15 seconds")
      ]});

      try {
        const { keywords, results: raw } = await searchByImage(imageUrl, customKeywords);
        const identified = [...(keywords.brandKeywords || []), ...(keywords.englishKeywords || [])].slice(0, 3).join(", ");

        await interaction.editReply({ embeds: [new EmbedBuilder()
          .setColor(0xffa500)
          .setTitle("🔄 Searching...")
          .setDescription(`✅ **Identified:** ${identified}\n🔍 **Step 2/3:** Searching 1688 factories...\n📊 **Step 3/3:** Fetching vendor stats for top results...`)
        ]});

        const filtered = applyFiltersAndSort(raw, session, keywords, customKeywords);
        console.log(`📊 Raw: ${raw.length} → Filtered: ${filtered.length}`);

        // Fetch vendor info + video for top 3 filtered results
        await Promise.all(filtered.slice(0, 3).map(async (r) => {
          const [vendorInfo, videoUrl] = await Promise.all([
            r.vendorId ? getVendorInfo(r.vendorId) : null,
            r.itemId ? getItemDescription(r.itemId) : null,
          ]);
          if (vendorInfo) r.vendorInfo = vendorInfo;
          if (videoUrl) r.videoUrl = videoUrl;
        }));

        if (!filtered.length) {
          await interaction.editReply({ embeds: [new EmbedBuilder()
            .setColor(0xff0000)
            .setTitle("❌ No results found")
            .setDescription(
              `Got **${raw.length}** total results but none passed your filters.\n\n` +
              `**Identified as:** ${identified}\n\n` +
              `Try setting Score filter to **Any** or a different sort.`
            )
          ]});
          return;
        }

        // Store results for download
        resultCache.set(userId, { filtered, keywords, timestamp: Date.now() });

        const downloadRow = new ActionRowBuilder().addComponents(
          new ButtonBuilder()
            .setCustomId("download_csv")
            .setLabel("📩 Save to DMs")
            .setStyle(ButtonStyle.Secondary)
        );

        await interaction.editReply({
          embeds: buildResultEmbeds(filtered, session, keywords, imageUrl),
          components: [downloadRow],
        });
      } catch (err) {
        console.error("Search error:", err);
        await interaction.editReply({ embeds: [new EmbedBuilder()
          .setColor(0xff0000)
          .setTitle("❌ Search Failed")
          .setDescription(`\`\`\`${err.message}\`\`\``)
        ]});
      }
    }
  } catch (err) {
    console.error("Interaction error:", err);
    try {
      if (!interaction.replied && !interaction.deferred)
        await interaction.reply({ content: "Something went wrong. Try again.", ephemeral: true });
    } catch (_) {}
  }
});

// ─── Startup ──────────────────────────────────────────────────────────────────
client.once("ready", () => console.log(`✅ Bot online as ${client.user.tag}`));
client.on("error", console.error);
process.on("unhandledRejection", console.error);
process.on("uncaughtException", console.error);

(async () => {
  try {
    console.log("🚀 Starting Real Sourcer bot...");
    // Register commands with timeout — skip if Discord API is slow
    try {
      await Promise.race([
        registerCommands(),
        new Promise((_, reject) => setTimeout(() => reject(new Error("timeout")), 10000))
      ]);
    } catch (e) {
      console.log("⚠️ Command registration skipped:", e.message, "(bot will still work)");
    }
    await client.login(TOKEN);
  } catch (err) {
    console.error("❌ Startup failed:", err);
    process.exit(1);
  }
})();