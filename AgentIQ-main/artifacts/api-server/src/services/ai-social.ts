export interface PostSuggestion {
  topic?: string;      // canonical field for API consumers (mirrors title; always present in API responses)
  title: string;       // human-readable headline
  caption: string;
  hashtags: string[];
  platforms: string[];
  category: "educational" | "promotional" | "engagement" | "storytelling" | "trending";
  tone: string;
  seasonalContext?: string;
}

// NOTE: This service uses template/pool-based generation (no LLM call).
// All "AI" output is drawn from curated suggestion pools + seasonal context
// per niche + month. When an OPENAI_API_KEY is provisioned, this service
// can be upgraded to real LLM generation while keeping the same API contract.

// ─── Monthly seasonal topics per niche ────────────────────────────────────────
const MONTHLY_TOPICS: Record<string, string[][]> = {
  hvac: [
    // Jan–Dec (index 0–11)
    ["winter heating efficiency", "frozen pipe prevention", "emergency heating tips", "programmable thermostat setup"],
    ["Valentine's Day comfort deals", "winter air quality indoors", "reduce heating bills", "whole-home humidity control"],
    ["spring AC prep checklist", "filter replacement reminder", "allergen season air quality", "pre-season tune-up deals"],
    ["spring HVAC cleaning tips", "AC readiness check", "tax credit for energy upgrades", "allergy season air purifiers"],
    ["Memorial Day service deals", "summer AC prep", "cooling system checkup", "energy-efficient upgrade incentives"],
    ["summer heat survival guide", "AC maintenance must-dos", "energy bill reduction tips", "cooling efficiency hacks"],
    ["beat extreme summer heat", "emergency AC repair service", "summer energy cost myths", "keep your home cool"],
    ["back-to-school indoor air quality", "end-of-summer HVAC deals", "heat pump maintenance", "air quality for kids"],
    ["fall HVAC prep guide", "heating system checkup", "Labor Day service specials", "seasonal transition tips"],
    ["fall maintenance deals", "heating startup checklist", "thermostat settings for fall", "home winterization tips"],
    ["holiday heating comfort", "winter prep checklist", "Black Friday HVAC deals", "energy savings this winter"],
    ["holiday gift of comfort", "winter emergency prep", "year-end HVAC review", "December energy-saving tips"],
  ],
  realestate: [
    ["new year new home resolutions", "January market predictions", "winter buyer opportunities", "low inventory tips"],
    ["Valentine's Day dream home", "February market update", "love your home selling tips", "buyer season prep"],
    ["spring selling season launch", "March market surge", "curb appeal for spring", "pre-listing checklist"],
    ["spring open house tips", "April market report", "home staging for spring buyers", "tax refund down payment"],
    ["Mother's Day dream home gifts", "May market update", "school district home search", "Memorial Day seller tips"],
    ["summer selling guide", "June graduation + relocation", "outdoor living upgrades ROI", "summer buyer demand"],
    ["July 4th neighborhood features", "summer market cool-down", "investment property tips", "vacation home trends"],
    ["back-to-school home search", "August market update", "family neighborhood features", "fall prep for sellers"],
    ["fall buying opportunities", "September market shift", "Labor Day open house", "price reduction season"],
    ["October scary good deals", "fall curb appeal tips", "before year-end buying", "rate lock strategies"],
    ["Veterans Day homebuyer programs", "November market slowdown", "holiday seller strategies", "gratitude home story"],
    ["year-end tax benefits", "December gift of homeownership", "holiday staging tips", "2025 market preview"],
  ],
  restaurant: [
    ["January health menu specials", "dry January mocktail menu", "new year resolution meals", "winter comfort food"],
    ["Valentine's Day dinner specials", "chocolate dessert showcase", "couple's dining experience", "reservation reminder"],
    ["St. Patrick's Day specials", "spring menu preview", "March community events", "fresh spring ingredients"],
    ["Easter brunch specials", "spring ingredient spotlight", "April restaurant week", "outdoor dining opens"],
    ["Mother's Day brunch", "May graduation dinners", "spring catering season", "local farmers market fresh"],
    ["summer menu launch", "Father's Day specials", "patio dining open", "summer catering events"],
    ["July 4th cookout alternatives", "summer cocktail menu", "heat-proof dining tips", "local summer produce"],
    ["back-to-school family meals", "August community events", "late summer menu", "end-of-summer deals"],
    ["fall harvest menu", "Labor Day BBQ specials", "apple cider season", "fall comfort food launch"],
    ["Halloween themed specials", "fall pumpkin dishes", "October restaurant week", "cozy dining season"],
    ["Thanksgiving catering", "November gratitude specials", "holiday party bookings", "seasonal pie showcase"],
    ["holiday party catering", "Christmas menu specials", "New Year's Eve dinner", "gift card promotions"],
  ],
  fitness: [
    ["New Year resolution support", "January transformation challenge", "winter workout motivation", "gym membership deals"],
    ["Valentine's Day couple workouts", "February fitness challenge", "self-love fitness journey", "heart health month"],
    ["spring transformation start", "March fitness goals check-in", "outdoor workout return", "spring clean your diet"],
    ["April fitness reset", "spring body prep", "outdoor running season", "nutrition spring tips"],
    ["summer prep workout plan", "May fitness milestone", "Memorial Day fitness deals", "beach body readiness"],
    ["summer workout tips", "June hydration fitness tips", "outdoor fitness season", "summer fitness events"],
    ["summer fitness plateau breakers", "July outdoor workout ideas", "heat-safe exercise tips", "summer fitness goals"],
    ["back-to-school fitness routine", "August membership deals", "fall fitness prep", "kids sports season"],
    ["fall fitness challenge launch", "Labor Day fitness events", "September workout motivation", "new routine season"],
    ["Halloween fitness tips", "October transformation results", "fall marathon season", "pumpkin workout jokes"],
    ["holiday fitness survival guide", "November gratitude workout", "family fitness tips", "pre-Thanksgiving burnout"],
    ["December fitness wrap-up", "holiday party fitness tips", "year in review results", "New Year prep"],
  ],
  dental: [
    ["New Year smile resolution", "January check-up reminder", "winter dental deals", "white smile for new year"],
    ["Valentine's Day smile gift", "February dental health month", "love your smile tips", "kissable smile tips"],
    ["spring smile refresh", "March dental check-up", "spring cleaning teeth too", "spring whitening deals"],
    ["April oral health tips", "spring dental reminder", "tax refund smile investment", "family dental check-up"],
    ["Mother's Day smile gift", "May dental health tips", "spring sports mouthguards", "smile confidence boost"],
    ["summer dental tips", "June graduation photos smile", "summer sports safety", "beach vacation smile"],
    ["July 4th BBQ dental tips", "summer smile protection", "hydration for oral health", "back-to-school exams"],
    ["back-to-school exams", "August dental check-up", "sports season mouthguards", "college oral health"],
    ["fall smile freshup", "September dental month", "Labor Day dental specials", "fall cleaning reminder"],
    ["Halloween candy dental tips", "October dental fear awareness", "fall whitening deals", "cavity prevention"],
    ["November gratitude smile", "holiday party smile tips", "Veterans Day dental care", "Thanksgiving dental tips"],
    ["holiday smile gift cards", "December year-end benefits", "Christmas smile specials", "New Year prep smile"],
  ],
  salon: [
    ["New Year new look", "January style refresh", "winter hair care tips", "color trend predictions"],
    ["Valentine's Day glam", "February hair goals", "winter dry hair tips", "romantic look inspiration"],
    ["spring color trends", "March style refresh", "spring hair care tips", "Easter look inspiration"],
    ["April hair transformation", "spring wedding season prep", "color refresh deals", "spring styling trends"],
    ["Mother's Day beauty gifts", "May bridal season", "spring into summer looks", "Memorial Day deals"],
    ["summer hair care tips", "June wedding season", "summer color trends", "humidity hair hacks"],
    ["summer beach hair tips", "July vacation looks", "sun protection for hair", "summer refresh deals"],
    ["back-to-school looks", "August color refresh", "fall fashion preview", "fall color trends teaser"],
    ["fall color trends", "September transformation", "Labor Day beauty deals", "fall style refresh"],
    ["Halloween look inspiration", "October hair trends", "fall color showcase", "wedding season wind-down"],
    ["holiday glam tips", "November gratitude for clients", "holiday party looks", "gift card season"],
    ["holiday party hair", "December year-end specials", "New Year eve looks", "gift cards for loved ones"],
  ],
};

// ─── Niche-specific post content ──────────────────────────────────────────────
const NICHE_CONTENT: Record<string, PostSuggestion[]> = {
  hvac: [
    { title: "Energy Saving Tip", caption: "🌡️ Did you know? Setting your thermostat just 2°F lower in winter can save up to 5% on your heating bill.\n\nSmall changes make a BIG difference — and your wallet will thank you!\n\n💡 What's your go-to energy-saving tip?", hashtags: ["#HVACTips", "#EnergySaving", "#HomeComfort", "#SmartHome", "#HeatingSolutions"], platforms: ["facebook", "instagram"], category: "educational", tone: "friendly" },
    { title: "Seasonal Maintenance Reminder", caption: "🍂 The season is changing — is your HVAC system ready?\n\nA seasonal tune-up keeps your system running at peak efficiency and prevents unexpected breakdowns when you need it most.\n\n📞 Schedule your maintenance check today before slots fill up!", hashtags: ["#HVACMaintenance", "#HomeHeating", "#HVAC", "#ComfortMatters", "#PreventiveMaintenance"], platforms: ["facebook", "instagram", "linkedin"], category: "promotional", tone: "urgent" },
    { title: "Indoor Air Quality", caption: "😤 Coughing, sneezing, or feeling stuffy at home?\n\nPoor indoor air quality affects 1 in 4 households — and your HVAC system is the first line of defense.\n\nHere's what we recommend:\n✅ Change filters every 60-90 days\n✅ Schedule annual duct cleaning\n✅ Consider a whole-home air purifier\n\nWhich of these are you already doing?", hashtags: ["#IndoorAirQuality", "#HealthyHome", "#HVAC", "#AirPurification", "#CleanAir"], platforms: ["facebook", "instagram"], category: "educational", tone: "informative" },
    { title: "Customer Testimonial", caption: "We love hearing from our customers! ❤️\n\n\"Best HVAC service I've ever had — showed up on time, explained everything clearly, and had us running cool again in just 2 hours.\"\n— A happy customer 🌟\n\nDon't let the temperature beat you — we're here when you need us!", hashtags: ["#HVACService", "#CustomerLove", "#5StarService", "#Testimonial", "#TrustUs"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "warm" },
    { title: "Filter Change Reminder", caption: "🔧 Quick reminder: when did you last change your HVAC filter?\n\nMost homeowners forget this simple maintenance step — but a dirty filter forces your system to work 15% harder.\n\nResult: higher energy bills, more wear, shorter system life.\n\nSet a reminder! Your system (and your wallet) will thank you. 💚", hashtags: ["#HVACFilter", "#HomeMaintenanceTips", "#EnergySaving", "#HVAC", "#HomeOwner"], platforms: ["facebook", "instagram"], category: "educational", tone: "helpful" },
    { title: "Emergency Service Post", caption: "🚨 AC out in the middle of summer? We've got you.\n\nOur emergency service team is available when you need us most. No extra weekend fees, no runaround — just fast, reliable service.\n\n📞 Call us now for same-day service. Because comfort can't wait.", hashtags: ["#EmergencyHVAC", "#ACRepair", "#SameDayService", "#HVACService", "#AC"], platforms: ["facebook", "instagram", "gbp"], category: "promotional", tone: "urgent" },
  ],
  realestate: [
    { title: "Market Update", caption: "📊 Local Market Update!\n\nHomes in our area are moving faster than ever — average days on market is down significantly this season.\n\nThinking about buying or selling? Now is a great time to have a conversation.\n\n📲 Drop a \"YES\" in the comments if you want a free home valuation!", hashtags: ["#RealEstate", "#MarketUpdate", "#HomeSelling", "#LocalMarket", "#RealEstateAgent"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "informative" },
    { title: "New Listing Announcement", caption: "🏡 JUST LISTED — and it won't last long!\n\n✨ Stunning home in a coveted neighborhood\n📍 Top-rated schools nearby\n🏊 Amazing outdoor living space\n💰 Priced to sell\n\nDM me for a private showing before the open house!", hashtags: ["#JustListed", "#DreamHome", "#RealEstate", "#HomeForSale", "#NewListing"], platforms: ["facebook", "instagram"], category: "promotional", tone: "exciting" },
    { title: "Buyer Tips", caption: "🔑 First-time homebuyer? Here are 5 things nobody tells you:\n\n1️⃣ Get pre-approved BEFORE you start looking\n2️⃣ Budget for closing costs (2-5% of purchase price)\n3️⃣ Never skip the home inspection\n4️⃣ Think about resale value from day one\n5️⃣ Trust your gut — your home should feel right\n\nWhich tip was most helpful? Save this for later! 📌", hashtags: ["#FirstTimeHomebuyer", "#HomeBuyingTips", "#RealEstateTips", "#HomeOwnership", "#HouseHunting"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "helpful" },
    { title: "Behind the Scenes", caption: "Ever wonder what goes into selling a home? 🤔\n\nLast week alone:\n📸 Coordinated professional photography\n🏠 Hosted multiple open houses\n📝 Reviewed several strong offers\n🤝 Closed a deal that made a family's dream come true\n\nEvery transaction is a milestone — that's why I love what I do! ❤️\n\nWhat questions do you have about the selling process?", hashtags: ["#RealtorLife", "#BehindTheScenes", "#RealEstate", "#HomeSelling", "#RealEstateAgent"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "personal" },
    { title: "Investment Property Tips", caption: "💰 Thinking about real estate as an investment? Here's where most people go wrong:\n\nThey focus on appreciation instead of cash flow.\n\nThe best investment properties:\n✅ Cash flow positive from day one\n✅ Located near job growth corridors\n✅ Have low maintenance costs\n✅ Appeal to long-term renters\n\nWant to find one in our area? Let's talk. 👇", hashtags: ["#RealEstateInvesting", "#InvestmentProperty", "#PassiveIncome", "#RealEstate", "#Landlord"], platforms: ["linkedin", "facebook"], category: "educational", tone: "expert" },
    { title: "Neighborhood Spotlight", caption: "📍 Community spotlight!\n\nThis neighborhood has everything — great schools, walkable streets, amazing restaurants, and a real sense of community.\n\nAnd homes here? They don't last long for a reason.\n\n🏡 Curious what your home is worth in this area? DM me — I'll send you a free, no-obligation report!", hashtags: ["#NeighborhoodSpotlight", "#LocalLiving", "#RealEstate", "#DreamNeighborhood", "#CommunityFirst"], platforms: ["facebook", "instagram"], category: "engagement", tone: "community" },
  ],
  restaurant: [
    { title: "Daily Special", caption: "🍽️ TODAY'S SPECIAL you don't want to miss!\n\nChef's signature dish made with locally-sourced ingredients and a whole lot of love.\n\n🕐 Available today only — limited portions!\n📍 Come in or order online\n\nTag a friend you'd bring for dinner! 👇", hashtags: ["#DailySpecial", "#FoodieLife", "#FreshFood", "#RestaurantLife", "#LocalFood"], platforms: ["facebook", "instagram"], category: "promotional", tone: "appetizing" },
    { title: "Foodie Story", caption: "Every great meal starts with a story. 📖\n\nOur signature recipe has been perfected over years — crafted with care, passed down with pride.\n\nWhen you taste it, you taste tradition. ❤️\n\nWhat's your favorite dish on our menu? Tell us in the comments!", hashtags: ["#FoodStory", "#FamilyRecipe", "#RestaurantCommunity", "#Foodie", "#CulinaryArt"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "warm" },
    { title: "Weekend Specials", caption: "☀️ WEEKEND SPECIALS ARE HERE!\n\nJoin us this weekend for our fan-favorite menu:\n🥞 Comfort dishes made fresh\n🍳 Chef's specials daily\n🥂 Perfect drinks to match\n\nNo reservation needed — just bring your appetite!\n\n📍 Find us on [platform] · 📞 Call to reserve\nSee you this weekend!", hashtags: ["#WeekendSpecials", "#FoodLovers", "#RestaurantLife", "#FreshFood", "#EatLocal"], platforms: ["facebook", "instagram"], category: "promotional", tone: "fun" },
  ],
  fitness: [
    { title: "Motivation Monday", caption: "💪 MOTIVATION MONDAY — let's get it!\n\nEvery champion started as a beginner. The only bad workout is the one that didn't happen.\n\nWhat's your workout goal this week? Drop it in the comments and let's hold each other accountable! 👇\n\n#MondayMotivation #LetsGo", hashtags: ["#MondayMotivation", "#FitnessGoals", "#GymLife", "#WorkoutMotivation", "#FitFam"], platforms: ["facebook", "instagram"], category: "engagement", tone: "motivational" },
    { title: "Workout Tip", caption: "🏋️ Quick tip that changed my clients' results forever:\n\n**Progressive overload is KING**\n\nYou don't need fancy equipment or a new workout every day. Just consistently do a little more than last time:\n→ Add 5 lbs\n→ Do 1 more rep\n→ Rest 10 seconds less\n\nThat's how real progress happens. Save this! 📌", hashtags: ["#FitnessTips", "#WorkoutTips", "#GymAdvice", "#StrengthTraining", "#FitnessJourney"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "expert" },
    { title: "Client Transformation", caption: "🌟 TRANSFORMATION TIME!\n\nThis client walked in with a goal to \"just feel better.\" Look at them now.\n\nConsistency + right plan + accountability = unstoppable results.\n\nThis is what we do here. Every day. For every client.\n\nReady to start YOUR journey? DM me \"READY\" 👊", hashtags: ["#ClientResults", "#FitnessTransformation", "#WeightLoss", "#FitnessCoach", "#Transformation"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "inspiring" },
  ],
  dental: [
    { title: "Oral Health Tip", caption: "😁 Did you know flossing isn't just about your teeth?\n\nResearch shows gum disease is linked to heart disease, diabetes, and even cognitive decline.\n\nThat 2-minute flossing habit? It's protecting your whole body.\n\n💡 Which oral health tip do you always forget?", hashtags: ["#DentalHealth", "#OralCare", "#SmileMore", "#DentalTips", "#HealthyHabits"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "informative" },
    { title: "New Patient Welcome", caption: "✨ NOW WELCOMING NEW PATIENTS!\n\nWe know going to a new dentist can feel intimidating. That's why we've built our practice around making you feel at home.\n\n✅ Gentle, judgment-free care\n✅ Modern, pain-minimizing techniques\n✅ Flexible scheduling that fits your life\n\n📞 Call today to book your first visit — we can't wait to meet you! 😊", hashtags: ["#DentalSpecial", "#NewPatient", "#SmileGoals", "#GentleDentistry", "#HealthySmile"], platforms: ["facebook", "instagram", "gbp"], category: "promotional", tone: "welcoming" },
    { title: "Smile Transformation", caption: "The smile that changed everything ✨\n\nThis patient came to us feeling self-conscious. Now they can't stop smiling.\n\nCosmetic dentistry isn't just about aesthetics — it's about confidence. It's about living your life fully.\n\n💬 What would YOU do with a brand new smile?", hashtags: ["#SmileTransformation", "#CosmeticDentistry", "#BeforeAndAfter", "#ConfidentSmile", "#Dentist"], platforms: ["facebook", "instagram"], category: "storytelling", tone: "emotional" },
  ],
  salon: [
    { title: "Style Reveal", caption: "💇‍♀️ Transformation complete — and she's OBSESSED!\n\nOur stylist worked her magic with a custom approach designed specifically for this client's hair goals.\n\nReady for your glow-up? Book your consultation — link in bio! 💫", hashtags: ["#HairTransformation", "#SalonLife", "#HairColor", "#HairGoals", "#StyleReveal"], platforms: ["facebook", "instagram"], category: "promotional", tone: "exciting" },
    { title: "Hair Care Tip", caption: "🚿 Stop doing THIS to your hair!\n\nOver-washing strips your hair's natural oils, leading to:\n❌ Frizz\n❌ Split ends\n❌ Dull color\n\nInstead, try:\n✅ Washing 2-3x per week\n✅ Using dry shampoo on off days\n✅ A silk pillowcase at night\n\nYour hair will thank you! 💁‍♀️ Save this tip!", hashtags: ["#HairCareTips", "#HealthyHair", "#SalonTips", "#HairRoutine", "#HairAdvice"], platforms: ["facebook", "instagram"], category: "educational", tone: "helpful" },
  ],
};

const GENERIC_SUGGESTIONS: PostSuggestion[] = [
  { title: "Behind the Scenes", caption: "Ever wonder what happens behind the scenes? 🎬\n\nToday we're pulling back the curtain and showing you a day in our world.\n\nFrom the early morning prep to the final details — everything we do is for you.\n\nDrop a ❤️ if you love behind-the-scenes content!", hashtags: ["#BehindTheScenes", "#SmallBusiness", "#BusinessLife", "#OurStory", "#TeamWork"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "authentic" },
  { title: "Customer Appreciation", caption: "To our incredible customers — THANK YOU! 🙏\n\nWe started this journey with a dream and you made it real. Every review, every referral, every kind word means everything to us.\n\nWe're here because of YOU. 💙\n\nTag someone who deserves some appreciation today! 👇", hashtags: ["#CustomerAppreciation", "#ThankYou", "#SmallBusiness", "#Community", "#Grateful"], platforms: ["facebook", "instagram"], category: "engagement", tone: "heartfelt" },
  { title: "FAQ Post", caption: "📬 You asked, we answered!\n\n\"What makes you different from other businesses?\"\n\nHonest answer: It's not just what we do — it's HOW we do it.\n\n✅ We pick up the phone when you call\n✅ We follow up after every job\n✅ We stand behind our work 100%\n\nAny other questions? Drop them below! 👇", hashtags: ["#FAQ", "#SmallBusiness", "#CustomerService", "#WhyUs", "#LocalBusiness"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "conversational" },
  { title: "Local Community Shoutout", caption: "🏙️ Proud to be part of this incredible community!\n\nWe've been serving this area and we couldn't be more grateful for the trust and support you've shown us.\n\nShoutout to all the amazing local businesses and neighbors who make this community special! 🙌\n\nTag your favorite local business below! ⬇️", hashtags: ["#LocalBusiness", "#CommunityLove", "#ShopLocal", "#SupportSmallBusiness", "#LocalFirst"], platforms: ["facebook", "instagram"], category: "engagement", tone: "community" },
  { title: "Team Introduction", caption: "Meet the team behind the magic! 👋\n\nWe're proud of the incredible people who show up every day with passion and dedication.\n\nSwipe to meet everyone!\n\nWho's your favorite team member? Let us know! 😄", hashtags: ["#MeetTheTeam", "#OurTeam", "#TeamWork", "#SmallBusiness", "#PeopleFirst"], platforms: ["facebook", "instagram", "linkedin"], category: "storytelling", tone: "personal" },
  { title: "Before & After", caption: "The results speak for themselves! 🤩\n\nBefore → After ✨\n\nThis is why we love what we do. Seeing the transformation — and more importantly, seeing our client's reaction — makes every bit of hard work worth it.\n\nWant results like this? DM us today to get started! 📲", hashtags: ["#BeforeAndAfter", "#Results", "#Transformation", "#ClientResults", "#Proud"], platforms: ["facebook", "instagram"], category: "promotional", tone: "confident" },
  { title: "5-Star Review Share", caption: "⭐⭐⭐⭐⭐ We're blushing!\n\nWe just received this incredible review and had to share it with you:\n\n\"[Exceptional experience from start to finish. Professional, caring, and truly outstanding service. I'll never go anywhere else.]\"\n\nThis is why we do what we do. Thank you! ❤️\n\nLeave us a review — it makes our day! 👇", hashtags: ["#5StarReview", "#CustomerLove", "#TestimonialTuesday", "#Reviews", "#HappyCustomer"], platforms: ["facebook", "instagram", "gbp"], category: "storytelling", tone: "grateful" },
  { title: "Tip Tuesday", caption: "💡 TIP TUESDAY!\n\nHere's one thing that most people overlook that could save them time, money, or both:\n\n👉 [Your best industry tip here]\n\nThis might seem small, but in our experience it makes a HUGE difference.\n\nSave this post and share it with someone who needs to hear it! 🔖", hashtags: ["#TipTuesday", "#ProTip", "#SmallBusiness", "#LearnSomethingNew", "#ExpertAdvice"], platforms: ["facebook", "instagram", "linkedin"], category: "educational", tone: "helpful" },
];

const TONE_MODIFIERS: Record<string, string> = {
  professional: "Keep it polished and business-focused. Use clear, concise language.",
  casual: "Write in a relaxed, conversational tone — like talking to a friend.",
  funny: "Add humor and wit. Use playful language and relatable observations.",
  inspirational: "Motivate and uplift. Use powerful words that move people to take action.",
  urgent: "Create a sense of urgency. Use time-sensitive language.",
};

function getNicheKey(niche: string): string {
  const n = (niche || "").toLowerCase();
  if (n.includes("hvac") || n.includes("heat") || n.includes("air condition") || n.includes("cooling")) return "hvac";
  if (n.includes("real estate") || n.includes("property") || n.includes("realtor") || n.includes("realty")) return "realestate";
  if (n.includes("restaurant") || n.includes("food") || n.includes("cafe") || n.includes("bakery") || n.includes("catering")) return "restaurant";
  if (n.includes("fitness") || n.includes("gym") || n.includes("personal train") || n.includes("yoga") || n.includes("crossfit")) return "fitness";
  if (n.includes("dental") || n.includes("dentist") || n.includes("orthodontic") || n.includes("teeth")) return "dental";
  if (n.includes("salon") || n.includes("beauty") || n.includes("hair") || n.includes("spa") || n.includes("nail")) return "salon";
  return "generic";
}

// Simple in-memory cache keyed by "accountId:monthIndex"
const suggestionsCache = new Map<string, { suggestions: PostSuggestion[]; cachedAt: number }>();
const CACHE_TTL_MS = 60 * 60 * 1000; // 1 hour

export function getPostSuggestions(
  niche: string,
  platforms: string[] = [],
  count = 6,
  monthIndex?: number,
  cacheKey?: string,
): PostSuggestion[] {
  if (cacheKey) {
    const cached = suggestionsCache.get(cacheKey);
    if (cached && Date.now() - cached.cachedAt < CACHE_TTL_MS) {
      return cached.suggestions.slice(0, count);
    }
  }

  const month = monthIndex ?? new Date().getMonth();
  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? [];
  const allPosts = [...nichePosts, ...GENERIC_SUGGESTIONS];

  // Inject seasonal context into suggestions
  const monthlyTopics = MONTHLY_TOPICS[nicheKey]?.[month] ?? [];
  const seasonalContext = monthlyTopics[0] ?? "";

  const filtered = platforms.length > 0
    ? allPosts.filter(p => p.platforms.length === 0 || p.platforms.some(pl => platforms.includes(pl)))
    : allPosts;

  const pool = filtered.length >= count ? filtered : allPosts;
  const shuffled = [...pool].sort(() => Math.random() - 0.5);
  const result: PostSuggestion[] = shuffled.slice(0, count).map(s => ({ ...s, topic: s.title, seasonalContext: seasonalContext || undefined }));

  // Add a seasonal suggestion at the top if we have monthly topics
  if (monthlyTopics.length > 0 && result.length > 0) {
    const seasonalSuggestion: PostSuggestion = buildSeasonalSuggestion(nicheKey, niche, monthlyTopics, month);
    result.unshift(seasonalSuggestion);
    if (result.length > count) result.pop();
  }

  if (cacheKey) {
    suggestionsCache.set(cacheKey, { suggestions: result, cachedAt: Date.now() });
  }

  return result;
}

function buildSeasonalSuggestion(nicheKey: string, niche: string, topics: string[], month: number): PostSuggestion {
  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const monthName = MONTH_NAMES[month];
  const topic = topics[0] ?? "seasonal tips";
  const topic2 = topics[1] ?? "upcoming specials";

  const captionTemplates = [
    `✨ ${monthName} is the perfect time to think about ${topic}!\n\nOur team has been busy preparing for the season — and we want to make sure you're taken care of too.\n\nHere's what's top of mind for us this month:\n\n💡 ${topics.slice(0, 3).map(t => `→ ${t.charAt(0).toUpperCase() + t.slice(1)}`).join("\n")}\n\nWhat questions do you have going into ${monthName}? Drop them in the comments! 👇`,
    `📅 ${monthName} is here — and that means it's time to focus on ${topic}!\n\nEvery season brings new opportunities, and we're ready to help you make the most of this one.\n\n✅ ${topic2.charAt(0).toUpperCase() + topic2.slice(1)}\n✅ Trusted local service\n✅ Always here when you need us\n\n📞 Reach out today to get ahead of the season!`,
  ];

  const caption = captionTemplates[Math.floor(Math.random() * captionTemplates.length)];
  const nicheHashtags: Record<string, string[]> = {
    hvac: ["#HVAC", "#SeasonalMaintenance", "#HomeComfort", "#LocalService"],
    realestate: ["#RealEstate", "#SeasonalMarket", "#BuyOrSell", "#LocalMarket"],
    restaurant: ["#SeasonalMenu", "#LocalFood", "#Foodie", "#RestaurantLife"],
    fitness: ["#SeasonalFitness", "#FitnessGoals", "#WorkoutMotivation", "#FitFam"],
    dental: ["#DentalHealth", "#SmileGoals", "#SeasonalCare", "#OralHealth"],
    salon: ["#SeasonalStyle", "#HairTrends", "#SalonLife", "#BeautyGoals"],
  };

  const titleStr = `${monthName} ${topic.split(" ").slice(0, 3).join(" ")}`.replace(/^\w/, c => c.toUpperCase());
  return {
    topic: titleStr,
    title: titleStr,
    caption,
    hashtags: [...(nicheHashtags[nicheKey] ?? ["#SmallBusiness", "#LocalBusiness"]), "#" + monthName, "#Seasonal"],
    platforms: ["facebook", "instagram"],
    category: "promotional",
    tone: "seasonal",
    seasonalContext: topic,
  };
}

export function generateCaption(params: {
  topic: string;
  niche: string;
  platform: string;
  tone: string;
  includeEmojis: boolean;
  includeHashtags: boolean;
  includeCallToAction: boolean;
  businessName?: string;
  city?: string;
}): { caption: string; hashtags: string[] } {
  const { topic, niche, platform, tone, includeEmojis, includeHashtags, includeCallToAction, businessName, city } = params;

  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? GENERIC_SUGGESTIONS;
  const reference = nichePosts[Math.floor(Math.random() * nichePosts.length)];

  const emojiPool = ["✨", "🔥", "💡", "🌟", "🎯", "💪", "🙌", "❤️", "👋", "📢"];
  const leadEmoji = includeEmojis ? emojiPool[Math.floor(Math.random() * emojiPool.length)] : "";

  const bizName = businessName?.trim() || "our team";
  const locationStr = city?.trim() ? ` in ${city}` : "";

  const hooks = [
    `${leadEmoji} Here's what most people don't know about ${topic}:`,
    `${leadEmoji} ${topic} — here's what we've learned after years of experience${locationStr}:`,
    `${leadEmoji} The truth about ${topic} that nobody talks about:`,
    `${leadEmoji} If you're thinking about ${topic}, read this first:`,
    `${leadEmoji} 3 things you need to know about ${topic}:`,
    `${leadEmoji} This one changed everything for our clients${locationStr}:`,
  ].filter(Boolean);

  const businessBodies = [
    `When it comes to ${topic}, the details matter more than most people realize.\n\nAt ${bizName}${locationStr}, we've helped hundreds of clients navigate this — and every time, the results speak for themselves.\n\nThe key? Expertise, trust, and a team that genuinely cares.\n\nWant to learn more? We're here to help.`,
    `${topic} doesn't have to be complicated.\n\nHere's the framework we use at ${bizName}:\n✅ Start with an honest assessment\n✅ Build a clear action plan\n✅ Execute with precision\n✅ Follow up until it's right\n\nSimple? Yes. Easy without the right team? That's where we come in.`,
    `At ${bizName}${locationStr}, we hear about ${topic} every single week from our clients.\n\nAnd we get it — it matters. That's why we've built our entire approach around making this seamless for you.\n\nHere's what sets us apart: we actually listen, and we actually follow through.`,
  ];

  const ctas = includeCallToAction ? [
    "\n\n💬 Drop your questions in the comments — we read every one!",
    "\n\n📲 DM us to learn more about how we can help you today.",
    "\n\n👉 Ready to get started? Book your free consultation — no pressure, no commitment.",
    "\n\n🔔 Follow us for more tips like this every week!",
  ] : [""];

  const hook = hooks[Math.floor(Math.random() * hooks.length)];
  const body = businessBodies[Math.floor(Math.random() * businessBodies.length)];
  const cta = ctas[Math.floor(Math.random() * ctas.length)];

  let caption: string;
  if (platform === "linkedin") {
    caption = `${hook}\n\n${body}${cta}`;
  } else if (platform === "threads" || platform === "tiktok") {
    caption = `${hook}\n\n${body.split("\n").slice(0, 4).join("\n")}${cta}`;
  } else {
    caption = `${hook}\n\n${body}${cta}`;
  }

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
    professional: ["Here's an important update for our clients:", "Our commitment to excellence:", "We're proud to share:"],
    casual: ["Okay but hear me out —", "So this happened and we had to share 👀", "Real talk —"],
    funny: ["No cap 🧢 —", "Plot twist:", "Nobody asked, but we're telling you anyway —"],
    inspirational: ["Your reminder today:", "This one's for you:", "Believe it —"],
    urgent: ["⏰ Don't wait on this:", "Act now —", "This is time-sensitive:"],
    shorter: ["Quick update:", "Short & sweet:", "In a nutshell:"],
    longer: ["Let us break this down for you step by step:", "Here's the full picture:", "Worth reading to the end:"],
    "add-hooks": ["Stop scrolling — this one matters:", "Controversial take:", "The thing that surprises everyone:"],
    "add-emojis": ["✨", "🔥", "💡"],
  };

  const prefix = (toneMap[tone] ?? toneMap["professional"])[Math.floor(Math.random() * 3)];

  let suffix: string;
  if (tone === "shorter") {
    suffix = originalCaption.split("\n").slice(0, 3).join("\n");
  } else if (tone === "longer") {
    suffix = `${originalCaption}\n\n📌 Save this for later — it's worth revisiting!\n\nAnd if you found this helpful, share it with someone who could use it too. Knowledge is meant to be shared! 🙌`;
  } else if (tone === "add-emojis") {
    const emojis = ["✨ ", "🔥 ", "💡 ", "🌟 ", "🎯 "];
    suffix = originalCaption.split("\n").map((line, i) => i === 0 ? emojis[Math.floor(Math.random() * emojis.length)] + line : line).join("\n");
  } else {
    suffix = originalCaption;
  }

  return platform === "linkedin"
    ? `${prefix}\n\n${suffix}\n\n#ProfessionalGrowth #BusinessInsights`
    : `${prefix}\n\n${suffix}`;
}

export function suggestHashtags(niche: string, platforms: string[] = [], _topic = ""): string[] {
  const nicheKey = getNicheKey(niche);
  const nichePosts = NICHE_CONTENT[nicheKey] ?? GENERIC_SUGGESTIONS;
  const allHashtags = nichePosts.flatMap(p => p.hashtags);
  const unique = Array.from(new Set(allHashtags));

  const generic = ["#SmallBusiness", "#LocalBusiness", "#Community", "#Marketing", "#Entrepreneur", "#BusinessGrowth", "#CustomerFirst", "#Authentic", "#BehindTheScenes", "#TeamWork"];
  const combined = Array.from(new Set([...unique, ...generic]));

  return combined.sort(() => Math.random() - 0.5).slice(0, 15);
}

export function getSeasonalContext(niche: string, monthIndex?: number): { month: string; topics: string[] } {
  const month = monthIndex ?? new Date().getMonth();
  const MONTH_NAMES = ["January","February","March","April","May","June","July","August","September","October","November","December"];
  const nicheKey = getNicheKey(niche);
  const topics = MONTHLY_TOPICS[nicheKey]?.[month] ?? [];
  return { month: MONTH_NAMES[month], topics };
}
