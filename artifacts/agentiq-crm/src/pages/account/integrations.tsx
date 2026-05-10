import React, { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useToast } from "@/hooks/use-toast";
import {
  CheckCircle2, Loader2, ExternalLink, ChevronRight, Unplug, RefreshCw,
  AlertCircle, MessageSquare, Mail, Info, Workflow, Search, X, CheckCheck, Lock,
  ArrowRight, ShieldCheck,
} from "lucide-react";
import { apiFetch } from "@/lib/api";

// ─── Types ─────────────────────────────────────────────────────────────────────
interface AccountIntegrationRecord {
  id?: number; provider: string; isActive: boolean; maskedConfig: Record<string, string>;
}
interface SocialConnection {
  id: number; accountId: number; platform: string;
  pageName?: string; pageId?: string; isConnected: boolean; connectedAt?: string;
}
interface FacebookPage { id: string; name: string; category?: string; accessToken: string; }
interface IgAccount { id: string; name: string; username: string; accessToken: string; }
interface OAuthSession { pages?: FacebookPage[]; igAccounts?: IgAccount[]; error?: string; accountId?: string; }

// ─── SVG Logos ─────────────────────────────────────────────────────────────────
const TwilioLogo = () => (
  <svg viewBox="0 0 32 32" className="w-8 h-8">
    <circle cx="16" cy="16" r="16" fill="#F22F46"/>
    <circle cx="16" cy="10" r="2.6" fill="white"/><circle cx="16" cy="22" r="2.6" fill="white"/>
    <circle cx="10" cy="16" r="2.6" fill="white"/><circle cx="22" cy="16" r="2.6" fill="white"/>
  </svg>
);
const MailgunLogo = () => (
  <svg viewBox="0 0 32 32" className="w-8 h-8">
    <rect width="32" height="32" rx="8" fill="#FF3A00"/>
    <path d="M5 10l11 8 11-8" stroke="white" strokeWidth="2" strokeLinecap="round" fill="none"/>
    <rect x="5" y="9" width="22" height="15" rx="2" stroke="white" strokeWidth="2" fill="none"/>
  </svg>
);
const WhatsAppLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#25D366"/>
    <path d="M22.5 9.4A9.3 9.3 0 0 0 16 7a9.4 9.4 0 0 0-8.1 14.1L7 25l3.9-.9a9.4 9.4 0 0 0 5.1 1.5A9.4 9.4 0 0 0 25 16.1a9.3 9.3 0 0 0-2.5-6.7zm-6.5 14.5a7.8 7.8 0 0 1-4-1.1l-.3-.2-3.1.8.8-3-.2-.3a7.8 7.8 0 0 1-1.2-4.2 7.8 7.8 0 0 1 7.8-7.8c2.1 0 4 .8 5.5 2.3a7.7 7.7 0 0 1 2.3 5.5 7.8 7.8 0 0 1-7.6 8zm4.3-5.8c-.2-.1-1.4-.7-1.6-.8-.2-.1-.4-.1-.5.1l-.7.8c-.1.2-.3.2-.5.1-.2-.1-1-.4-1.9-1.2-.7-.6-1.2-1.4-1.3-1.6-.1-.2 0-.4.1-.5l.4-.4c.1-.2.2-.3.2-.5s-.4-1.1-.6-1.5c-.1-.3-.3-.3-.5-.3h-.4c-.2 0-.4.1-.6.3-.2.2-.8.8-.8 1.9s.8 2.2.9 2.4c.1.2 1.6 2.4 3.8 3.4.5.2.9.4 1.2.5.5.2 1 .1 1.3.1.4-.1 1.3-.5 1.5-1 .2-.5.2-.9.1-1l-.1-.1z" fill="white"/>
  </svg>
);
const SlackLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#4A154B"/>
    <rect x="7" y="13.5" width="6" height="4" rx="2" fill="white"/>
    <rect x="19" y="13.5" width="6" height="4" rx="2" fill="white"/>
    <rect x="13" y="7" width="6" height="6" rx="2" fill="white"/>
    <rect x="13" y="19" width="6" height="6" rx="2" fill="white"/>
  </svg>
);
const FacebookLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <circle cx="16" cy="16" r="16" fill="#1877F2"/>
    <path d="M21.5 16H18V14C18 13.1 18.9 12 20 12H22V8H20C17.2 8 14.7 10.2 14.7 13V16H11.5V20H14.7V30H18V20H21L21.5 16Z" fill="white"/>
  </svg>
);
const InstagramLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <defs><linearGradient id="ig-int-g2" x1="0" y1="32" x2="32" y2="0" gradientUnits="userSpaceOnUse">
      <stop stopColor="#FD5949"/><stop offset="0.5" stopColor="#D6249F"/><stop offset="1" stopColor="#285AEB"/>
    </linearGradient></defs>
    <rect width="32" height="32" rx="8" fill="url(#ig-int-g2)"/>
    <rect x="8" y="8" width="16" height="16" rx="4" stroke="white" strokeWidth="2" fill="none"/>
    <circle cx="16" cy="16" r="4" stroke="white" strokeWidth="2" fill="none"/>
    <circle cx="22.5" cy="9.5" r="1.5" fill="white"/>
  </svg>
);
const GBPLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="white" stroke="#e5e7eb" strokeWidth="1"/>
    <path d="M16.64 14.56v4.37h10.45c-.32 2.46-1.14 4.25-2.39 5.51-1.53 1.53-3.91 3.2-8.07 3.2-6.44 0-11.47-5.2-11.47-11.64S10.19 4.36 16.64 4.36c3.47 0 6.01 1.37 7.88 3.13l3.08-3.08C25.13 2.08 21.51 0 16.64 0 7.46 0 .1 7.18.1 16s7.36 16 16.54 16c4.87 0 8.35-1.56 11.17-4.48 2.88-2.88 3.78-6.95 3.78-10.22 0-1.01-.07-1.96-.23-2.74H16.64z" fill="#4285F4" transform="scale(0.8) translate(2,2)"/>
  </svg>
);
const LinkedInLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#0A66C2"/>
    <path d="M10.5 13h-3v10h3V13zm-1.5-1.5A1.75 1.75 0 1 1 9 8a1.75 1.75 0 0 1 0 3.5zM24.5 23h-3v-5c0-1.2-.5-2-1.75-2s-2 .9-2 2v5h-3V13h3v1.3c.5-.8 1.4-1.6 2.9-1.6 2.1 0 3.85 1.4 3.85 4.4V23z" fill="white"/>
  </svg>
);
const YouTubeLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#FF0000"/>
    <path d="M25.8 11.2a3 3 0 0 0-2.1-2.1C21.9 8.7 16 8.7 16 8.7s-5.9 0-7.7.4A3 3 0 0 0 6.2 11.2C5.8 13 5.8 16 5.8 16s0 3 .4 4.8a3 3 0 0 0 2.1 2.1c1.8.4 7.7.4 7.7.4s5.9 0 7.7-.4a3 3 0 0 0 2.1-2.1c.4-1.8.4-4.8.4-4.8s0-3-.4-4.8zM13.6 19.6V12.4l6.4 3.6-6.4 3.6z" fill="white"/>
  </svg>
);
const TikTokLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#010101"/>
    <path d="M22.8 9.6a6 6 0 0 1-4.7-5.3h-3.8V21a3.6 3.6 0 0 1-3.6 3.1 3.6 3.6 0 0 1-3.6-3.6 3.6 3.6 0 0 1 3.6-3.6c.4 0 .7.05 1 .12V13a7.9 7.9 0 0 0-1-.06 7.9 7.9 0 0 0-7.9 7.9 7.9 7.9 0 0 0 7.9 7.9 7.9 7.9 0 0 0 7.9-7.9V12a10.2 10.2 0 0 0 6 1.9V10a6.1 6.1 0 0 1-1.8-.4z" fill="white"/>
  </svg>
);
const ThreadsLogo = ({ size = 32 }: { size?: number }) => (
  <svg viewBox="0 0 32 32" style={{ width: size, height: size }}>
    <rect width="32" height="32" rx="6" fill="#000000"/>
    <path d="M21 15c-.6-2.8-3.2-4.6-6.4-4.6C10.4 10.4 7.8 13 7.8 16.3c0 3.4 2.5 6 5.8 6 1.9 0 3.5-.7 4.7-2 .8.5 1.6.8 2.6.8 2.6 0 4.4-1.9 4.5-4.6 0-.5 0-1-.2-1.5zm-5.3 5c-1.3.7-3 .7-3.8-.2-.5-.5-.7-1.2-.5-2 .2-.9 1-1.5 2.1-1.5.6 0 1.1.2 1.5.5.6.5 1 1.2 1 2 0 .5-.1.9-.3 1.2zm2.9-2.4c-.2 1.1-.9 1.9-2.1 2.3.2-.3.2-.7.2-1.1 0-.9-.4-1.8-1.1-2.4-.6-.5-1.4-.8-2.3-.8-1.6 0-2.8 1-3.1 2.4-.2.9 0 1.8.5 2.4-1.1-.9-1.8-2.3-1.8-3.8 0-2.7 2.1-4.8 4.7-4.8 2.4 0 4.4 1.7 4.8 4.1 0 .5.1.9.1 1.4 0 .1 0 .2-.1.3h.2z" fill="white"/>
  </svg>
);

// ─── Provider config ────────────────────────────────────────────────────────────

type SocialPlatformConfig = {
  key: string; label: string; logo: React.ComponentType<any>; bg: string; desc: string;
  oauthMode: "facebook" | "instagram" | "linkedin" | "google" | "coming_soon";
  oauthStatusKey?: string;
};

const SOCIAL_PLATFORMS: SocialPlatformConfig[] = [
  {
    key: "facebook", label: "Facebook", logo: FacebookLogo, bg: "#1877F2", oauthMode: "facebook",
    desc: "Connect your Facebook Page to schedule posts, manage DMs, and sync leads automatically.",
  },
  {
    key: "instagram", label: "Instagram", logo: InstagramLogo, bg: "#E1306C", oauthMode: "instagram",
    desc: "Connect your Instagram Business account to schedule posts, monitor comments, and manage DMs.",
  },
  {
    key: "linkedin", label: "LinkedIn", logo: LinkedInLogo, bg: "#0A66C2", oauthMode: "linkedin",
    desc: "Connect your LinkedIn Page to schedule posts, sync lead gen forms, and manage engagement.",
  },
  {
    key: "gbp", label: "Google Business", logo: GBPLogo, bg: "#34A853", oauthMode: "google",
    desc: "Connect your Google Business Profile to post updates, respond to reviews, and track engagement.",
  },
  {
    key: "youtube", label: "YouTube", logo: YouTubeLogo, bg: "#FF0000", oauthMode: "google",
    desc: "Schedule video posts, manage comments, and track channel performance from your dashboard.",
  },
  {
    key: "tiktok", label: "TikTok", logo: TikTokLogo, bg: "#010101", oauthMode: "coming_soon",
    desc: "Manage TikTok lead gen, post videos, and respond to messages from the Inbox.",
  },
  {
    key: "threads", label: "Threads", logo: ThreadsLogo, bg: "#000000", oauthMode: "coming_soon",
    desc: "Schedule posts, reply to comments, and track Threads engagement from the Social Planner.",
  },
];

type ProviderField = { key: string; label: string; placeholder: string; type?: string; hint?: string };

const COMM_PROVIDERS = [
  {
    key: "twilio", label: "Twilio SMS", tagline: "Send and receive text messages",
    description: "Power your Flows and Inbox with two-way SMS. Reach clients with automated follow-ups, appointment reminders, and lead responses.",
    logo: TwilioLogo, accentColor: "border-red-200 bg-red-50", badgeColor: "bg-red-100 text-red-700 border-red-200", canTest: true,
    steps: [
      { title: "Get your Account SID & Auth Token", description: "Open the Twilio Console and copy your Account SID and Auth Token from the dashboard.", link: "https://console.twilio.com", linkText: "Open Twilio Console" },
      { title: "Get a Phone Number", description: "Go to Phone Numbers → Manage → Active Numbers and copy your Twilio number.", link: "https://console.twilio.com/us1/develop/phone-numbers/manage/incoming", linkText: "View Phone Numbers" },
    ],
    fields: [
      { key: "accountSid", label: "Account SID", placeholder: "ACxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx" },
      { key: "authToken", label: "Auth Token", placeholder: "Your Twilio Auth Token", type: "password" },
      { key: "phoneNumber", label: "Phone Number", placeholder: "+1xxxxxxxxxx" },
    ],
  },
  {
    key: "mailgun", label: "Mailgun Email", tagline: "Send transactional emails",
    description: "Deliver professional emails for your Flows and Inbox. Set up automated follow-ups, newsletters, and notifications via your own domain.",
    logo: MailgunLogo, accentColor: "border-orange-200 bg-orange-50", badgeColor: "bg-orange-100 text-orange-700 border-orange-200", canTest: true,
    steps: [
      { title: "Add and verify your domain", description: "In Mailgun, go to Sending → Domains and add your domain. Follow the DNS setup instructions.", link: "https://app.mailgun.com/mg/sending/domains", linkText: "Open Mailgun Domains" },
      { title: "Get your API Key", description: "Go to API Security in Mailgun settings and create or copy your Private API Key.", link: "https://app.mailgun.com/settings/api_security", linkText: "API Security Settings" },
    ],
    fields: [
      { key: "apiKey", label: "API Key", placeholder: "key-xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", type: "password" },
      { key: "domain", label: "Sending Domain", placeholder: "mg.yourdomain.com" },
      { key: "fromEmail", label: "From Email (optional)", placeholder: "hello@yourdomain.com" },
      { key: "region", label: "Region", placeholder: "us", hint: "Enter 'eu' if your Mailgun account is in the EU region" },
    ],
  },
  {
    key: "whatsapp", label: "WhatsApp Business", tagline: "Message customers on WhatsApp",
    description: "Connect your WhatsApp Business Account via Meta's Cloud API. Send and receive messages, automate replies, and support customers at scale.",
    logo: WhatsAppLogo as React.ComponentType<any>, accentColor: "border-green-200 bg-green-50", badgeColor: "bg-green-100 text-green-700 border-green-200", canTest: true,
    steps: [
      { title: "Create a Meta Business App", description: "Go to Meta for Developers, create a Business app, and add the WhatsApp product. Get your Phone Number ID and WABA Business Account ID.", link: "https://developers.facebook.com/apps/", linkText: "Meta Developer Portal" },
      { title: "Generate a Permanent Access Token", description: "In the Meta Business Suite, generate a System User access token with WhatsApp Business Management and Messaging permissions.", link: "https://business.facebook.com/settings/system-users", linkText: "Business Settings" },
    ],
    fields: [
      { key: "accessToken", label: "Access Token", placeholder: "EAAxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx", type: "password" },
      { key: "phoneNumberId", label: "Phone Number ID", placeholder: "1234567890" },
      { key: "wabaId", label: "WhatsApp Business Account ID", placeholder: "9876543210" },
      { key: "phoneNumber", label: "WhatsApp Number", placeholder: "+1xxxxxxxxxx" },
    ],
  },
  {
    key: "slack", label: "Slack", tagline: "Send alerts and notifications to Slack",
    description: "Post lead alerts, deal updates, and workflow notifications directly to Slack channels. Keep your team informed in real-time.",
    logo: SlackLogo as React.ComponentType<any>, accentColor: "border-purple-200 bg-purple-50", badgeColor: "bg-purple-100 text-purple-700 border-purple-200", canTest: true,
    steps: [
      { title: "Create a Slack App", description: "Go to api.slack.com/apps, create a new app for your workspace, and add the 'chat:write' and 'incoming-webhook' OAuth scopes.", link: "https://api.slack.com/apps", linkText: "Slack API Apps" },
      { title: "Install to Workspace & Get Token", description: "Install the app to your workspace. Copy the Bot User OAuth Token (xoxb-...) from the OAuth & Permissions page.", link: "https://api.slack.com/apps", linkText: "Slack OAuth Settings" },
    ],
    fields: [
      { key: "botToken", label: "Bot Token", placeholder: "xoxb-xxxxxxxxxxxx-xxxxxxxxxxxx", type: "password" },
      { key: "webhookUrl", label: "Incoming Webhook URL (optional)", placeholder: "https://hooks.slack.com/services/..." },
      { key: "defaultChannel", label: "Default Channel", placeholder: "#general" },
    ],
  },
] as const;

const CATEGORIES = [
  { key: "all", label: "All Integrations" },
  { key: "communication", label: "Communication" },
  { key: "social", label: "Social" },
];

// ─── OAuth Popup Hook ───────────────────────────────────────────────────────────
function useOAuthPopup(accountId: number) {
  const popupRef = useRef<Window | null>(null);
  const listenerRef = useRef<((e: MessageEvent) => void) | null>(null);

  const openPopup = useCallback((url: string, onMessage: (data: { provider: string; sid: string; accountId?: string }) => void) => {
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.focus();
      return;
    }
    const w = 600, h = 700;
    const left = Math.max(0, (window.screen.width - w) / 2);
    const top = Math.max(0, (window.screen.height - h) / 2);
    const popup = window.open(url, "oauth_popup", `width=${w},height=${h},left=${left},top=${top},scrollbars=yes`);
    popupRef.current = popup;

    if (listenerRef.current) window.removeEventListener("message", listenerRef.current);
    const handler = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      if (e.data?.type === "oauth-callback") {
        window.removeEventListener("message", handler);
        listenerRef.current = null;
        onMessage(e.data);
      }
    };
    listenerRef.current = handler;
    window.addEventListener("message", handler);
  }, []);

  return { openPopup };
}

// ─── Setup Required Dialog ──────────────────────────────────────────────────────
function SetupRequiredDialog({ platform, open, onClose }: { platform: SocialPlatformConfig | null; open: boolean; onClose: () => void }) {
  if (!platform) return null;
  const Logo = platform.logo;

  const setupInstructions: Record<string, { steps: { title: string; desc: string; link?: string; linkText?: string }[]; envVars: string[] }> = {
    linkedin: {
      envVars: ["LINKEDIN_CLIENT_ID", "LINKEDIN_CLIENT_SECRET"],
      steps: [
        { title: "Create a LinkedIn App", desc: "Go to the LinkedIn Developer Portal, create an app and add the 'Sign In with LinkedIn' and 'Share on LinkedIn' products.", link: "https://www.linkedin.com/developers/apps", linkText: "LinkedIn Developer Portal" },
        { title: "Set Redirect URI", desc: `Add this redirect URI to your LinkedIn app: ${window.location.origin}/api/oauth/linkedin/callback` },
        { title: "Add credentials", desc: "Copy the Client ID and Client Secret from your LinkedIn app and set them as LINKEDIN_CLIENT_ID and LINKEDIN_CLIENT_SECRET environment secrets." },
      ],
    },
    gbp: {
      envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      steps: [
        { title: "Create a Google Cloud project", desc: "Go to the Google Cloud Console, create a project, and enable the Google Business Profile API and Google OAuth 2.0.", link: "https://console.cloud.google.com", linkText: "Google Cloud Console" },
        { title: "Create OAuth credentials", desc: `Create OAuth 2.0 credentials and add this redirect URI: ${window.location.origin}/api/oauth/google/callback` },
        { title: "Add credentials", desc: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET as environment secrets." },
      ],
    },
    youtube: {
      envVars: ["GOOGLE_CLIENT_ID", "GOOGLE_CLIENT_SECRET"],
      steps: [
        { title: "Create a Google Cloud project", desc: "Enable the YouTube Data API v3 and create OAuth 2.0 credentials in the Google Cloud Console.", link: "https://console.cloud.google.com", linkText: "Google Cloud Console" },
        { title: "Set Redirect URI", desc: `Add this redirect URI to your OAuth credentials: ${window.location.origin}/api/oauth/google/callback` },
        { title: "Add credentials", desc: "Set GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET as environment secrets." },
      ],
    },
    tiktok: {
      envVars: ["TIKTOK_CLIENT_KEY", "TIKTOK_CLIENT_SECRET"],
      steps: [
        { title: "Apply for TikTok Developer Access", desc: "Go to the TikTok Developer Portal and create an app with the 'Login Kit' and 'Content Posting API' products.", link: "https://developers.tiktok.com", linkText: "TikTok Developer Portal" },
        { title: "Get App credentials", desc: "Copy your Client Key and Client Secret from the TikTok developer console." },
        { title: "Add credentials", desc: "Set TIKTOK_CLIENT_KEY and TIKTOK_CLIENT_SECRET as environment secrets." },
      ],
    },
    threads: {
      envVars: ["FACEBOOK_APP_ID", "FACEBOOK_APP_SECRET"],
      steps: [
        { title: "Connect Instagram first", desc: "Threads requires an Instagram Business account. Connect Instagram above — Threads integration will be enabled automatically once the Meta Threads API is generally available." },
        { title: "Status", desc: "The Threads API is currently in limited access via Meta. Full posting support is expected to roll out to all developers soon." },
      ],
    },
  };

  const info = setupInstructions[platform.key];

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent className="w-[480px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: platform.bg + "18", border: `1.5px solid ${platform.bg}30` }}>
              <Logo size={22} />
            </div>
            <div>
              <SheetTitle>Set up {platform.label}</SheetTitle>
              <p className="text-xs mt-0.5">OAuth credentials required to enable this connection.</p>
            </div>
          </div>
        </SheetHeader>
        <div className="space-y-4">
          {info && (
            <>
              <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 flex items-start gap-2">
                <Lock className="w-3.5 h-3.5 text-amber-600 mt-0.5 shrink-0" />
                <div>
                  <p className="text-xs font-semibold text-amber-800">Developer credentials needed</p>
                  <p className="text-xs text-amber-700 mt-0.5">
                    Set these environment secrets: <strong>{info.envVars.join(", ")}</strong>
                  </p>
                </div>
              </div>
              <div className="space-y-3">
                {info.steps.map((step, i) => (
                  <div key={i} className="flex gap-3">
                    <div className="w-5 h-5 rounded-full bg-gray-100 border border-gray-200 flex items-center justify-center shrink-0 mt-0.5">
                      <span className="text-[10px] font-bold text-gray-500">{i + 1}</span>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-gray-800">{step.title}</p>
                      <p className="text-xs text-muted-foreground mt-0.5 leading-relaxed">{step.desc}</p>
                      {step.link && (
                        <a href={step.link} target="_blank" rel="noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-1">
                          <ExternalLink className="h-3 w-3" />{step.linkText}
                        </a>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" onClick={onClose} className="text-xs h-8">Close</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Page Picker Dialog ─────────────────────────────────────────────────────────
function PagePickerDialog({
  open, session, platform, onSelect, onClose, saving,
}: {
  open: boolean;
  session: OAuthSession | null;
  platform: string;
  onSelect: (item: { id: string; name: string; username?: string; accessToken: string }) => void;
  onClose: () => void;
  saving: boolean;
}) {
  const items = platform === "instagram"
    ? (session?.igAccounts ?? []).map(a => ({ id: a.id, name: a.name, username: `@${a.username}`, accessToken: a.accessToken }))
    : (session?.pages ?? []).map(p => ({ id: p.id, name: p.name, username: p.category, accessToken: p.accessToken }));

  const Logo = platform === "instagram" ? InstagramLogo : platform === "linkedin" ? LinkedInLogo : FacebookLogo;
  const color = platform === "instagram" ? "#E1306C" : platform === "linkedin" ? "#0A66C2" : "#1877F2";
  const label = platform === "instagram" ? "Instagram" : platform === "linkedin" ? "LinkedIn" : "Facebook";

  return (
    <Sheet open={open} onOpenChange={v => { if (!v) onClose(); }}>
      <SheetContent className="w-[400px] sm:max-w-none flex flex-col p-0">
        <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl flex items-center justify-center shrink-0" style={{ background: color + "18", border: `1.5px solid ${color}30` }}>
              <Logo size={22} />
            </div>
            <div>
              <SheetTitle>Select {label} {platform === "instagram" ? "Account" : "Page"}</SheetTitle>
              <p className="text-xs mt-0.5">
                Choose which {platform === "instagram" ? "Instagram account" : platform === "linkedin" ? "LinkedIn profile" : "Facebook Page"} to connect.
              </p>
            </div>
          </div>
        </SheetHeader>

        {session?.error ? (
          <div className="rounded-lg bg-red-50 border border-red-200 p-3 flex items-start gap-2">
            <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-xs font-semibold text-red-700">Authorization failed</p>
              <p className="text-xs text-red-600 mt-0.5">{session.error}</p>
            </div>
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-lg bg-amber-50 border border-amber-200 p-3 text-center">
            <p className="text-xs font-semibold text-amber-700">No {platform === "instagram" ? "Instagram accounts" : "Pages"} found</p>
            <p className="text-xs text-amber-600 mt-1">
              {platform === "instagram"
                ? "Make sure your Facebook Page has an Instagram Business account linked to it."
                : "Make sure you have admin access to at least one Facebook Page."}
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {items.map(item => (
              <button
                key={item.id}
                disabled={saving}
                onClick={() => onSelect(item)}
                className="w-full flex items-center gap-3 p-3 rounded-lg border border-border hover:border-primary hover:bg-primary/5 transition-all text-left group"
              >
                <div className="w-9 h-9 rounded-full flex items-center justify-center text-white font-bold shrink-0"
                  style={{ background: color }}>
                  {item.name[0]?.toUpperCase()}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium truncate">{item.name}</p>
                  {item.username && <p className="text-xs text-muted-foreground truncate">{item.username}</p>}
                </div>
                {saving ? <Loader2 className="w-4 h-4 animate-spin text-muted-foreground shrink-0" /> : (
                  <ArrowRight className="w-4 h-4 text-muted-foreground group-hover:text-primary shrink-0 transition-colors" />
                )}
              </button>
            ))}
          </div>
        )}

        <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
          <Button variant="outline" size="sm" onClick={onClose} disabled={saving} className="text-xs h-8">Cancel</Button>
        </div>
      </SheetContent>
    </Sheet>
  );
}

// ─── Main Component ─────────────────────────────────────────────────────────────
export function AccountIntegrations({ accountId }: { accountId: number }) {
  const { toast } = useToast();
  const [, setLocation] = useLocation();
  const { openPopup } = useOAuthPopup(accountId);

  const [integrations, setIntegrations] = useState<Record<string, AccountIntegrationRecord>>({});
  const [socialConnections, setSocialConnections] = useState<Record<string, SocialConnection>>({});
  const [loading, setLoading] = useState(true);

  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");

  const [oauthPlatform, setOauthPlatform] = useState<string | null>(null);
  const [oauthSession, setOauthSession] = useState<OAuthSession | null>(null);
  const [oauthPickerOpen, setOauthPickerOpen] = useState(false);
  const [oauthSaving, setOauthSaving] = useState(false);
  const [connectingPlatform, setConnectingPlatform] = useState<string | null>(null);

  const [facebookConfigured, setFacebookConfigured] = useState(false);
  const [linkedinConfigured, setLinkedinConfigured] = useState(false);
  const [setupRequired, setSetupRequired] = useState<SocialPlatformConfig | null>(null);

  const [wizardOpen, setWizardOpen] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState(0);
  const [formValues, setFormValues] = useState<Record<string, string>>({});
  const [saving, setSaving] = useState(false);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; message?: string } | null>(null);

  const loadAll = useCallback(async () => {
    try {
      const [integRows, socialRows, fbStatus, liStatus] = await Promise.all([
        apiFetch<AccountIntegrationRecord[]>(`/accounts/${accountId}/integrations`).catch(() => [] as AccountIntegrationRecord[]),
        apiFetch<SocialConnection[]>(`/accounts/${accountId}/social/connections`).catch(() => [] as SocialConnection[]),
        apiFetch<{ configured: boolean }>(`/oauth/facebook/status`).catch(() => ({ configured: false })),
        apiFetch<{ configured: boolean }>(`/oauth/linkedin/status`).catch(() => ({ configured: false })),
      ]);
      const integMap: Record<string, AccountIntegrationRecord> = {};
      for (const r of integRows) integMap[r.provider] = r;
      setIntegrations(integMap);

      const socialMap: Record<string, SocialConnection> = {};
      for (const r of socialRows) socialMap[r.platform] = r;
      setSocialConnections(socialMap);

      setFacebookConfigured(fbStatus.configured);
      setLinkedinConfigured(liStatus.configured);
    } catch {}
  }, [accountId]);

  useEffect(() => {
    setLoading(true);
    loadAll().finally(() => setLoading(false));
  }, [loadAll]);

  // ── OAuth popup handler ────────────────────────────────────────────────────────
  const handleSocialOAuth = async (platformKey: string) => {
    const platform = SOCIAL_PLATFORMS.find(p => p.key === platformKey);
    if (!platform) return;

    if (platform.oauthMode === "coming_soon") {
      setSetupRequired(platform);
      return;
    }

    if (platform.oauthMode === "linkedin" && !linkedinConfigured) {
      setSetupRequired(platform);
      return;
    }

    if ((platform.oauthMode === "google") && !(integrations["calendar"]?.isActive)) {
      setSetupRequired(platform);
      return;
    }

    setConnectingPlatform(platformKey);

    let oauthUrl: string;
    if (platform.oauthMode === "facebook" || platform.oauthMode === "instagram") {
      oauthUrl = `/api/oauth/facebook/start?mode=${platform.oauthMode}&accountId=${accountId}`;
    } else if (platform.oauthMode === "linkedin") {
      oauthUrl = `/api/oauth/linkedin/start?accountId=${accountId}`;
    } else {
      setConnectingPlatform(null);
      return;
    }

    openPopup(oauthUrl, async ({ provider, sid }) => {
      try {
        const session = await apiFetch<OAuthSession>(`/oauth/session/${sid}`);
        setOauthPlatform(provider);
        setOauthSession(session);
        setOauthPickerOpen(true);
      } catch (e: any) {
        toast({ title: "Authorization failed", description: e.message, variant: "destructive" });
      }
      setConnectingPlatform(null);
    });
  };

  const handleOAuthSave = async (item: { id: string; name: string; username?: string; accessToken: string }) => {
    setOauthSaving(true);
    try {
      if (oauthPlatform === "facebook") {
        await apiFetch(`/oauth/facebook/save`, {
          method: "POST",
          body: JSON.stringify({ pageId: item.id, pageName: item.name, pageAccessToken: item.accessToken, accountId }),
        });
        await apiFetch(`/accounts/${accountId}/social/connections/facebook/connect`, {
          method: "POST",
          body: JSON.stringify({ pageName: item.name, pageId: item.id }),
        });
        toast({ title: "Facebook Page connected!", description: `${item.name} is now linked.` });
      } else if (oauthPlatform === "instagram") {
        await apiFetch(`/oauth/instagram/save`, {
          method: "POST",
          body: JSON.stringify({ igAccountId: item.id, igName: item.name, igUsername: item.username?.replace("@", ""), igAccessToken: item.accessToken, accountId }),
        });
        await apiFetch(`/accounts/${accountId}/social/connections/instagram/connect`, {
          method: "POST",
          body: JSON.stringify({ pageName: item.name, pageId: item.id }),
        });
        toast({ title: "Instagram connected!", description: `${item.name} is now linked.` });
      } else if (oauthPlatform === "linkedin") {
        await apiFetch(`/oauth/linkedin/save`, {
          method: "POST",
          body: JSON.stringify({ linkedinId: item.id, name: item.name, accessToken: item.accessToken, accountId }),
        });
        await apiFetch(`/accounts/${accountId}/social/connections/linkedin/connect`, {
          method: "POST",
          body: JSON.stringify({ pageName: item.name, pageId: item.id }),
        });
        toast({ title: "LinkedIn connected!", description: `${item.name} is now linked.` });
      }
      await loadAll();
      setOauthPickerOpen(false);
      setOauthSession(null);
      setOauthPlatform(null);
    } catch (e: any) {
      toast({ title: "Failed to save connection", description: e.message, variant: "destructive" });
    } finally {
      setOauthSaving(false);
    }
  };

  const handleDisconnectSocial = async (platform: string) => {
    const label = SOCIAL_PLATFORMS.find(p => p.key === platform)?.label;
    try {
      await apiFetch(`/accounts/${accountId}/social/connections/${platform}/disconnect`, { method: "POST" });
      setSocialConnections(prev => ({ ...prev, [platform]: { ...prev[platform], isConnected: false } }));
      toast({ title: `${label} disconnected` });
    } catch {
      toast({ title: "Failed to disconnect", variant: "destructive" });
    }
  };

  function openWizard(providerKey: string) {
    setWizardOpen(providerKey); setWizardStep(0); setFormValues({}); setTestResult(null);
  }

  async function handleDisconnectComm(providerKey: string) {
    try {
      await apiFetch(`/accounts/${accountId}/integrations/${providerKey}`, { method: "DELETE" });
      setIntegrations(prev => ({ ...prev, [providerKey]: { ...prev[providerKey], isActive: false, maskedConfig: {} } }));
      toast({ title: "Disconnected" });
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
  }

  async function handleSaveComm() {
    if (!wizardOpen) return;
    setSaving(true);
    try {
      const result = await apiFetch<AccountIntegrationRecord & { maskedConfig: Record<string, string> }>(
        `/accounts/${accountId}/integrations/${wizardOpen}`,
        { method: "PUT", body: JSON.stringify(formValues) }
      );
      setIntegrations(prev => ({ ...prev, [wizardOpen]: { provider: wizardOpen, isActive: true, maskedConfig: result.maskedConfig } }));
      toast({ title: "Connected!", description: `${wizardOpen} credentials saved.` });
      setWizardOpen(null);
    } catch (e: any) { toast({ title: "Error", description: e.message, variant: "destructive" }); }
    finally { setSaving(false); }
  }

  async function handleTest() {
    if (!wizardOpen) return;
    setTesting(true); setTestResult(null);
    try {
      const result = await apiFetch<{ ok: boolean; message?: string; error?: string }>(
        `/accounts/${accountId}/integrations/test/${wizardOpen}`,
        { method: "POST", body: JSON.stringify(formValues) }
      );
      setTestResult({ ok: result.ok, message: result.ok ? result.message : result.error });
    } catch (e: any) { setTestResult({ ok: false, message: e.message }); }
    finally { setTesting(false); }
  }

  const activeWizardProvider = COMM_PROVIDERS.find(p => p.key === wizardOpen);
  const wizardSteps = activeWizardProvider?.steps ?? [];
  const wizardFields = activeWizardProvider?.fields ?? [];
  const totalSteps = wizardSteps.length + 1;
  const isLastStep = wizardStep === totalSteps - 1;

  const commConnectedCount = COMM_PROVIDERS.filter(p => integrations[p.key]?.isActive).length;
  const socialConnectedCount = SOCIAL_PLATFORMS.filter(p => socialConnections[p.key]?.isConnected).length;
  const totalConnected = commConnectedCount + socialConnectedCount;

  const q = searchQuery.toLowerCase();
  const filteredComm = COMM_PROVIDERS.filter(p => {
    if (activeCategory === "social") return false;
    if (!q) return true;
    return p.label.toLowerCase().includes(q) || p.tagline.toLowerCase().includes(q);
  });
  const filteredSocial = SOCIAL_PLATFORMS.filter(p => {
    if (activeCategory === "communication") return false;
    if (!q) return true;
    return p.label.toLowerCase().includes(q) || p.desc.toLowerCase().includes(q);
  });

  if (loading) {
    return <div className="flex items-center justify-center h-64"><Loader2 className="h-6 w-6 animate-spin text-muted-foreground" /></div>;
  }

  return (
    <div className="space-y-6 max-w-5xl">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Integrations</h1>
          <p className="text-muted-foreground mt-1 text-sm">
            Connect channels to power Flows, Inbox, Social Planner, and all messaging features.
            {totalConnected > 0 && (
              <span className="ml-2 inline-flex items-center gap-1 text-green-600 font-medium">
                <CheckCheck className="w-3.5 h-3.5" />{totalConnected} connected
              </span>
            )}
          </p>
        </div>
        <div className="relative w-52 shrink-0">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input value={searchQuery} onChange={e => setSearchQuery(e.target.value)} placeholder="Search integrations…" className="pl-8 h-9 text-sm" />
          {searchQuery && <button onClick={() => setSearchQuery("")} className="absolute right-2.5 top-1/2 -translate-y-1/2"><X className="w-3.5 h-3.5 text-muted-foreground" /></button>}
        </div>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1 border-b">
        {CATEGORIES.map(cat => (
          <button key={cat.key} onClick={() => setActiveCategory(cat.key)}
            className={`px-4 py-2 text-sm font-medium transition-colors border-b-2 -mb-px ${activeCategory === cat.key ? "border-primary text-primary" : "border-transparent text-muted-foreground hover:text-foreground"}`}>
            {cat.label}
          </button>
        ))}
      </div>

      {/* ── Communication section ── */}
      {filteredComm.length > 0 && (
        <div>
          {activeCategory === "all" && <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Communication</h2>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredComm.map(provider => {
              const record = integrations[provider.key];
              const isConnected = record?.isActive ?? false;
              const Logo = provider.logo as React.ComponentType<any>;
              return (
                <div key={provider.key}
                  className={`rounded-xl border p-5 flex flex-col transition-all ${isConnected ? provider.accentColor : "border-border bg-card hover:shadow-sm"}`}>
                  <div className="flex items-start gap-3 mb-3">
                    <div className="shrink-0"><Logo /></div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-sm">{provider.label}</h3>
                        {isConnected ? (
                          <Badge className={`text-[10px] px-1.5 py-0.5 border ${provider.badgeColor}`}>
                            <CheckCircle2 className="h-2.5 w-2.5 mr-1" />Connected
                          </Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5">Not connected</Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{provider.description}</p>
                    </div>
                  </div>
                  {isConnected && record?.maskedConfig && Object.keys(record.maskedConfig).length > 0 && (
                    <div className="mb-3 space-y-1 bg-background/60 rounded-lg p-2.5 border border-border/50">
                      {Object.entries(record.maskedConfig).filter(([, v]) => v && v !== "").slice(0, 3).map(([k, v]) => (
                        <div key={k} className="flex justify-between text-[11px] gap-2">
                          <span className="text-muted-foreground capitalize shrink-0">{k.replace(/([A-Z])/g, " $1").replace(/^./, s => s.toUpperCase())}</span>
                          <span className="font-mono text-foreground/60 truncate">{v}</span>
                        </div>
                      ))}
                    </div>
                  )}
                  <div className="flex-1" />
                  <div className="flex items-center gap-2 pt-3 border-t border-border/60">
                    {isConnected ? (
                      <>
                        <Button size="sm" variant="outline" onClick={() => openWizard(provider.key)} className="text-xs h-8 gap-1">
                          <RefreshCw className="h-3 w-3" /> Manage
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive text-xs h-8 gap-1 ml-auto"
                          onClick={() => handleDisconnectComm(provider.key)}>
                          <Unplug className="h-3 w-3" /> Disconnect
                        </Button>
                      </>
                    ) : (
                      <Button size="sm" className="w-full h-8 text-xs gap-1.5" onClick={() => openWizard(provider.key)}>
                        <ExternalLink className="h-3.5 w-3.5" /> Connect {provider.label}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ── Social section ── */}
      {filteredSocial.length > 0 && (
        <div>
          {activeCategory === "all" && <h2 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Social</h2>}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredSocial.map(platform => {
              const conn = socialConnections[platform.key];
              const isConnected = conn?.isConnected ?? false;
              const Logo = platform.logo;
              const isConnecting = connectingPlatform === platform.key;
              const isOAuthReady = platform.oauthMode === "facebook" || platform.oauthMode === "instagram"
                ? facebookConfigured
                : platform.oauthMode === "linkedin"
                ? linkedinConfigured
                : false;
              const isComingSoon = platform.oauthMode === "coming_soon";
              const needsSetup = !isOAuthReady && !isComingSoon && !isConnected;

              return (
                <div key={platform.key}
                  className={`rounded-xl border p-5 flex flex-col transition-all ${isConnected ? "border-green-200 bg-green-50/30" : "border-border bg-card hover:shadow-sm"}`}>
                  <div className="flex items-start gap-3 mb-3">
                    <div className="shrink-0 w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: platform.bg + "18", border: `1.5px solid ${platform.bg}30` }}>
                      <Logo size={22} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-semibold text-sm">{platform.label}</h3>
                        {isConnected ? (
                          <Badge className="text-[10px] px-1.5 py-0.5 border bg-green-50 text-green-700 border-green-200">
                            <CheckCircle2 className="h-2.5 w-2.5 mr-1" />Connected
                          </Badge>
                        ) : isComingSoon ? (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 bg-gray-100 text-gray-500">Coming soon</Badge>
                        ) : needsSetup ? (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 bg-amber-50 text-amber-700 border-amber-200">Setup needed</Badge>
                        ) : (
                          <Badge variant="secondary" className="text-[10px] px-1.5 py-0.5 bg-blue-50 text-blue-700 border-blue-200">
                            <ShieldCheck className="h-2.5 w-2.5 mr-1" />OAuth ready
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs text-muted-foreground mt-1 leading-relaxed">{platform.desc}</p>
                    </div>
                  </div>

                  {isConnected && conn?.pageName && (
                    <div className="mb-3 bg-green-50 rounded-lg p-2.5 border border-green-100">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0" style={{ background: platform.bg }}>
                          {conn.pageName[0]?.toUpperCase()}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-medium text-gray-800 truncate">{conn.pageName}</p>
                          <p className="text-[10px] text-muted-foreground">{platform.label} · Connected via OAuth</p>
                        </div>
                        <CheckCircle2 className="w-3.5 h-3.5 text-green-500 shrink-0 ml-auto" />
                      </div>
                    </div>
                  )}

                  <div className="flex-1" />
                  <div className="flex items-center gap-2 pt-3 border-t border-border/60">
                    {isConnected ? (
                      <>
                        <Button size="sm" variant="outline" className="text-xs h-8 gap-1"
                          disabled={isConnecting}
                          onClick={() => handleSocialOAuth(platform.key)}>
                          {isConnecting ? <Loader2 className="h-3 w-3 animate-spin" /> : <RefreshCw className="h-3 w-3" />}
                          Reconnect
                        </Button>
                        <Button size="sm" variant="ghost" className="text-destructive hover:text-destructive text-xs h-8 gap-1 ml-auto"
                          onClick={() => handleDisconnectSocial(platform.key)}>
                          <Unplug className="h-3 w-3" /> Disconnect
                        </Button>
                      </>
                    ) : isComingSoon ? (
                      <Button size="sm" disabled className="w-full h-8 text-xs gap-1.5 opacity-50">
                        Coming soon
                      </Button>
                    ) : (
                      <Button size="sm" className="w-full h-8 text-xs gap-1.5 text-white"
                        disabled={isConnecting}
                        onClick={() => handleSocialOAuth(platform.key)}
                        style={{ background: platform.bg, borderColor: platform.bg }}>
                        {isConnecting
                          ? <><Loader2 className="h-3.5 w-3.5 animate-spin" />Connecting...</>
                          : needsSetup
                          ? <><Lock className="h-3.5 w-3.5" />Set up {platform.label}</>
                          : <><Logo size={14} /><span className="ml-1">Connect with {platform.label}</span></>
                        }
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
            <Info className="w-3.5 h-3.5 shrink-0" />
            <span>Connected social accounts appear in the </span>
            <button onClick={() => setLocation(`/accounts/${accountId}/social-planner`)} className="text-primary hover:underline font-medium">Social Planner</button>
            <span> for scheduling posts.</span>
          </div>
        </div>
      )}

      {/* Empty search state */}
      {filteredComm.length === 0 && filteredSocial.length === 0 && (
        <div className="text-center py-16 text-muted-foreground">
          <Search className="w-10 h-10 mx-auto mb-3 text-muted-foreground/30" />
          <p className="font-medium">No integrations match "{searchQuery}"</p>
        </div>
      )}

      {/* Info footer */}
      <div className="rounded-xl border border-border bg-card p-5">
        <div className="flex items-center gap-2 mb-3">
          <Info className="h-4 w-4 text-muted-foreground" />
          <h3 className="font-medium text-sm">How integrations work</h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs text-muted-foreground">
          <div className="flex items-start gap-2">
            <MessageSquare className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            <div><p className="font-medium text-foreground">Flows & Automation</p><p className="mt-0.5">Connected channels power your automation flows. Each SMS, email, or social step uses these credentials automatically.</p></div>
          </div>
          <div className="flex items-start gap-2">
            <Mail className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            <div><p className="font-medium text-foreground">Inbox & Social Planner</p><p className="mt-0.5">Social connections appear in the Social Planner for scheduling. Communication channels power two-way messaging in the Inbox.</p></div>
          </div>
          <div className="flex items-start gap-2">
            <Workflow className="h-4 w-4 mt-0.5 shrink-0 text-primary" />
            <div><p className="font-medium text-foreground">Account-level</p><p className="mt-0.5">These integrations belong to this account only. Each account has its own credentials and connected channels.</p></div>
          </div>
        </div>
      </div>

      {/* ── OAuth Page Picker ── */}
      <PagePickerDialog
        open={oauthPickerOpen}
        session={oauthSession}
        platform={oauthPlatform ?? "facebook"}
        onSelect={handleOAuthSave}
        onClose={() => { setOauthPickerOpen(false); setOauthSession(null); setOauthPlatform(null); }}
        saving={oauthSaving}
      />

      {/* ── Setup Required Dialog ── */}
      <SetupRequiredDialog
        platform={setupRequired}
        open={!!setupRequired}
        onClose={() => setSetupRequired(null)}
      />

      {/* ── Credential Wizard Dialog (Communication) ── */}
      <Sheet open={!!wizardOpen} onOpenChange={open => { if (!open) setWizardOpen(null); }}>
        <SheetContent className="w-[540px] sm:max-w-none flex flex-col p-0">
          {activeWizardProvider && (() => {
            const Logo = activeWizardProvider.logo as React.ComponentType<any>;
            return (
              <>
                <SheetHeader className="px-6 py-4 border-b bg-gray-50 shrink-0">
                  <div className="flex items-center gap-3">
                    <div className="shrink-0"><Logo /></div>
                    <div>
                      <SheetTitle>Connect {activeWizardProvider.label}</SheetTitle>
                      <p className="text-xs mt-0.5">{activeWizardProvider.tagline}</p>
                    </div>
                  </div>
                </SheetHeader>
                {totalSteps > 1 && (
                  <div className="flex items-center gap-1">
                    {Array.from({ length: totalSteps }).map((_, i) => (
                      <div key={i} className={`flex-1 h-1 rounded-full transition-colors ${i <= wizardStep ? "bg-primary" : "bg-muted"}`} />
                    ))}
                  </div>
                )}
                <div className="space-y-4 py-1">
                  {!isLastStep && wizardSteps[wizardStep] && (
                    <div className={`p-4 rounded-xl border ${activeWizardProvider.accentColor}`}>
                      <p className="font-semibold text-sm mb-1">Step {wizardStep + 1}: {wizardSteps[wizardStep].title}</p>
                      <p className="text-xs text-muted-foreground leading-relaxed">{wizardSteps[wizardStep].description}</p>
                      <a href={wizardSteps[wizardStep].link} target="_blank" rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-primary hover:underline mt-2">
                        <ExternalLink className="h-3 w-3" /> {wizardSteps[wizardStep].linkText}
                      </a>
                    </div>
                  )}
                  {isLastStep && (wizardFields as readonly ProviderField[]).map((field: ProviderField) => (
                    <div key={field.key} className="space-y-1.5">
                      <Label className="text-xs font-medium">{field.label}</Label>
                      <Input type={field.type === "password" ? "password" : "text"}
                        value={formValues[field.key] ?? ""}
                        onChange={e => setFormValues(prev => ({ ...prev, [field.key]: e.target.value }))}
                        placeholder={field.placeholder} className="font-mono text-sm h-9" />
                      {field.hint && <p className="text-[11px] text-muted-foreground">{field.hint}</p>}
                    </div>
                  ))}
                  {testResult && isLastStep && (
                    <div className={`flex items-start gap-2 p-3 rounded-lg text-xs ${testResult.ok ? "bg-green-50 text-green-700 border border-green-200" : "bg-red-50 text-red-700 border border-red-200"}`}>
                      {testResult.ok ? <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5" /> : <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />}
                      <span>{testResult.message}</span>
                    </div>
                  )}
                </div>
                <div className="px-6 py-4 border-t bg-white flex justify-end gap-2 shrink-0">
                  {wizardStep > 0 && <Button variant="outline" size="sm" onClick={() => setWizardStep(s => s - 1)}>Back</Button>}
                  {isLastStep ? (
                    <>
                      {activeWizardProvider.canTest && (
                        <Button variant="outline" size="sm" onClick={handleTest} disabled={testing || saving}>
                          {testing ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : <ChevronRight className="h-3.5 w-3.5 mr-1" />}
                          Test Connection
                        </Button>
                      )}
                      <Button size="sm" onClick={handleSaveComm} disabled={saving}>
                        {saving ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1" /> : null}
                        Save & Connect
                      </Button>
                    </>
                  ) : (
                    <Button size="sm" onClick={() => setWizardStep(s => s + 1)}>
                      Next <ChevronRight className="h-3.5 w-3.5 ml-1" />
                    </Button>
                  )}
                </div>
              </>
            );
          })()}
        </SheetContent>
      </Sheet>
    </div>
  );
}
