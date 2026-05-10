# GoHighLevel (GHL) — Complete Architecture & Feature Bible
> End-to-end breakdown of every layer: Agency Account → Sub-Account → SaaS Mode
> Use this as your master checklist to build an exact replica.

---

## PART 1 — THE THREE-TIER STRUCTURE

```
GHL Platform (Anthropic-style: one platform, three roles)
│
├── AGENCY ACCOUNT (the "god view" — you, the owner)
│   ├── Manages everything from one dashboard
│   ├── Creates & controls all Sub-Accounts
│   └── Activates SaaS Mode to resell
│
├── SUB-ACCOUNTS (client workspaces — each client lives here)
│   ├── Fully isolated data per client
│   ├── All marketing/CRM tools live here
│   └── Clients log in directly to their sub-account
│
└── SaaS MODE (white-label reseller layer — optional upgrade)
    ├── You rebrand the entire platform as YOUR software
    ├── Clients pay YOU (not GHL)
    └── Automated provisioning, billing, and access control
```

---

## PART 2 — AGENCY ACCOUNT (Everything at the Top Level)

### 2.1 Agency Dashboard & Navigation
- Agency-level sidebar (separate from sub-account UI)
- Switch between Agency View and any Sub-Account with one click
- Global search across all sub-accounts
- Notifications & alerts center
- Agency-level reporting & analytics overview

### 2.2 Sub-Account Management
- Create sub-accounts manually (name, address, business info, timezone, phone, email)
- Create from Snapshot (pre-built industry templates)
- Bulk Actions on sub-accounts:
  - Enable SaaS mode in bulk
  - Pause / Resume accounts in bulk
  - Delete accounts in bulk
  - Review bulk action history/logs
- Sub-Account List UI with advanced filters:
  - Filter by SaaS status, plan, feature, configuration
  - OR logic filtering
  - Bulk select with checkboxes / Select All
- Sub-account search bar
- Sub-account tagging (2025–2026 rollout)
- Transfer sub-account to another agency (contact transfer, asset transfer)
- Pause a sub-account (freezes workflows, pages, campaigns; retains all data)
- Resume a paused sub-account
- Delete a sub-account (permanent)
- Copy contacts between sub-accounts
- Sub-account limits by plan:
  - Starter ($97/mo) → 3 sub-accounts
  - Unlimited ($297/mo) → unlimited sub-accounts
  - Pro/SaaS ($497/mo) → unlimited sub-accounts

### 2.3 Agency Settings
- Agency name, logo, favicon
- Agency domain / custom domain setup
- White-label login URL (your own branded login page)
- Email/SMTP settings at agency level
- Phone system settings (LC Phone / Twilio)
- Agency timezone and locale
- Notification preferences
- API keys & developer access
- Webhook settings (agency-level)
- Custom menu links (inject custom pages/links into sub-account sidebars)
- Agency team members and roles
- Agency permissions control

### 2.4 Agency Team & Roles
- Invite agency-level team members
- Role types: Agency Owner, Agency Admin, Agency User
- Permissions per role (read, write, admin)
- Switch into any sub-account as that user's role
- Agency Owner — full god-mode access
- Agency Admin — manage sub-accounts, billing, team
- Agency User — limited; can only see assigned sub-accounts

### 2.5 Billing & Wallet (Agency Level)
- Agency Wallet — prepaid credits used for usage-based charges (SMS, email, AI, calls)
- Auto-recharge settings (top up wallet automatically when balance drops)
- View itemized charges per sub-account
- Stripe Connect — link your Stripe account for SaaS billing
- Payment gateways supported: Stripe, NMI, Authorize.net, Square (SaaS mode)
- View all subscription invoices
- Upgrade / downgrade plan
- Cancel subscription
- Billing dashboard with full charge history broken down by sub-account

### 2.6 Rebilling (Agency → Sub-Account)
- Rebilling WITHOUT markup ($297+ plans): pass usage costs to clients at GHL's rate
- Rebilling WITH markup ($497 Pro plan only): charge clients MORE than cost, keep the margin
- Rebillable services:
  - SMS / MMS (LC Phone, Twilio rates)
  - Emails (LC Email)
  - AI Conversation credits
  - Voice AI credits
  - Phone call minutes
  - Premium triggers & actions (workflow steps)
  - Content AI credits
  - Review AI credits
  - Workflow AI credits
  - WhatsApp messaging
- Set markup % or flat rate per service per sub-account
- Sub-account wallet (funded by rebilling)
- Low-balance alerts for sub-account wallets

### 2.7 Reselling (Agency Add-ons to Clients)
- WordPress hosting resell
- WhatsApp resell
- Yext resell (listing management)
- AI Employee suite resell
- Dedicated IP resell (email deliverability)
- Phone number resell

### 2.8 Snapshots (Templates System)
- Create a Snapshot from any sub-account (captures all assets)
- Assets captured in Snapshot:
  - Funnels & websites
  - Workflows & automations
  - Pipelines
  - Calendars
  - Forms & surveys
  - Email templates
  - SMS templates
  - Tags
  - Custom fields
  - Custom values
  - Products (optional)
  - Campaigns
  - Trigger links
  - Smart lists
- Share Snapshot via link (public or private)
- Import Snapshot into any sub-account
- Snapshot marketplace (share/sell to other GHL agencies)
- Snapshot versioning / updates (push updates to sub-accounts that imported your snapshot)
- GHL's own pre-built Snapshot library (Real Estate, Dentist, Gym, Spa, etc.)

### 2.9 Marketplace (Agency Level)
- Browse & install apps from GHL Marketplace
- Install integrations for all or specific sub-accounts
- Marketplace apps: Zapier, Yext, NMI, and 200+ third-party integrations
- Custom marketplace apps (build your own and list)

### 2.10 Agency-Level Integrations
- Stripe Connect (SaaS billing)
- Twilio (phone/SMS fallback)
- Mailgun (email fallback)
- Facebook / Meta (agency-wide ad account linking)
- Google (agency-wide OAuth)
- Zapier (agency-level webhooks)
- API (REST API access — Unlimited & Pro plans)
- Webhooks (incoming & outgoing)
- OAuth app creation (build apps on GHL API)

### 2.11 White-Label (Pro Plan)
- Custom login URL (yourdomain.com/login)
- Remove all GHL branding from the platform
- Your logo everywhere
- White-label mobile app (iOS & Android) — branded with your name/icon
- Custom desktop app (Windows/Mac) — white-labeled
- Custom email "From" name in system emails
- Custom support chat widget branding
- White-label Zap (Zapier) integration with your branding
- Custom domain for client portals

### 2.12 Prospecting Tool (Agency Level)
- Search businesses by niche + location
- See business's online presence score
- See missing review counts, website status, social presence
- Generate a branded audit report PDF for a prospect
- Send audit report as a lead magnet / sales tool
- Track prospecting history

### 2.13 Agency Reporting
- Sub-account performance overview
- Revenue at risk (paused/churned accounts)
- SaaS MRR dashboard
- Usage by sub-account (SMS, email, calls, AI)
- Wallet balance overview across all accounts

---

## PART 3 — SUB-ACCOUNT (Every Feature Inside a Client's Workspace)

Each sub-account is a fully self-contained marketing/sales/CRM operating system.

### 3.1 CRM & Contacts
- Unlimited contacts
- Contact record:
  - Full name, email, phone, address
  - Company name & DBA
  - Custom fields (text, date, dropdown, checkbox, file, etc.)
  - Tags (unlimited)
  - Source / attribution
  - Contact notes
  - Contact tasks
  - Contact appointments
  - Contact conversations (all channels in one thread)
  - Contact pipeline stage
  - Contact owner (assigned team member)
  - Contact activity log (every touch point)
  - Contact labels / smart lists
  - Do Not Contact (DNC) flag
  - Contact photos
  - Birthday field
  - Social profile links
  - Followers / following (community)
- Contact import via CSV
- Contact export
- Bulk actions on contacts:
  - Tag / untag in bulk
  - Add to workflow in bulk
  - Delete in bulk
  - Send email/SMS in bulk
  - Change pipeline stage in bulk
- Smart Lists (dynamic contact segments that auto-update based on filters)
- Manual lists
- Contact deduplication
- AI Business Card Scanner (scan card → auto-creates contact)
- QR code contact capture
- Contact merge (combine duplicate records)

### 3.2 Sales Pipelines
- Unlimited pipelines
- Unlimited stages per pipeline
- Drag-and-drop Kanban board view
- List view
- Opportunity record:
  - Linked contact(s)
  - Deal value ($)
  - Pipeline stage
  - Assigned owner
  - Close date
  - Notes
  - Custom fields on opportunity
  - Source
  - Status (Open, Won, Lost, Abandoned)
- Pipeline value total & weighted value
- Move opportunities between stages (manual or automated)
- Trigger automations on stage change
- Rotting leads indicator (opportunity sitting too long in a stage)
- Pipeline reporting (conversion %, value, velocity)
- Multiple pipelines for different products/services/teams

### 3.3 Conversations (Unified Inbox)
- All channels in one inbox:
  - SMS / MMS
  - Email
  - Facebook Messenger
  - Instagram DMs
  - WhatsApp
  - Live Chat (web widget)
  - Google Business Messages
  - TikTok comments (2026)
- Assign conversations to team members
- Conversation filters (unread, assigned, unassigned, by channel)
- Internal notes on conversations
- Canned responses / text snippets
- AI-suggested replies (Conversation AI)
- Mark as read / unread
- Star/favorite conversations
- Merge conversations
- Conversation activity log
- Bulk conversation actions
- Two-way email sync (Gmail/Outlook connected)
- CC / BCC on emails
- Email attachments
- MMS image/video sending
- Voice call from conversation (click-to-call)
- Call recording & transcription
- Voicemail drop from conversation

### 3.4 Email Marketing
- Drag-and-drop email builder
- Plain text email builder
- HTML email builder (custom code)
- Email template library
- Saved templates
- Email campaigns (bulk broadcast)
- Email sequences / drip campaigns (via Workflows)
- Email scheduling
- A/B testing (subject lines)
- Personalization tokens / merge tags
- Unsubscribe handling (auto)
- CAN-SPAM / GDPR compliance tools
- Email open tracking
- Click tracking
- Bounce handling
- Spam score checker
- Email statistics:
  - Delivered, opened, clicked, bounced, unsubscribed rates
- Dedicated sending domain (DKIM, DMARC, SPF setup)
- LC Email (native email system — no Mailgun required)
- Mailgun integration (external)
- SendGrid integration
- Dedicated IP (add-on)

### 3.5 SMS & MMS Marketing
- Send/receive SMS from GHL numbers
- Send/receive MMS (images, videos, GIFs)
- Two-way SMS conversations
- SMS campaigns (bulk broadcast)
- SMS sequences (via Workflows)
- SMS personalization tokens
- Opt-out / STOP keyword handling (auto)
- A2P 10DLC registration (US compliance)
- Toll-free number verification
- Short code support
- SMS scheduling
- SMS statistics (delivered, failed, opt-outs)
- LC Phone (native phone system)
- Twilio integration (external)
- Vonage integration
- Call forwarding

### 3.6 Phone System (LC Phone / Twilio)
- Buy local, toll-free, or short-code phone numbers
- Inbound call routing (IVR / call flow builder):
  - Ring assigned user
  - Round-robin routing
  - Hunt group
  - IVR menu (press 1 for Sales, press 2 for Support)
  - Voicemail routing
  - Forward to external number
- Outbound calling (click-to-call from CRM/conversations)
- Call recording (inbound & outbound)
- Call transcription (AI)
- Voicemail drops (ringless voicemail)
- Missed call text-back (auto-SMS when call is missed)
- Call tracking numbers (attribute leads to campaigns/ads)
- Call whisper (play a message to agent before connecting)
- Call notes (logged to contact record)
- Call duration tracking
- Voicemail inbox
- Business hours settings per number
- Do Not Call (DNC) compliance

### 3.7 Workflows & Automations
- Visual workflow builder (drag-and-drop canvas)
- Advanced builder (open canvas — 2025 update)
- Unlimited workflows
- Triggers (what starts the workflow):
  - Contact Created
  - Form Submitted
  - Survey Submitted
  - Appointment Booked/Cancelled/No Show/Showed
  - Tag Added / Removed
  - Pipeline Stage Changed
  - Opportunity Status Changed
  - Payment Received
  - Email Opened / Clicked
  - SMS Reply Received
  - Call Status
  - Review Received
  - Facebook Lead Ad submitted
  - Webhook received (inbound)
  - Order Submitted
  - Membership created / accessed
  - Custom date (birthday, anniversary)
  - Stale opportunity (no activity)
  - Invoice Status
  - Affiliate signup
  - And many more (50+ triggers)
- Actions (what the workflow does):
  - Send Email
  - Send SMS
  - Send MMS
  - Send WhatsApp message
  - Send Slack notification
  - Send internal notification to team
  - Add / Remove Tag
  - Add to / Remove from Workflow
  - Move opportunity stage
  - Create opportunity
  - Update contact field
  - Create task
  - Assign to user
  - Wait (time delay — minutes, hours, days, weeks)
  - Wait until condition (wait until email is opened, etc.)
  - If/Else (conditional branching)
  - Go to (jump to another step / workflow)
  - Webhook (outbound — send data to any external URL)
  - Google Sheets row add/update
  - Facebook Conversion event
  - Add to Google Ads audience
  - Add to Facebook Custom Audience
  - Create invoice
  - Send review request
  - Voicemail drop
  - Call contact
  - Create appointment
  - Remove from DNB
  - AI content generation (Content AI action)
  - Conversation AI response
  - Math operations
  - Custom code / JavaScript action
  - Create/update sub-account (agency-level workflows)
  - Slack message
  - Drip delivery (stagger messages over time)
- Workflow AI (AI recommends next best steps based on goals)
- Workflow history & logs (see every contact that went through, every step outcome)
- Enrollment history
- Pause / Resume workflow
- Test workflow (run on a test contact)
- Duplicate workflow
- Folders for organizing workflows
- Premium workflow triggers & actions (usage-based, extra cost)

### 3.8 Calendars & Appointments
- Unlimited calendars
- Calendar types:
  - Individual / personal calendar
  - Round-robin (auto-assign to available team member)
  - Group / class booking (multiple people, one time slot)
  - Collective / service calendar
  - Event calendar
  - Rental calendar (2026 — equipment/asset booking with seasonal pricing)
- Booking page (self-book link)
- Embed booking widget on any website
- Two-way sync:
  - Google Calendar
  - Outlook / Microsoft 365
  - iCloud (via CalDAV)
- Appointment confirmation emails (auto)
- Appointment reminder sequences (email + SMS, custom timing)
- No-show / cancellation workflows
- Rescheduling link
- Cancellation link
- Buffer time before/after appointments
- Appointment duration settings
- Max booking limit per day
- Custom intake form on booking page
- Paid appointments (require payment to book — Stripe)
- Appointment statuses: Booked, Showed, No-Show, Cancelled, Invalid
- Appointment notes
- Team scheduling availability per user
- Holiday / blackout dates
- Timezone detection (auto or manual)
- Appointment-based workflow triggers

### 3.9 Funnels & Landing Pages
- Unlimited funnels on all plans
- Funnel steps:
  - Opt-in page
  - Sales page
  - Video page
  - Order form
  - One-click upsell
  - One-click downsell
  - Thank you page
  - Squeeze page
- Drag-and-drop page builder (WYSIWYG)
- Element types:
  - Text, headings
  - Images, videos (embed or upload)
  - Buttons (with actions)
  - Forms (inline)
  - Calendars (inline booking)
  - Countdown timers
  - Progress bars
  - Testimonial blocks
  - Pricing tables
  - FAQ accordion
  - Custom HTML / CSS / JS
  - Icons, dividers, spacers
  - Social proof widgets
  - Chat widgets
  - Maps embed
  - Audio player
- Template library (100s of pre-built funnel templates)
- Element Templates (save & reuse custom sections — 2025 update)
- Funnel AI (AI generates complete funnel from niche/goal input — 2025)
  - Assist Mode (presets)
  - Build Mode (describe outcome, AI renders)
  - Chat Mode (refine via conversation)
  - Import from URL/image (clone brand style)
- Mobile-responsive preview & editing
- Custom domain per funnel
- Split URL testing (A/B testing)
- Funnel analytics (page views, opt-ins, conversions, revenue)
- Funnel duplication
- Funnel step duplication
- SEO settings per page (title, description, OG tags)
- Custom favicon
- Custom scripts (head/body code injection)
- Password-protected pages
- GHL hosting (no external hosting needed)
- Popups (on funnel pages)

### 3.10 Website Builder
- Full multi-page website builder (separate from funnels)
- Navigation menu builder
- Header / footer management
- Blog integration (see 3.11)
- Custom domain
- SSL (auto-provisioned)
- Page templates
- Same drag-and-drop builder as funnels
- Website AI (2025 — AI generates full site)
- SEO settings per page
- Sitemap auto-generation
- 301 redirects
- WordPress hosting (add-on — fully managed WP hosting)

### 3.11 Blog
- Built-in blog platform (no WordPress needed)
- Blog post editor (rich text)
- Featured image
- Categories & tags
- Author profiles
- SEO meta (title, description, canonical, OG)
- Draft / Published / Scheduled status
- RSS feed
- Blog on custom domain
- Comments (optional)
- AI blog post generation (Content AI)

### 3.12 Forms & Surveys
- Drag-and-drop form builder
- Field types:
  - Short text, long text
  - Email, phone, URL
  - Number, date/time
  - Dropdown, radio, checkbox
  - File upload
  - Signature capture
  - Hidden fields
  - First/last name (split)
  - Rating
  - Slider
- Conditional logic (show/hide fields based on answers)
- Multi-step forms / surveys
- Progress bar on multi-step
- Custom submit button text
- Redirect after submit (to URL or page)
- Inline thank you message
- Embed on any external site (embed code)
- Host on GHL page
- Form submission → auto-creates/updates contact
- Form submission triggers workflow
- Survey builder (same as form but branching/quiz-style)
- Quiz mode with scoring
- NPS survey
- File upload submissions (stored in contact record)
- CAPTCHA integration

### 3.13 Chat Widget (Live Chat)
- Embeddable chat widget on any website
- Appearance customization (color, icon, bubble text, position)
- Channels available via widget:
  - Live chat (real-time)
  - SMS
  - Facebook Messenger
  - WhatsApp
  - Email
- Widget welcome message
- Offline message capture
- Assign incoming chats to team members
- Conversation AI handles widget chats automatically
- Business hours settings
- Chat transcript auto-saved to contact record

### 3.14 Reputation Management
- Google Business Profile connection
- Facebook reviews connection
- Auto-send review requests (via SMS or email after appointment/service)
- Customize review request timing (trigger-based or schedule)
- Review request templates (SMS + email)
- Monitor incoming Google & Facebook reviews in dashboard
- Reply to Google reviews from inside GHL
- Negative review redirect (redirect unhappy customers to private feedback form instead of Google)
- Review stats (average rating, total reviews, review velocity)
- Review AI (AI auto-drafts review responses — 2025 add-on)
- Review reporting

### 3.15 Social Media Planner
- Connect accounts:
  - Facebook Pages & Groups
  - Instagram (Business/Creator)
  - LinkedIn (Personal & Company Page)
  - Twitter / X
  - TikTok
  - Google Business Profile
  - Pinterest
  - YouTube (limited)
  - Bluesky (2025)
- Schedule & queue posts
- Calendar view of scheduled content
- Immediate publish option
- Post composer:
  - Multi-image / carousel
  - Video upload
  - Link preview
  - Emoji picker
  - Hashtag suggestions
  - Mentions
  - Platform-specific settings (first comment on IG, etc.)
- Content AI (AI writes post copy)
- CSV bulk import of posts
- RSS feed auto-posting
- Social Listening (monitor brand mentions & keywords — 2025)
- TikTok comment management (reply from unified inbox — 2026)
- Post analytics (reach, likes, clicks, impressions)
- Facebook post sync (cross-page publishing — 2026)
- Instagram Reels scheduling
- Stories scheduling (limited)

### 3.16 Ad Manager
- Google Ads integration (view campaigns, spend, conversions)
- Facebook / Meta Ads integration:
  - View campaigns inside GHL
  - Facebook Lead Ads (leads auto-flow into CRM)
  - Create & manage ads from GHL (basic)
  - Ad spend + CRM performance side-by-side reporting
  - Facebook Custom Audiences (sync contact lists)
  - Facebook Conversion Events (trigger from workflow)
- Google Ads conversion tracking (via workflow trigger)
- Instagram Ads (via Meta integration)
- Attribution reporting (which ad → which lead → which revenue)

### 3.17 Membership Sites & Courses
- Build membership portal (gated content)
- Course builder:
  - Category → Sub-category → Lessons
  - Lesson types: video, text, audio, PDF, quiz
  - Drip content (release lessons over time)
  - Progress tracking per member
  - Completion certificates (basic)
- Product pricing:
  - Free access
  - One-time payment
  - Subscription / recurring
  - Bundle
- Student dashboard (custom branded)
- Instructor / admin dashboard
- Custom domain for membership portal
- Community (built-in social community — see 3.18)
- Mobile app for members (via GHL mobile)
- Integrations: Stripe payments, workflow triggers on completion
- Assignments & quizzes
- Comments on lessons

### 3.18 Communities
- Built-in community platform (like Facebook Groups or Circle)
- Groups (create unlimited groups)
- Posts (text, image, video, links)
- Comments & reactions
- Direct messaging between members
- Channels within groups (like Discord channels)
- Events inside community
- Member directory
- Gamification (points, badges, leaderboards)
- Admin moderation tools
- Community on custom domain
- Monetize community (paid group via subscription)
- Integrate with courses (course + community bundle)

### 3.19 Payments & E-Commerce
- Products catalog (physical, digital, service, subscription)
- One-time products
- Subscription products (recurring billing)
- Order forms (embedded on funnels/pages)
- One-click upsells / downsells
- Order bumps
- Discount codes / coupons
- Tax rates
- Shipping rates (physical products)
- Payment gateways:
  - Stripe
  - PayPal
  - Square
  - NMI
  - Authorize.net
  - Custom payment provider (API)
- Invoices:
  - Create & send invoices
  - Recurring invoices
  - Auto-payment collection
  - Invoice reminders
  - PDF download
- Estimates / proposals (create → client approves → converts to invoice)
- Text-to-pay (send payment link via SMS)
- Payment links (shareable checkout URL)
- Subscriptions management (view, cancel, update)
- Refunds (from GHL dashboard)
- Transaction history
- Revenue reporting
- Abandoned cart tracking
- Store builder (basic e-commerce store)
- Rental bookings (2026 — equipment, assets, seasonal pricing, availability calendar)
- Granular payment permissions (per team member — 2025)
- Affiliate manager (see 3.20)

### 3.20 Affiliate Manager
- Create affiliate program
- Unique referral links per affiliate
- Commission structures:
  - Flat amount
  - Percentage
  - Per-product rules
  - Recurring commission (for subscriptions)
- Affiliate dashboard (affiliates see their stats)
- Affiliate signups tracked in CRM
- Payout tracking
- Cookie duration settings
- Campaign-specific affiliate links
- Workflow trigger on affiliate signup/conversion

### 3.21 Email & SMS Templates
- Saved email templates (HTML + drag-and-drop)
- Saved SMS templates
- Text snippets (canned responses for conversations)
- Template categories / folders
- Personalization tokens in all templates
- Share templates across team

### 3.22 Trigger Links
- Create trackable links
- When contact clicks link → trigger a workflow
- Use in emails, SMS, anywhere
- Click tracking per contact
- Multiple actions per link click
- Use case: "Click to opt-in for offer" → tags contact + starts sequence

### 3.23 Reporting & Analytics
- Dashboard (customizable overview widgets)
- Lead source reporting
- Appointment reporting (booked, showed, no-show, cancelled)
- Pipeline reporting (opportunities by stage, value, velocity, conversion %)
- Revenue reporting (payments, subscriptions, MRR)
- Email stats (per campaign: open rate, CTR, bounces, unsubscribes)
- SMS stats (delivered, failed)
- Call reporting (volume, duration, missed calls)
- Ad reporting (Facebook + Google — spend, leads, ROAS)
- Funnel analytics (per step: views, optins, conversion rate)
- Attribution reporting (which source/campaign → which contact → which revenue)
- Custom reporting dashboard (drag widgets to build your view)
- Google Analytics 4 integration
- Facebook Pixel integration
- Google Tag Manager support
- Export reports to CSV

### 3.24 Integrations (Sub-Account Level)
- Google Calendar (two-way sync)
- Google My Business / Google Business Profile
- Google Ads
- Facebook / Instagram (Messenger, Lead Ads, Ads, Custom Audiences)
- WhatsApp (via LC or Meta Business)
- Stripe, PayPal, Square, NMI, Authorize.net
- Shopify
- WordPress (hosting add-on)
- Zapier (connect to 5000+ apps)
- Make (Integromat)
- Slack
- QuickBooks
- Zoom
- Google Meet
- Microsoft Teams
- LinkedIn
- Twitter / X
- TikTok
- Pinterest
- Bluesky
- Mailgun
- SendGrid
- Twilio
- Vonage
- Yext (listing management — resell add-on)
- ActiveCampaign (migrate from)
- HubSpot (migrate from)
- REST API (Unlimited & Pro plans)
- Webhooks (inbound & outbound)
- Custom OAuth apps

### 3.25 Users, Teams & Permissions (Sub-Account)
- Unlimited users on all plans
- User roles:
  - Admin (full access)
  - Standard User (restricted)
  - Custom roles (define exactly what each role sees/can do)
- Permission settings:
  - CRM access
  - Pipeline access
  - Conversations access
  - Calendar access
  - Reporting access
  - Settings access
  - Billing/payments access
  - Marketing access
  - Funnel/website access
  - Blog access
  - Social planner access
  - Reputation management access
- User availability (for call routing, round-robin calendars)
- User signatures (email signatures per user)
- User profile photo
- User phone number (for assignment)
- Team inbox assignment rules
- User notification settings

### 3.26 Settings (Sub-Account)
- Business info (name, address, phone, email, website)
- Timezone / locale
- Logo & branding
- Business hours
- Custom domain(s)
- Phone numbers (buy, manage, configure)
- Email sending setup (DKIM, DMARC, SPF)
- Integrations hub
- Custom fields (contact, opportunity, conversation)
- Custom values (site-wide variables: brand name, address, etc.)
- Tags management
- Pipelines management
- Lead sources list
- Lost reasons list
- Calendars configuration
- Notification settings
- Compliance settings (DNC, opt-out keywords)
- API keys
- Webhook settings
- Labs (beta features toggle)
- Audit log (who changed what, when)

### 3.27 AI Employee Suite (All-in-One AI Layer)
- **Conversation AI** — AI handles inbound SMS/chat conversations, qualifies leads, books appointments, answers FAQs. Train on your business data (FAQ, service info, pricing). Modes: Suggestive (suggests to human) or Auto-Pilot (fully autonomous)
- **Voice AI** — AI answers incoming calls, handles conversations, collects info, books appointments. Customizable voice, script, persona
- **Workflow AI** — AI recommends next steps inside workflow builder based on your goal
- **Review AI** — AI generates personalized review reply drafts (Google, Facebook)
- **Content AI** — AI writes email copy, SMS, blog posts, social captions, ad copy, landing page copy. Image generation included
- **Funnel / Website AI** — AI builds complete funnel or website from prompt (2025)
- **Social Media AI Agent** — Automates engagement, insights, scheduling
- **CopilotAI** — AI assistant inside CRM to streamline operations (2026)
- AI usage billed per credits (usage-based)
- All 6 AI employees on Unlimited plan for flat $97/sub-account/mo

### 3.28 Media Library
- Central asset storage (images, videos, PDFs, documents)
- Organize in folders
- Built-in Image Editor (crop, resize, annotate, enhance — 2025)
- Use assets in funnels, emails, social posts, anywhere
- Upload from device or URL
- Stock photo access (Unsplash integration)

### 3.29 Mobile App
- iOS + Android app
- Access conversations from mobile
- Reply to SMS, email, chat from app
- View contacts & CRM
- View pipelines
- View calendar & appointments
- Push notifications for new leads/messages
- Click-to-call from app
- White-labeled mobile app (Pro plan — your brand, your app store listing)

---

## PART 4 — SaaS MODE (Full White-Label Reseller System)

SaaS Mode turns GHL into YOUR software product that you sell to clients under your own brand.

### 4.1 SaaS Configurator
- Activate SaaS Mode (Pro $497/mo plan required)
- Select "Agency Sub-Account" to process payments through (your internal account for managing SaaS subscriptions)
- Create up to 20 SaaS plans per agency
- Plans created in your Stripe account (or NMI/Authorize.net/Square)
- SaaS checklist / guided onboarding wizard

### 4.2 SaaS Plan Configuration
Per plan, you configure:
- Plan name & description
- Monthly price + Annual price
- Trial period (duration)
- "Add credits after trial period ends" toggle
- Features enabled for this plan (which GHL features the sub-account gets)
- Usage limits per plan:
  - Max contacts
  - Max users
  - Max sub-accounts (if reselling sub-accounts)
  - Monthly SMS/email credit limits
  - AI credit limits
- Complimentary credits (give clients free usage credits monthly)
- Rebilling settings (which services to rebill, at what markup)
- Reselling settings (WordPress, WhatsApp, Yext, etc.)
- Custom menu links (extra nav items visible to client)
- Marketplace apps bundled with plan
- Add-ons included

### 4.3 SaaS Checkout & Onboarding
- Generate sale/checkout link per plan
- Hosted checkout page (card payments only for subscription setup)
- When client pays:
  - Sub-account automatically created
  - Configured exactly per plan settings
  - Welcome email sent to client (customizable)
  - Login URL + password setup instructions in email
- No manual account creation needed (fully automated)
- Multiple agency sub-accounts supported (different sub-accounts for different SaaS plans)
- Zapier integration for custom sub-account creation flows

### 4.4 SaaS Subscription Management
- View all SaaS subscribers in dashboard
- Subscription statuses: Active, Trial, Past Due, Paused, Cancelled
- Auto-pause sub-account when payment fails
- Auto-resume when payment succeeds
- Manual pause / resume override
- Upgrade / downgrade client between plans
- Cancel client subscription
- Refund from dashboard
- Customer profile per subscriber (linked to contact in agency sub-account)
- Dunning management (automatic retry on failed payments + email sequences)

### 4.5 SaaS Billing Architecture
- GHL charges the Agency (Agency Wallet / Stripe)
- Agency charges the Client (via client's Stripe/payment method)
- Agency earns the markup difference
- Usage-based charges flow: GHL → Agency Wallet → (rebill) → Client Wallet
- Client wallet funded by client's payment method (auto-recharge)
- Low-balance alerts to clients
- Invoice generation for clients

### 4.6 White-Label in SaaS Context
- Custom login URL for all clients (yourplatform.com/login)
- All GHL branding removed
- Your logo, favicon, colors
- Custom welcome email (from your brand)
- Custom support chat (your support, not GHL's)
- White-label mobile app (iOS & Android under your brand)
- Desktop app white-label
- Clients never see "GoHighLevel" anywhere

### 4.7 Bulk SaaS Sub-Account Actions
- Enable SaaS on multiple sub-accounts at once
- Assign plan to multiple accounts in bulk
- Pause / resume multiple accounts in bulk
- Action history log (track what was done, when, by whom)
- Filter accounts by SaaS status before bulk action

### 4.8 SaaS Reporting
- MRR dashboard (total monthly recurring revenue)
- Churn tracking
- Trial conversion rate
- Revenue at risk (failing payments, near-churn)
- Usage per plan (see which plans consume most resources)
- Subscriber growth over time
- Plan distribution (how many clients on each plan)

---

## PART 5 — ADVANCED / MISC FEATURES

### 5.1 External Website Tracking
- Tracking Code (snippet added to any external site)
- Captures form submissions from non-GHL forms
- Fires conversion events into CRM
- Full attribution data for external touchpoints (2025)

### 5.2 QR Codes
- Generate QR codes for any GHL page, form, calendar
- Track scans
- Dynamic QR codes (update destination without reprinting)

### 5.3 Google Business Profile (Enhanced)
- Connect GBP to sub-account
- Add messaging + social links directly to GBP (2025)
- Connect Facebook, Instagram, WhatsApp to GBP listing
- Manage GBP posts from Social Planner
- Respond to GBP reviews from GHL
- GBP performance stats

### 5.4 Compliance Tools
- TCPA compliance (SMS opt-in)
- CAN-SPAM (email unsubscribe)
- GDPR settings
- CCPA support
- DNC list management
- Opt-out keyword auto-handling (STOP, UNSUBSCRIBE)
- Consent capture on forms
- Data export (contact's own data — GDPR right to access)
- Data deletion (GDPR right to erasure)

### 5.5 Developer Tools
- REST API (full access — Unlimited & Pro plans)
- Webhooks (inbound & outbound)
- OAuth 2.0 app creation
- Custom Marketplace app submission
- API documentation (docs.gohighlevel.com)
- Rate limits apply
- Sandbox environment

### 5.6 Labs (Beta Features)
- Labs toggle in Settings
- Opt-in to beta features before full release
- Current Labs items cycle through as features graduate to GA
- Examples: Brand New Funnel AI, Website AI, Advanced Workflow Builder

---

## PART 6 — PLAN COMPARISON SUMMARY

| Feature | Starter $97/mo | Unlimited $297/mo | Pro (SaaS) $497/mo |
|---|---|---|---|
| Sub-Accounts | 3 | Unlimited | Unlimited |
| Contacts | Unlimited | Unlimited | Unlimited |
| Users | Unlimited | Unlimited | Unlimited |
| Funnels | Unlimited | Unlimited | Unlimited |
| Workflows | Unlimited | Unlimited | Unlimited |
| CRM | ✅ | ✅ | ✅ |
| Email Marketing | ✅ | ✅ | ✅ |
| SMS Marketing | ✅ | ✅ | ✅ |
| Calendars | ✅ | ✅ | ✅ |
| Pipelines | ✅ | ✅ | ✅ |
| Reputation Mgmt | ✅ | ✅ | ✅ |
| Membership Sites | ✅ | ✅ | ✅ |
| Blog | ✅ | ✅ | ✅ |
| Social Planner | ✅ | ✅ | ✅ |
| Communities | ✅ | ✅ | ✅ |
| Payments | ✅ | ✅ | ✅ |
| AI Tools (basic) | ✅ | ✅ | ✅ |
| Shared Team Inbox | ✅ | ✅ | ✅ |
| API Access | ❌ | ✅ | ✅ |
| Snapshots (share) | Limited | ✅ | ✅ |
| Rebilling (no markup) | ❌ | ✅ | ✅ |
| Rebilling (with markup) | ❌ | ❌ | ✅ |
| SaaS Mode | ❌ | ❌ | ✅ |
| White-Label | ❌ | ❌ | ✅ |
| White-Label Mobile App | ❌ | ❌ | ✅ |
| Dedicated Account Manager | ❌ | ❌ | ✅ |

---

## PART 7 — WHAT TO BUILD (REPLICA CHECKLIST)

If building an exact replica, these are the systems you need:

### Infrastructure Layer
- [ ] Multi-tenant SaaS architecture (agency → sub-accounts)
- [ ] Role-based access control (RBAC) with 3 tiers: platform, agency, sub-account
- [ ] White-label system (domain, branding, email sender, mobile app per agency)
- [ ] Billing engine (Stripe Connect, usage-based charges, wallet system, rebilling)
- [ ] Snapshot / template export-import system
- [ ] REST API + webhook infrastructure
- [ ] Audit logging

### Communication Layer
- [ ] Unified inbox (SMS, email, social DMs, chat — all in one thread)
- [ ] SMS gateway (Twilio/LC)
- [ ] Email gateway (Mailgun/SendGrid/LC)
- [ ] Voice/call system (Twilio Voice, IVR builder, recording, transcription)
- [ ] WhatsApp Business API
- [ ] Facebook Messenger API
- [ ] Instagram DM API
- [ ] Live Chat widget
- [ ] TikTok comment API (2026)

### Marketing Layer
- [ ] Drag-and-drop funnel/website/page builder
- [ ] Email campaign engine (builder, scheduling, stats)
- [ ] SMS campaign engine
- [ ] Workflow/automation engine (trigger → action, branching, delays, conditions)
- [ ] Social media scheduler (multi-platform)
- [ ] Form & survey builder (conditional logic, multi-step)
- [ ] Blog engine
- [ ] Membership/course platform
- [ ] Community platform
- [ ] Ad manager integration (Meta + Google)

### Sales & CRM Layer
- [ ] Contact database (unlimited, custom fields, tags, smart lists)
- [ ] Kanban pipeline board (unlimited pipelines & stages)
- [ ] Appointment/calendar system (round-robin, group, paid, sync)
- [ ] Payments & invoicing (products, subscriptions, orders, upsells)
- [ ] Affiliate manager
- [ ] Reputation management (review requests, reply, redirect)

### AI Layer
- [ ] Conversation AI (train on business data, auto-reply, book appointments)
- [ ] Voice AI (AI phone agent)
- [ ] Content AI (copy generation, image gen)
- [ ] Review AI (auto-draft review replies)
- [ ] Workflow AI (step recommendations)
- [ ] Funnel/Website AI (generate from prompt)

### Analytics Layer
- [ ] Contact-level activity tracking
- [ ] Campaign stats (email, SMS, call, funnel)
- [ ] Pipeline & revenue reporting
- [ ] Attribution reporting (source → lead → revenue)
- [ ] Ad performance reporting (Meta + Google)
- [ ] Custom dashboard builder

---

*Last updated: May 2026 — based on GHL's current public feature set including 2025 LevelUp updates and 2026 additions*
