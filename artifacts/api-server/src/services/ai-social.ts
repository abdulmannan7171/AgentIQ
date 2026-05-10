export interface PostSuggestion {
  title: string;
  caption: string;
  hashtags: string[];
  platforms: string[];
  category: "educational" | "promotional" | "engagement" | "storytelling" | "trending";
  tone: string;
}

const NICHE_CONTENT: Record<string, PostSuggestion[]> = {
  hvac: [
    { title: "Energy Saving Tip", caption: "🌡️ Did you know? Setting your thermostat just 2°F lower in winter can save up to 5% on your heating bill.\n\nSmall changes make a BIG difference — and your wallet will thank you!\n\n💡 What's your go-to energy-saving tip?", hashtags: ["#HVACTips", "#EnergySaving", "#HomeComfort", "#SmartHome", "#HeatingSolutions"], platforms: ["facebook", "instagram"], category: "educational", tone: "friendly" },
    { title: "Seasonal Maintenance Reminder", caption: "🍂 Fall is here — is your HVAC system ready?\n\nA seasonal tune-up keeps your system running at peak efficiency and prevents unexpected breakdowns on the coldest nights.\n\n📞 Schedule your maintenance check today before slots fill up!", hashtags: ["#HVACMaintenance", "#FallReady", "#HomeHeating", "#HVAC", "#ComfortMatters"], platforms: ["facebook", "instagram", "linkedin"], category: "promotional", tone: "urgent" },
    { title: "Indoor Air Quality", caption: "😤 Coughing, sneezing, or feeling stuffy at home?\n\nPoor indoor air quality affects 1 in 4 households — and your HVAC system is the first line of defense.\n\nHere's what we recommend:\n✅ Change filters every 60-90 days\n✅ Schedule annual duct cleaning\n✅ Consider a whole-home air purifier\n\nWhich of these are you already doing?", hashtags: ["#IndoorAirQuality", "#HealthyHome", "#HVAC", "#AirPurification", "#CleanAir"], platforms: ["facebook", "instagram"], category: "educational", tone: "informative" },
    { title: "Customer Testimonial Prompt", caption: "We love hearing from our customers! ❤️\n\n\"Best HVAC service I've ever had — showed up on time, explained everything clearly, and had us running cool again in just 2 hours.\"\n— A happy customer 🌟\n\nDon't let the heat beat you — we're here when you need us!", hashtags: ["#HVACService", "#CustomerLove", "#5StarService", "#Testimonial", "#TrustUs"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "warm" },
  ],
  realestate: [
    { title: "Market Update", caption: "📊 Local Market Update!\n\nHomes in our area are selling faster than ever — average days on market is down to just 18 days.\n\nThinking about buying or selling? Now is a great time to have a conversation.\n\n📲 Drop a \"YES\" in the comments if you want a free home valuation!", hashtags: ["#RealEstate", "#MarketUpdate", "#HomeSelling", "#LocalMarket", "#RealEstateAgent"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "informative" },
    { title: "New Listing Announcement", caption: "🏡 JUST LISTED — and it won't last long!\n\n✨ 4 bed | 3 bath | 2,400 sqft\n📍 Coveted neighborhood with top-rated schools\n🏊 Stunning backyard with heated pool\n💰 Priced to sell\n\nDM me for a private showing before it hits the market!", hashtags: ["#JustListed", "#DreamHome", "#RealEstate", "#HomeForSale", "#NewListing"], platforms: ["facebook", "instagram"], category: "promotional", tone: "exciting" },
    { title: "Buyer Tips", caption: "🔑 First-time homebuyer? Here are 5 things nobody tells you:\n\n1️⃣ Get pre-approved BEFORE you start looking\n2️⃣ Budget for closing costs (2-5% of purchase price)\n3️⃣ Never skip the home inspection\n4️⃣ Think about resale value from day one\n5️⃣ Trust your gut — your home should feel right\n\nWhich tip was most helpful? Save this for later! 📌", hashtags: ["#FirstTimeHomebuyer", "#HomeBuyingTips", "#RealEstateTips", "#HomeOwnership", "#HouseHunting"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "helpful" },
    { title: "Behind the Scenes", caption: "Ever wonder what goes into selling a home? 🤔\n\nLast week alone I:\n📸 Coordinated professional photography\n🏠 Hosted 3 open houses\n📝 Reviewed 7 offers\n🤝 Closed 2 deals\n\nEvery transaction is a family's dream come true — that's why I love what I do! ❤️\n\nWhat questions do you have about the selling process?", hashtags: ["#RealtorLife", "#BehindTheScenes", "#RealEstate", "#HomeSelling", "#RealEstateAgent"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "personal" },
  ],
  restaurant: [
    { title: "Daily Special", caption: "🍽️ TODAY'S SPECIAL you don't want to miss!\n\nChef's signature [dish] made with locally-sourced ingredients and a whole lot of love.\n\n🕐 Available today only — limited portions!\n📍 Come in or order online\n\nTag a friend you'd bring for dinner! 👇", hashtags: ["#DailySpecial", "#FoodieLife", "#FreshFood", "#RestaurantLife", "#LocalFood"], platforms: ["facebook", "instagram"], category: "promotional", tone: "appetizing" },
    { title: "Foodie Story", caption: "Every great meal starts with a story. 📖\n\nOur [signature dish] recipe has been in the family for 3 generations — passed down with care and perfected over decades.\n\nWhen you taste it, you taste history. ❤️\n\nWhat's your favorite dish on our menu? Tell us in the comments!", hashtags: ["#FoodStory", "#FamilyRecipe", "#RestaurantCommunity", "#Foodie", "#CulinaryArt"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "warm" },
    { title: "Weekend Brunch Promo", caption: "☀️ WEEKEND BRUNCH IS HERE!\n\nJoin us Saturday & Sunday from 10am–3pm for our famous brunch spread:\n🥞 Fluffy pancakes stacked sky-high\n🍳 Eggs Benedict done RIGHT\n🥂 Bottomless mimosas\n\nNo reservation needed — just bring your appetite!\n\n📍 [Address] | 📞 [Phone]\nSee you this weekend!", hashtags: ["#Brunch", "#WeekendVibes", "#BrunchGoals", "#MimosaTime", "#FoodLovers"], platforms: ["facebook", "instagram"], category: "promotional", tone: "fun" },
  ],
  fitness: [
    { title: "Motivation Monday", caption: "💪 MOTIVATION MONDAY — let's get it!\n\nEvery champion started as a beginner. The only bad workout is the one that didn't happen.\n\nWhat's your workout goal this week? Drop it in the comments and let's hold each other accountable! 👇\n\n#MondayMotivation #LetsGo", hashtags: ["#MondayMotivation", "#FitnessGoals", "#GymLife", "#WorkoutMotivation", "#FitFam"], platforms: ["facebook", "instagram"], category: "engagement", tone: "motivational" },
    { title: "Workout Tip", caption: "🏋️ Quick tip that changed my clients' results forever:\n\n**Progressive overload is KING**\n\nYou don't need fancy equipment or a new workout every day. Just consistently do a little more than last time:\n→ Add 5 lbs\n→ Do 1 more rep\n→ Rest 10 seconds less\n\nThat's how real progress happens. Save this! 📌", hashtags: ["#FitnessTips", "#WorkoutTips", "#GymAdvice", "#StrengthTraining", "#FitnessJourney"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "expert" },
    { title: "Client Transformation", caption: "🌟 TRANSFORMATION TUESDAY!\n\nMeet [Client Name]. 6 months ago, they walked in with zero gym experience and a goal to \"just feel better.\"\n\nFast forward to today:\n✅ Lost 28 lbs\n✅ Runs their first 5K\n✅ Sleeps better than ever\n\nThis is what consistency looks like. 💯\n\nReady to start YOUR journey? DM me \"READY\" 👊", hashtags: ["#TransformationTuesday", "#ClientResults", "#FitnessTransformation", "#WeightLoss", "#FitnessCoach"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "inspiring" },
  ],
  dental: [
    { title: "Oral Health Tip", caption: "😁 Did you know flossing isn't just about your teeth?\n\nResearch shows gum disease is linked to heart disease, diabetes, and even Alzheimer's.\n\nThat 2-minute flossing habit? It's protecting your whole body.\n\n💡 Which oral health tip do you always forget to follow?", hashtags: ["#DentalHealth", "#OralCare", "#SmileMore", "#DentalTips", "#HealthyHabits"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "informative" },
    { title: "New Patient Special", caption: "✨ NEW PATIENT SPECIAL — Limited Time!\n\nWe're welcoming new patients with a complete dental exam, cleaning & X-rays for just $99 (value $350+)\n\nBecause everyone deserves a healthy, confident smile — regardless of how long it's been. No judgment here. 😊\n\n📞 Call us today or book online — spots are filling up fast!", hashtags: ["#DentalSpecial", "#NewPatient", "#SmileGoals", "#AffordableDentist", "#HealthySmile"], platforms: ["facebook", "instagram"], category: "promotional", tone: "welcoming" },
    { title: "Before & After", caption: "The smile that changed everything ✨\n\nThis patient came to us feeling embarrassed to smile in photos. After their treatment, they couldn't stop!\n\nCosmetic dentistry isn't just about looks — it's about confidence. It's about not hiding your joy.\n\n💬 What would YOU do with a brand new smile?", hashtags: ["#SmileTransformation", "#CosmeticDentistry", "#BeforeAndAfter", "#ConfidentSmile", "#Dentist"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "emotional" },
  ],
  salon: [
    { title: "New Style Reveal", caption: "💇‍♀️ Transformation complete — and she's OBSESSED!\n\nFrom box-dye damage to gorgeous, healthy balayage ✨\n\nOur stylist worked her magic with:\n🎨 Custom color formula\n✂️ Precision cut\n💆‍♀️ Deep conditioning treatment\n\nReady for your glow-up? Book your consultation — link in bio! 💫", hashtags: ["#HairTransformation", "#Balayage", "#SalonLife", "#HairColor", "#HairGoals"], platforms: ["facebook", "instagram"], category: "promotional", tone: "exciting" },
    { title: "Hair Care Tip", caption: "🚿 Stop washing your hair every day!\n\nOver-washing strips your hair's natural oils, leading to:\n❌ Frizz\n❌ Split ends\n❌ Dull color\n\nInstead, try:\n✅ Washing 2-3x per week\n✅ Using dry shampoo on off days\n✅ A silk pillowcase at night\n\nYour hair will thank you! 💁‍♀️ Save this tip!", hashtags: ["#HairCareTips", "#HealthyHair", "#SalonTips", "#HairRoutine", "#HairAdvice"], platforms: ["facebook", "instagram"], category: "educational", tone: "helpful" },
  ],
};

const GENERIC_SUGGESTIONS: PostSuggestion[] = [
  { title: "Behind the Scenes", caption: "Ever wonder what happens behind the scenes? 🎬\n\nToday we're pulling back the curtain and showing you a day in our world.\n\nFrom the early morning prep to the final details — everything we do is for you.\n\nDrop a ❤️ if you love behind-the-scenes content!", hashtags: ["#BehindTheScenes", "#SmallBusiness", "#BusinessLife", "#OurStory", "#TeamWork"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "authentic" },
  { title: "Customer Appreciation", caption: "To our incredible customers — THANK YOU! 🙏\n\nWe started this journey with a dream and you made it real. Every review, every referral, every kind word means everything to us.\n\nWe're here because of YOU. 💙\n\nTag someone who deserves some appreciation today! 👇", hashtags: ["#CustomerAppreciation", "#ThankYou", "#SmallBusiness", "#Community", "#Grateful"], platforms: ["facebook", "instagram"], category: "engagement", tone: "heartfelt" },
  { title: "FAQ Post", caption: "📬 You asked, we answered!\n\n\"What makes you different from other businesses?\"\n\nHonest answer: It's not just what we do — it's HOW we do it.\n\n✅ We pick up the phone when you call\n✅ We follow up after every job\n✅ We stand behind our work 100%\n\nAny other questions? Drop them below! 👇", hashtags: ["#FAQ", "#SmallBusiness", "#CustomerService", "#WhyUs", "#LocalBusiness"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "conversational" },
  { title: "Local Community Shoutout", caption: "🏙️ Proud to be part of this incredible community!\n\nWe've been serving this area for [X years] and we couldn't be more grateful for the trust and support you've shown us.\n\nShoutout to all the amazing local businesses and neighbors who make this community special! 🙌\n\nTag your favorite local business below! ⬇️", hashtags: ["#LocalBusiness", "#CommunityLove", "#ShopLocal", "#SupportSmallBusiness", "#LocalFirst"], platforms: ["facebook", "instagram"], category: "engagement", tone: "community" },
  { title: "Team Introduction", caption: "Meet the team behind the magic! 👋\n\nWe're proud of the incredible people who show up every day with passion and dedication to deliver the best possible experience.\n\n💪 Swipe to meet everyone!\n\nWho's your favorite team member? Let us know! 😄", hashtags: ["#MeetTheTeam", "#OurTeam", "#TeamWork", "#SmallBusiness", "#PeopleFirst"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "personal" },
  { title: "Before & After", caption: "The results speak for themselves! 🤩\n\nBefore → After ✨\n\nThis is why we love what we do. Seeing the transformation — and more importantly, seeing our client's reaction — makes every bit of hard work worth it.\n\nWant results like this? DM us today to get started! 📲", hashtags: ["#BeforeAndAfter", "#Results", "#Transformation", "#ClientResults", "#Proud"], platforms: ["facebook", "instagram"], category: "promotional", tone: "confident" },
];

const TONE_MODIFIERS: Record<string, string> = {
  professional: "Keep it polished and business-focused. Use clear, concise language.",
  casual: "Write in a relaxed, conversational tone — like talking to a friend.",
  funny: "Add humor and wit. Use playful language and relatable observations.",
  inspirational: "Motivate and uplift. Use powerful words that move people to take action.",
  urgent: "Create a sense of urgency. Use time-sensitive language.",
};

const PLATFORM_ADJUSTMENTS: Record<string, string> = {
  linkedin: "Professional tone, industry insights, thought leadership angle.",
  instagram: "Visually-oriented, emoji-rich, strong hook in first line, CTA at end.",
  facebook: "Conversational, community-focused, question or poll element.",
  tiktok: "Trending, youth-friendly, very short and punchy.",
  threads: "Conversational, raw, authentic — like a tweet but longer.",
  youtube: "Detailed, value-packed, educational with clear structure.",
  gbp: "Local-focused, includes location context, review encouragement.",
};

function getNicheKey(niche: string): string {
  const n = (niche || "").toLowerCase();
  if (n.includes("hvac") || n.includes("heat") || n.includes("air condition")) return "hvac";
  if (n.includes("real estate") || n.includes("property") || n.includes("realtor")) return "realestate";
  if (n.includes("restaurant") || n.includes("food") || n.includes("cafe") || n.includes("bakery")) return "restaurant";
  if (n.includes("fitness") || n.includes("gym") || n.includes("personal train")) return "fitness";
  if (n.includes("dental") || n.includes("dentist") || n.includes("orthodontic")) return "dental";
  if (n.includes("salon") || n.includes("beauty") || n.includes("hair") || n.includes("spa")) return "salon";
  return "generic";
}

export function getPostSuggestions(
  niche: string,
  platforms: string[],
  count = 6,
): PostSuggestion[] {
  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? [];
  const allPosts = [...nichePosts, ...GENERIC_SUGGESTIONS];

  const filtered = platforms.length > 0
    ? allPosts.filter(p => p.platforms.some(pl => platforms.includes(pl)))
    : allPosts;

  const pool = filtered.length > 0 ? filtered : allPosts;
  const shuffled = pool.sort(() => Math.random() - 0.5);
  return shuffled.slice(0, count);
}

export function generateCaption(params: {
  topic: string;
  niche: string;
  platform: string;
  tone: string;
  includeEmojis: boolean;
  includeHashtags: boolean;
  includeCallToAction: boolean;
}): { caption: string; hashtags: string[] } {
  const { topic, niche, platform, tone, includeEmojis, includeHashtags, includeCallToAction } = params;

  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? GENERIC_SUGGESTIONS;
  const reference = nichePosts[Math.floor(Math.random() * nichePosts.length)];

  const emojis = includeEmojis ? ["✨", "🔥", "💡", "🌟", "🎯", "💪", "🙌", "❤️", "👋", "📢"][Math.floor(Math.random() * 10)] : "";
  const platformNote = PLATFORM_ADJUSTMENTS[platform] ?? "";
  const toneNote = TONE_MODIFIERS[tone] ?? "";

  const hooks = [
    `Here's what most people don't know about ${topic}:`,
    `${topic} changed everything for us — here's how:`,
    `The truth about ${topic} that nobody talks about:`,
    `If you're struggling with ${topic}, read this:`,
    `3 things you need to know about ${topic}:`,
    `We tried ${topic} for 30 days — here's what happened:`,
    `This is your reminder about ${topic}:`,
  ];

  const bodies = [
    `When it comes to ${topic}, the details matter more than you think.\n\nWe've helped hundreds of clients navigate this — and every time, the results speak for themselves.\n\nThe key? Consistency, trust, and a team that genuinely cares.\n\nWant to learn more? We're here to help.`,
    `${topic} doesn't have to be complicated.\n\nBreak it down:\n✅ Start with the basics\n✅ Build consistency\n✅ Track your progress\n✅ Adjust as needed\n\nSimple? Yes. Easy? That's where we come in.`,
    `We've been in the ${niche} industry long enough to know: ${topic} is always top of mind for our clients.\n\nAnd we get it — it matters. That's why we've built our entire approach around making ${topic} seamless for you.\n\nHere's what sets us apart: we actually listen.`,
  ];

  const ctas = includeCallToAction ? [
    "\n\n💬 Drop your questions in the comments — we read every one!",
    "\n\n📲 DM us to learn more about how we can help.",
    "\n\n👉 Ready to get started? Book your free consultation today!",
    "\n\n🔔 Follow us for more tips like this!",
    "\n\n✨ Share this with someone who needs to hear it!",
  ] : [""];

  const hook = hooks[Math.floor(Math.random() * hooks.length)];
  const body = bodies[Math.floor(Math.random() * bodies.length)];
  const cta = ctas[Math.floor(Math.random() * ctas.length)];

  const caption = platform === "linkedin"
    ? `${hook}\n\n${body}${cta}`
    : platform === "threads" || platform === "tiktok"
    ? `${emojis} ${topic} — here's the real deal:\n\n${body.split("\n").slice(0, 3).join("\n")}${cta}`
    : `${emojis} ${hook}\n\n${body}${cta}`;

  const hashtagSuggestions = includeHashtags
    ? (reference?.hashtags ?? ["#SmallBusiness", "#LocalBusiness", "#Community", "#Marketing", "#GrowthMindset"])
    : [];

  return { caption, hashtags: hashtagSuggestions };
}

export function rewriteCaption(params: {
  originalCaption: string;
  tone: string;
  platform: string;
}): string {
  const { originalCaption, tone, platform } = params;

  const toneMap: Record<string, string[]> = {
    professional: ["This is what we deliver:", "Our commitment to excellence:", "Proud to share:"],
    casual: ["Okay but hear me out —", "So this happened today 👀", "Real talk —"],
    funny: ["No cap 🧢 —", "Plot twist:", "Nobody asked, but —"],
    inspirational: ["Your reminder today:", "This one's for you:", "Believe it —"],
    urgent: ["⏰ Last chance:", "Don't wait on this:", "Act now —"],
    shorter: ["Quick update:", "Short & sweet:", "In case you missed it:"],
    longer: ["Let me break this down for you:", "Here's the full story:", "Worth reading to the end:"],
    "add-hooks": ["Stop scrolling — this one matters:", "Controversial opinion:", "The thing about this that surprises everyone:"],
    "add-emojis": ["✨", "🔥", "💡"],
  };

  const prefix = (toneMap[tone] ?? toneMap["professional"])[Math.floor(Math.random() * 3)];
  const suffix = tone === "shorter"
    ? originalCaption.split("\n").slice(0, 3).join("\n")
    : tone === "longer"
    ? `${originalCaption}\n\n📌 Save this for later — it's worth revisiting!\n\nAnd if you found this helpful, share it with someone who could use it too. Knowledge is meant to be shared! 🙌`
    : tone === "add-emojis"
    ? originalCaption.replace(/^/gm, (_, offset) => offset === 0 ? "✨ " : "")
    : originalCaption;

  if (platform === "linkedin") {
    return `${prefix}\n\n${suffix}\n\n#ProfessionalGrowth #BusinessInsights`;
  }

  return `${prefix}\n\n${suffix}`;
}

export function suggestHashtags(niche: string, platforms: string[], topic = ""): string[] {
  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? GENERIC_SUGGESTIONS;
  const allHashtags = nichePosts.flatMap(p => p.hashtags);
  const unique = Array.from(new Set(allHashtags));

  const generic = ["#SmallBusiness", "#LocalBusiness", "#Community", "#Marketing", "#Entrepreneur", "#BusinessGrowth", "#CustomerFirst", "#Authentic", "#BehindTheScenes", "#TeamWork"];
  const combined = Array.from(new Set([...unique, ...generic]));

  return combined.sort(() => Math.random() - 0.5).slice(0, 15);
}
