/**
 * AgentIQ Flow Builder — Trigger Registry
 * All 89 official triggers across 14 categories.
 * Each trigger has: id, label, category, icon, description, configSchema
 *
 * configSchema drives the right-panel config form automatically.
 * Field types: text | number | select | multiselect | toggle | date | time | tags | pipeline | stage | form | survey | tag | user | field | webhook
 */

export type FieldType =
  | 'text'
  | 'number'
  | 'select'
  | 'multiselect'
  | 'toggle'
  | 'date'
  | 'time'
  | 'tags'
  | 'pipeline'
  | 'stage'
  | 'form'
  | 'survey'
  | 'tag'
  | 'user'
  | 'field'
  | 'webhook'
  | 'duration'
  | 'json';

export interface ConfigField {
  key: string;
  label: string;
  type: FieldType;
  required?: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
  defaultValue?: unknown;
  helpText?: string;
  dependsOn?: { key: string; value: string | boolean };
}

export interface TriggerDef {
  id: string;
  label: string;
  category: TriggerCategory;
  icon: string;
  color: string;
  description: string;
  configSchema: ConfigField[];
}

export type TriggerCategory =
  | 'Contact'
  | 'Events'
  | 'Appointments'
  | 'Opportunities'
  | 'Affiliate'
  | 'Courses'
  | 'Payments'
  | 'Ecommerce'
  | 'IVR'
  | 'Facebook/Instagram'
  | 'Communities'
  | 'Certificates'
  | 'Communication'
  | 'Google Ads';

export const TRIGGER_CATEGORIES: TriggerCategory[] = [
  'Contact',
  'Events',
  'Appointments',
  'Opportunities',
  'Affiliate',
  'Courses',
  'Payments',
  'Ecommerce',
  'IVR',
  'Facebook/Instagram',
  'Communities',
  'Certificates',
  'Communication',
  'Google Ads',
];

export const CATEGORY_META: Record<TriggerCategory, { color: string; icon: string; count: number }> = {
  'Contact':            { color: '#6366f1', icon: 'Users',        count: 12 },
  'Events':             { color: '#8b5cf6', icon: 'Zap',          count: 22 },
  'Appointments':       { color: '#06b6d4', icon: 'Calendar',     count: 4  },
  'Opportunities':      { color: '#10b981', icon: 'TrendingUp',   count: 5  },
  'Affiliate':          { color: '#f59e0b', icon: 'Link2',        count: 4  },
  'Courses':            { color: '#ec4899', icon: 'BookOpen',     count: 12 },
  'Payments':           { color: '#22c55e', icon: 'CreditCard',   count: 12 },
  'Ecommerce':          { color: '#f97316', icon: 'ShoppingCart', count: 6  },
  'IVR':                { color: '#64748b', icon: 'Phone',        count: 1  },
  'Facebook/Instagram': { color: '#3b82f6', icon: 'Share2',       count: 2  },
  'Communities':        { color: '#a855f7', icon: 'Globe',        count: 5  },
  'Certificates':       { color: '#14b8a6', icon: 'Award',        count: 1  },
  'Communication':      { color: '#f43f5e', icon: 'MessageSquare',count: 2  },
  'Google Ads':         { color: '#eab308', icon: 'Target',       count: 1  },
};

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 1: CONTACT (12 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const CONTACT_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_birthday_reminder',
    label: 'Birthday Reminder',
    category: 'Contact',
    icon: 'Cake',
    color: '#ec4899',
    description: 'Fires on or around a contact\'s birthday using the offset you set.',
    configSchema: [
      {
        key: 'offset_days',
        label: 'Days before/after birthday',
        type: 'number',
        required: true,
        defaultValue: 0,
        helpText: 'Use negative numbers to fire before. 0 = on the birthday.',
        placeholder: '0',
      },
      {
        key: 'fire_time',
        label: 'Fire at time (contact\'s timezone)',
        type: 'time',
        required: false,
        defaultValue: '09:00',
      },
    ],
  },
  {
    id: 'trigger_contact_changed',
    label: 'Contact Changed',
    category: 'Contact',
    icon: 'RefreshCw',
    color: '#6366f1',
    description: 'Fires when specified contact fields change to values you define.',
    configSchema: [
      {
        key: 'field',
        label: 'Contact field to watch',
        type: 'field',
        required: true,
        helpText: 'Select which field change triggers this workflow.',
      },
      {
        key: 'operator',
        label: 'Condition',
        type: 'select',
        required: true,
        options: [
          { label: 'Changes to any value', value: 'any' },
          { label: 'Changes to specific value', value: 'equals' },
          { label: 'Changes from specific value', value: 'from' },
        ],
        defaultValue: 'any',
      },
      {
        key: 'value',
        label: 'Value',
        type: 'text',
        required: false,
        placeholder: 'Enter value...',
        dependsOn: { key: 'operator', value: 'equals' },
      },
      {
        key: 'from_value',
        label: 'From value',
        type: 'text',
        required: false,
        placeholder: 'Previous value...',
        dependsOn: { key: 'operator', value: 'from' },
      },
    ],
  },
  {
    id: 'trigger_contact_created',
    label: 'Contact Created',
    category: 'Contact',
    icon: 'UserPlus',
    color: '#6366f1',
    description: 'Fires when a new contact record is added to the CRM.',
    configSchema: [
      {
        key: 'source',
        label: 'Filter by source (optional)',
        type: 'select',
        required: false,
        options: [
          { label: 'Any source', value: 'any' },
          { label: 'Form submission', value: 'form' },
          { label: 'Manual entry', value: 'manual' },
          { label: 'Import', value: 'import' },
          { label: 'API', value: 'api' },
          { label: 'Facebook Lead Ad', value: 'facebook_lead' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_contact_dnd',
    label: 'Contact DND',
    category: 'Contact',
    icon: 'BellOff',
    color: '#ef4444',
    description: 'Fires when a contact\'s Do Not Disturb is turned on or off.',
    configSchema: [
      {
        key: 'dnd_action',
        label: 'DND Action',
        type: 'select',
        required: true,
        options: [
          { label: 'DND turned ON', value: 'enabled' },
          { label: 'DND turned OFF', value: 'disabled' },
          { label: 'Either', value: 'any' },
        ],
        defaultValue: 'enabled',
      },
      {
        key: 'channel',
        label: 'Channel',
        type: 'select',
        required: false,
        options: [
          { label: 'All channels', value: 'all' },
          { label: 'SMS', value: 'sms' },
          { label: 'Email', value: 'email' },
          { label: 'WhatsApp', value: 'whatsapp' },
          { label: 'Calls', value: 'calls' },
        ],
        defaultValue: 'all',
      },
    ],
  },
  {
    id: 'trigger_contact_tag',
    label: 'Contact Tag',
    category: 'Contact',
    icon: 'Tag',
    color: '#f59e0b',
    description: 'Fires when a selected tag is added to or removed from a contact.',
    configSchema: [
      {
        key: 'tags',
        label: 'Tag(s) to watch',
        type: 'tags',
        required: true,
        helpText: 'Select one or more tags. Trigger fires if any of these tags change.',
      },
      {
        key: 'action',
        label: 'Action',
        type: 'select',
        required: true,
        options: [
          { label: 'Tag added', value: 'added' },
          { label: 'Tag removed', value: 'removed' },
          { label: 'Either', value: 'any' },
        ],
        defaultValue: 'added',
      },
    ],
  },
  {
    id: 'trigger_custom_date_reminder',
    label: 'Custom Date Reminder',
    category: 'Contact',
    icon: 'CalendarClock',
    color: '#06b6d4',
    description: 'Fires before, on, or after a chosen custom date field on the contact.',
    configSchema: [
      {
        key: 'date_field',
        label: 'Custom date field',
        type: 'field',
        required: true,
        helpText: 'Select a date-type custom field from your contacts.',
      },
      {
        key: 'offset_days',
        label: 'Days offset',
        type: 'number',
        required: true,
        defaultValue: 0,
        helpText: 'Negative = before the date, 0 = on the date, positive = after.',
        placeholder: '0',
      },
      {
        key: 'fire_time',
        label: 'Fire at time',
        type: 'time',
        required: false,
        defaultValue: '09:00',
      },
    ],
  },
  {
    id: 'trigger_note_added',
    label: 'Note Added',
    category: 'Contact',
    icon: 'StickyNote',
    color: '#8b5cf6',
    description: 'Fires when a new note is added on the contact.',
    configSchema: [
      {
        key: 'added_by',
        label: 'Added by (optional)',
        type: 'user',
        required: false,
        helpText: 'Leave blank to fire for notes from any user.',
      },
    ],
  },
  {
    id: 'trigger_note_changed',
    label: 'Note Changed',
    category: 'Contact',
    icon: 'FilePen',
    color: '#8b5cf6',
    description: 'Fires when an existing contact note is edited.',
    configSchema: [
      {
        key: 'changed_by',
        label: 'Changed by (optional)',
        type: 'user',
        required: false,
        helpText: 'Leave blank to fire for edits from any user.',
      },
    ],
  },
  {
    id: 'trigger_task_added',
    label: 'Task Added',
    category: 'Contact',
    icon: 'CheckSquare',
    color: '#10b981',
    description: 'Fires when a task is created for the contact.',
    configSchema: [
      {
        key: 'assigned_to',
        label: 'Task assigned to (optional)',
        type: 'user',
        required: false,
        helpText: 'Leave blank to fire for tasks assigned to anyone.',
      },
    ],
  },
  {
    id: 'trigger_task_reminder',
    label: 'Task Reminder',
    category: 'Contact',
    icon: 'AlarmClock',
    color: '#f97316',
    description: 'Fires when the task\'s reminder time is reached.',
    configSchema: [
      {
        key: 'task_type',
        label: 'Task type (optional)',
        type: 'select',
        required: false,
        options: [
          { label: 'Any task type', value: 'any' },
          { label: 'Call', value: 'call' },
          { label: 'Email', value: 'email' },
          { label: 'Follow-up', value: 'followup' },
          { label: 'Meeting', value: 'meeting' },
          { label: 'Other', value: 'other' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_task_completed',
    label: 'Task Completed',
    category: 'Contact',
    icon: 'CheckCircle2',
    color: '#22c55e',
    description: 'Fires when a task for the contact is marked completed.',
    configSchema: [
      {
        key: 'completed_by',
        label: 'Completed by (optional)',
        type: 'user',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_contact_engagement_score',
    label: 'Contact Engagement Score',
    category: 'Contact',
    icon: 'Activity',
    color: '#6366f1',
    description: 'Fires when the contact\'s engagement score meets your rule.',
    configSchema: [
      {
        key: 'operator',
        label: 'Condition',
        type: 'select',
        required: true,
        options: [
          { label: 'Greater than', value: 'gt' },
          { label: 'Less than', value: 'lt' },
          { label: 'Equals', value: 'eq' },
          { label: 'Greater than or equal', value: 'gte' },
          { label: 'Less than or equal', value: 'lte' },
        ],
        defaultValue: 'gte',
      },
      {
        key: 'score',
        label: 'Score threshold',
        type: 'number',
        required: true,
        defaultValue: 50,
        placeholder: '50',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 2: EVENTS (22 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const EVENTS_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_inbound_webhook',
    label: 'Inbound Webhook',
    category: 'Events',
    icon: 'Webhook',
    color: '#8b5cf6',
    description: 'Fires when data is received at the workflow\'s unique webhook URL.',
    configSchema: [
      {
        key: 'webhook_url',
        label: 'Your webhook URL',
        type: 'webhook',
        required: false,
        helpText: 'This URL is auto-generated. Send a POST request to it to trigger this workflow.',
      },
      {
        key: 'secret',
        label: 'Webhook secret (optional)',
        type: 'text',
        required: false,
        placeholder: 'Enter secret for signature verification...',
      },
    ],
  },
  {
    id: 'trigger_scheduler',
    label: 'Scheduler',
    category: 'Events',
    icon: 'Clock',
    color: '#64748b',
    description: 'Fires on a time-based schedule without needing a contact.',
    configSchema: [
      {
        key: 'frequency',
        label: 'Frequency',
        type: 'select',
        required: true,
        options: [
          { label: 'Daily', value: 'daily' },
          { label: 'Weekly', value: 'weekly' },
          { label: 'Monthly', value: 'monthly' },
          { label: 'Custom (cron)', value: 'cron' },
        ],
        defaultValue: 'daily',
      },
      {
        key: 'time',
        label: 'Time',
        type: 'time',
        required: true,
        defaultValue: '09:00',
      },
      {
        key: 'day_of_week',
        label: 'Day of week',
        type: 'select',
        required: false,
        options: [
          { label: 'Monday', value: '1' },
          { label: 'Tuesday', value: '2' },
          { label: 'Wednesday', value: '3' },
          { label: 'Thursday', value: '4' },
          { label: 'Friday', value: '5' },
          { label: 'Saturday', value: '6' },
          { label: 'Sunday', value: '0' },
        ],
        dependsOn: { key: 'frequency', value: 'weekly' },
      },
      {
        key: 'cron_expression',
        label: 'Cron expression',
        type: 'text',
        required: false,
        placeholder: '0 9 * * 1',
        helpText: 'Standard cron format: minute hour day month weekday',
        dependsOn: { key: 'frequency', value: 'cron' },
      },
    ],
  },
  {
    id: 'trigger_call_details',
    label: 'Call Details',
    category: 'Events',
    icon: 'Phone',
    color: '#06b6d4',
    description: 'Fires when a call log matches selected details or outcomes.',
    configSchema: [
      {
        key: 'direction',
        label: 'Call direction',
        type: 'select',
        required: false,
        options: [
          { label: 'Any', value: 'any' },
          { label: 'Inbound', value: 'inbound' },
          { label: 'Outbound', value: 'outbound' },
        ],
        defaultValue: 'any',
      },
      {
        key: 'status',
        label: 'Call status',
        type: 'multiselect',
        required: false,
        options: [
          { label: 'Answered', value: 'answered' },
          { label: 'No answer', value: 'no_answer' },
          { label: 'Busy', value: 'busy' },
          { label: 'Voicemail', value: 'voicemail' },
          { label: 'Failed', value: 'failed' },
        ],
      },
      {
        key: 'min_duration_seconds',
        label: 'Minimum duration (seconds)',
        type: 'number',
        required: false,
        placeholder: '0',
        defaultValue: 0,
      },
    ],
  },
  {
    id: 'trigger_email_events',
    label: 'Email Events',
    category: 'Events',
    icon: 'Mail',
    color: '#3b82f6',
    description: 'Fires on email: delivered, opened, clicked, bounced, spam, or unsubscribe.',
    configSchema: [
      {
        key: 'event_type',
        label: 'Email event',
        type: 'multiselect',
        required: true,
        options: [
          { label: 'Delivered', value: 'delivered' },
          { label: 'Opened', value: 'opened' },
          { label: 'Clicked', value: 'clicked' },
          { label: 'Bounced', value: 'bounced' },
          { label: 'Marked as spam', value: 'spam' },
          { label: 'Unsubscribed', value: 'unsubscribed' },
        ],
      },
      {
        key: 'email_template_id',
        label: 'Specific email template (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any email',
      },
    ],
  },
  {
    id: 'trigger_customer_replied',
    label: 'Customer Replied',
    category: 'Events',
    icon: 'MessageSquareReply',
    color: '#10b981',
    description: 'Fires when the contact replies on any connected channel.',
    configSchema: [
      {
        key: 'channels',
        label: 'Channel(s)',
        type: 'multiselect',
        required: false,
        options: [
          { label: 'SMS', value: 'sms' },
          { label: 'Email', value: 'email' },
          { label: 'Facebook Messenger', value: 'facebook' },
          { label: 'Instagram DM', value: 'instagram' },
          { label: 'WhatsApp', value: 'whatsapp' },
          { label: 'Live Chat', value: 'livechat' },
          { label: 'Google Business Messages', value: 'gmb' },
        ],
      },
      {
        key: 'keyword_filter',
        label: 'Keyword filter (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. YES, INTERESTED, STOP',
        helpText: 'Comma-separated keywords. Only fire if reply contains one of these.',
      },
    ],
  },
  {
    id: 'trigger_conversation_ai',
    label: 'Conversation AI Trigger',
    category: 'Events',
    icon: 'Bot',
    color: '#8b5cf6',
    description: 'Fires when a configured Conversation AI event occurs.',
    configSchema: [
      {
        key: 'event',
        label: 'AI event',
        type: 'select',
        required: true,
        options: [
          { label: 'AI could not answer', value: 'unanswered' },
          { label: 'Appointment booked by AI', value: 'appointment_booked' },
          { label: 'Lead qualified by AI', value: 'lead_qualified' },
          { label: 'Handoff requested', value: 'handoff' },
        ],
        defaultValue: 'unanswered',
      },
    ],
  },
  {
    id: 'trigger_custom_trigger',
    label: 'Custom Trigger',
    category: 'Events',
    icon: 'Zap',
    color: '#f59e0b',
    description: 'Fires from a custom event you define for non-standard use cases.',
    configSchema: [
      {
        key: 'event_name',
        label: 'Event name',
        type: 'text',
        required: true,
        placeholder: 'e.g. my_custom_event',
        helpText: 'Use this name when sending the event via the API.',
      },
      {
        key: 'filter_data',
        label: 'Filter by event data (optional, JSON)',
        type: 'json',
        required: false,
        placeholder: '{ "key": "value" }',
      },
    ],
  },
  {
    id: 'trigger_form_submitted',
    label: 'Form Submitted',
    category: 'Events',
    icon: 'FileText',
    color: '#6366f1',
    description: 'Fires when a selected form is submitted.',
    configSchema: [
      {
        key: 'form_id',
        label: 'Form',
        type: 'form',
        required: true,
        helpText: 'Select the form(s) to watch. Leave blank to watch all forms.',
      },
    ],
  },
  {
    id: 'trigger_survey_submitted',
    label: 'Survey Submitted',
    category: 'Events',
    icon: 'ClipboardList',
    color: '#ec4899',
    description: 'Fires when a selected survey is submitted.',
    configSchema: [
      {
        key: 'survey_id',
        label: 'Survey',
        type: 'survey',
        required: true,
      },
    ],
  },
  {
    id: 'trigger_trigger_link_clicked',
    label: 'Trigger Link Clicked',
    category: 'Events',
    icon: 'MousePointerClick',
    color: '#f97316',
    description: 'Fires when the contact clicks a defined trigger link.',
    configSchema: [
      {
        key: 'trigger_link_id',
        label: 'Trigger link',
        type: 'text',
        required: true,
        placeholder: 'Select trigger link...',
      },
    ],
  },
  {
    id: 'trigger_facebook_lead_form',
    label: 'Facebook Lead Form Submitted',
    category: 'Events',
    icon: 'Facebook',
    color: '#1877f2',
    description: 'Fires when a Facebook Lead Ad form submission is received.',
    configSchema: [
      {
        key: 'form_id',
        label: 'Facebook form ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all Facebook lead forms',
      },
      {
        key: 'page_id',
        label: 'Facebook page ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Filter by specific Facebook page',
      },
    ],
  },
  {
    id: 'trigger_tiktok_form_submitted',
    label: 'TikTok Form Submitted',
    category: 'Events',
    icon: 'Music2',
    color: '#000000',
    description: 'Fires when a TikTok lead form is submitted.',
    configSchema: [
      {
        key: 'form_id',
        label: 'TikTok form ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all TikTok lead forms',
      },
    ],
  },
  {
    id: 'trigger_video_tracking',
    label: 'Video Tracking',
    category: 'Events',
    icon: 'PlayCircle',
    color: '#ef4444',
    description: 'Fires when a viewer reaches a chosen percentage of a video.',
    configSchema: [
      {
        key: 'video_id',
        label: 'Video ID or URL',
        type: 'text',
        required: true,
        placeholder: 'Enter video ID or URL...',
      },
      {
        key: 'percentage',
        label: 'Watch percentage reached (%)',
        type: 'select',
        required: true,
        options: [
          { label: '25%', value: '25' },
          { label: '50%', value: '50' },
          { label: '75%', value: '75' },
          { label: '100% (completed)', value: '100' },
        ],
        defaultValue: '100',
      },
    ],
  },
  {
    id: 'trigger_number_validation',
    label: 'Number Validation',
    category: 'Events',
    icon: 'ShieldCheck',
    color: '#06b6d4',
    description: 'Fires based on the phone number validation result.',
    configSchema: [
      {
        key: 'result',
        label: 'Validation result',
        type: 'select',
        required: true,
        options: [
          { label: 'Valid', value: 'valid' },
          { label: 'Invalid', value: 'invalid' },
          { label: 'Landline', value: 'landline' },
          { label: 'Mobile', value: 'mobile' },
          { label: 'Any result', value: 'any' },
        ],
        defaultValue: 'invalid',
      },
    ],
  },
  {
    id: 'trigger_sms_error',
    label: 'Messaging Error – SMS',
    category: 'Events',
    icon: 'MessageSquareX',
    color: '#ef4444',
    description: 'Fires when an outbound SMS returns a specific error.',
    configSchema: [
      {
        key: 'error_codes',
        label: 'Error codes (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. 30003, 30008',
        helpText: 'Comma-separated Twilio/LC error codes. Leave blank for any SMS error.',
      },
    ],
  },
  {
    id: 'trigger_linkedin_lead_form',
    label: 'LinkedIn Lead Form Submitted',
    category: 'Events',
    icon: 'Linkedin',
    color: '#0a66c2',
    description: 'Fires when a LinkedIn Lead Gen form submission is received.',
    configSchema: [
      {
        key: 'form_id',
        label: 'LinkedIn form ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all LinkedIn lead forms',
      },
    ],
  },
  {
    id: 'trigger_page_view',
    label: 'Funnel/Website PageView',
    category: 'Events',
    icon: 'Eye',
    color: '#8b5cf6',
    description: 'Fires when the contact views a specified page/URL or UTM.',
    configSchema: [
      {
        key: 'url',
        label: 'Page URL (partial match)',
        type: 'text',
        required: false,
        placeholder: '/thank-you',
        helpText: 'Enter partial URL path. Leave blank to fire on any page view.',
      },
      {
        key: 'utm_source',
        label: 'UTM source (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. facebook',
      },
      {
        key: 'utm_campaign',
        label: 'UTM campaign (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. summer-promo',
      },
    ],
  },
  {
    id: 'trigger_quiz_submitted',
    label: 'Quiz Submitted',
    category: 'Events',
    icon: 'GraduationCap',
    color: '#f59e0b',
    description: 'Fires when a selected quiz is submitted.',
    configSchema: [
      {
        key: 'quiz_id',
        label: 'Quiz',
        type: 'text',
        required: true,
        placeholder: 'Select quiz...',
      },
      {
        key: 'min_score',
        label: 'Minimum score % (optional)',
        type: 'number',
        required: false,
        placeholder: 'Leave blank to fire for any score',
      },
      {
        key: 'max_score',
        label: 'Maximum score % (optional)',
        type: 'number',
        required: false,
        placeholder: 'Leave blank to fire for any score',
      },
    ],
  },
  {
    id: 'trigger_new_review',
    label: 'New Review Received',
    category: 'Events',
    icon: 'Star',
    color: '#eab308',
    description: 'Fires when a new review arrives in Reviews/Reputation.',
    configSchema: [
      {
        key: 'platform',
        label: 'Platform',
        type: 'select',
        required: false,
        options: [
          { label: 'Any platform', value: 'any' },
          { label: 'Google', value: 'google' },
          { label: 'Facebook', value: 'facebook' },
        ],
        defaultValue: 'any',
      },
      {
        key: 'min_rating',
        label: 'Minimum rating',
        type: 'select',
        required: false,
        options: [
          { label: 'Any rating', value: '0' },
          { label: '1 star or more', value: '1' },
          { label: '2 stars or more', value: '2' },
          { label: '3 stars or more', value: '3' },
          { label: '4 stars or more', value: '4' },
          { label: '5 stars only', value: '5' },
        ],
        defaultValue: '0',
      },
      {
        key: 'max_rating',
        label: 'Maximum rating (for negative review workflows)',
        type: 'select',
        required: false,
        options: [
          { label: 'Any rating', value: '5' },
          { label: '1 star only', value: '1' },
          { label: '2 stars or less', value: '2' },
          { label: '3 stars or less', value: '3' },
        ],
        defaultValue: '5',
      },
    ],
  },
  {
    id: 'trigger_prospect_generated',
    label: 'Prospect Generated',
    category: 'Events',
    icon: 'UserSearch',
    color: '#10b981',
    description: 'Fires when a new prospect record is created.',
    configSchema: [
      {
        key: 'source',
        label: 'Prospect source (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. prospecting-tool',
      },
    ],
  },
  {
    id: 'trigger_click_to_whatsapp',
    label: 'Click To WhatsApp Ads',
    category: 'Events',
    icon: 'MessageCircle',
    color: '#25d366',
    description: 'Fires when an inbound WhatsApp thread starts from a Click-to-WhatsApp ad.',
    configSchema: [
      {
        key: 'ad_id',
        label: 'Ad ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all Click-to-WhatsApp ads',
      },
    ],
  },
  {
    id: 'trigger_external_tracking',
    label: 'External Tracking Event',
    category: 'Events',
    icon: 'RadioTower',
    color: '#6366f1',
    description: 'Fires when a named client-side or server-side tracking event is captured.',
    configSchema: [
      {
        key: 'event_name',
        label: 'Event name',
        type: 'text',
        required: true,
        placeholder: 'e.g. purchase, signup, page_view',
        helpText: 'Match the event name sent by your tracking pixel or API.',
      },
      {
        key: 'source',
        label: 'Source (optional)',
        type: 'select',
        required: false,
        options: [
          { label: 'Any source', value: 'any' },
          { label: 'Pixel / client-side', value: 'pixel' },
          { label: 'Server-side API', value: 'server' },
        ],
        defaultValue: 'any',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 3: APPOINTMENTS (4 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const APPOINTMENT_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_appointment_created',
    label: 'Appointment Created',
    category: 'Appointments',
    icon: 'CalendarPlus',
    color: '#06b6d4',
    description: 'Fires when a new appointment is booked.',
    configSchema: [
      {
        key: 'calendar_id',
        label: 'Calendar (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all calendars',
      },
      {
        key: 'booked_by',
        label: 'Booked by',
        type: 'select',
        required: false,
        options: [
          { label: 'Anyone', value: 'any' },
          { label: 'Contact (self-booked)', value: 'contact' },
          { label: 'Team member', value: 'user' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_appointment_status_changed',
    label: 'Appointment Status Changed',
    category: 'Appointments',
    icon: 'CalendarClock',
    color: '#06b6d4',
    description: 'Fires when an appointment status changes.',
    configSchema: [
      {
        key: 'new_status',
        label: 'New status',
        type: 'multiselect',
        required: true,
        options: [
          { label: 'Confirmed', value: 'confirmed' },
          { label: 'Cancelled', value: 'cancelled' },
          { label: 'Showed', value: 'showed' },
          { label: 'No-show', value: 'noshow' },
          { label: 'Rescheduled', value: 'rescheduled' },
          { label: 'Invalid', value: 'invalid' },
        ],
      },
      {
        key: 'calendar_id',
        label: 'Calendar (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all calendars',
      },
    ],
  },
  {
    id: 'trigger_appointment_reminder',
    label: 'Appointment Reminder',
    category: 'Appointments',
    icon: 'BellRing',
    color: '#06b6d4',
    description: 'Fires at a defined interval before an upcoming appointment.',
    configSchema: [
      {
        key: 'remind_before_amount',
        label: 'Remind before',
        type: 'number',
        required: true,
        defaultValue: 24,
        placeholder: '24',
      },
      {
        key: 'remind_before_unit',
        label: 'Unit',
        type: 'select',
        required: true,
        options: [
          { label: 'Minutes', value: 'minutes' },
          { label: 'Hours', value: 'hours' },
          { label: 'Days', value: 'days' },
        ],
        defaultValue: 'hours',
      },
      {
        key: 'calendar_id',
        label: 'Calendar (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all calendars',
      },
    ],
  },
  {
    id: 'trigger_appointment_cancelled',
    label: 'Appointment Cancelled',
    category: 'Appointments',
    icon: 'CalendarX',
    color: '#ef4444',
    description: 'Fires when an appointment is cancelled.',
    configSchema: [
      {
        key: 'calendar_id',
        label: 'Calendar (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all calendars',
      },
      {
        key: 'cancelled_by',
        label: 'Cancelled by',
        type: 'select',
        required: false,
        options: [
          { label: 'Anyone', value: 'any' },
          { label: 'Contact', value: 'contact' },
          { label: 'Team member', value: 'user' },
        ],
        defaultValue: 'any',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 4: OPPORTUNITIES (5 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const OPPORTUNITY_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_opportunity_created',
    label: 'Opportunity Created',
    category: 'Opportunities',
    icon: 'TrendingUp',
    color: '#10b981',
    description: 'Fires when a new opportunity is created in any pipeline.',
    configSchema: [
      {
        key: 'pipeline_id',
        label: 'Pipeline (optional)',
        type: 'pipeline',
        required: false,
        placeholder: 'Leave blank for all pipelines',
      },
    ],
  },
  {
    id: 'trigger_opportunity_changed',
    label: 'Opportunity Changed',
    category: 'Opportunities',
    icon: 'RefreshCw',
    color: '#10b981',
    description: 'Fires when an opportunity field, stage, or status changes.',
    configSchema: [
      {
        key: 'pipeline_id',
        label: 'Pipeline (optional)',
        type: 'pipeline',
        required: false,
      },
      {
        key: 'field',
        label: 'Field changed (optional)',
        type: 'select',
        required: false,
        options: [
          { label: 'Any field', value: 'any' },
          { label: 'Stage', value: 'stage' },
          { label: 'Status', value: 'status' },
          { label: 'Value', value: 'value' },
          { label: 'Assigned user', value: 'assigned_user' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_opportunity_status_changed',
    label: 'Opportunity Status Changed',
    category: 'Opportunities',
    icon: 'ArrowRightLeft',
    color: '#10b981',
    description: 'Fires when an opportunity status changes to Open, Won, Lost, or Abandoned.',
    configSchema: [
      {
        key: 'new_status',
        label: 'New status',
        type: 'multiselect',
        required: true,
        options: [
          { label: 'Open', value: 'open' },
          { label: 'Won', value: 'won' },
          { label: 'Lost', value: 'lost' },
          { label: 'Abandoned', value: 'abandoned' },
        ],
      },
      {
        key: 'pipeline_id',
        label: 'Pipeline (optional)',
        type: 'pipeline',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_opportunity_stage_changed',
    label: 'Opportunity Stage Changed',
    category: 'Opportunities',
    icon: 'GitBranch',
    color: '#10b981',
    description: 'Fires when an opportunity moves to a different pipeline stage.',
    configSchema: [
      {
        key: 'pipeline_id',
        label: 'Pipeline',
        type: 'pipeline',
        required: true,
      },
      {
        key: 'to_stage_id',
        label: 'To stage (optional)',
        type: 'stage',
        required: false,
        placeholder: 'Leave blank for any stage change',
      },
    ],
  },
  {
    id: 'trigger_opportunity_assigned_to_user',
    label: 'Opportunity Assigned to User',
    category: 'Opportunities',
    icon: 'UserCheck',
    color: '#10b981',
    description: 'Fires when an opportunity is assigned to a specific user.',
    configSchema: [
      {
        key: 'user_id',
        label: 'User (optional)',
        type: 'user',
        required: false,
        helpText: 'Leave blank to fire for any user assignment.',
      },
      {
        key: 'pipeline_id',
        label: 'Pipeline (optional)',
        type: 'pipeline',
        required: false,
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 5: AFFILIATE (4 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const AFFILIATE_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_affiliate_created',
    label: 'Affiliate Created',
    category: 'Affiliate',
    icon: 'Link2',
    color: '#f59e0b',
    description: 'Fires when a new affiliate record is created.',
    configSchema: [
      {
        key: 'campaign_id',
        label: 'Campaign (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all campaigns',
      },
    ],
  },
  {
    id: 'trigger_affiliate_lead_created',
    label: 'Affiliate Lead Created',
    category: 'Affiliate',
    icon: 'UserPlus',
    color: '#f59e0b',
    description: 'Fires when a new lead is attributed to an affiliate.',
    configSchema: [
      {
        key: 'campaign_id',
        label: 'Campaign (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'affiliate_id',
        label: 'Affiliate (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any affiliate',
      },
    ],
  },
  {
    id: 'trigger_affiliate_commission_earned',
    label: 'Affiliate Commission Earned',
    category: 'Affiliate',
    icon: 'DollarSign',
    color: '#22c55e',
    description: 'Fires when a commission is earned by an affiliate.',
    configSchema: [
      {
        key: 'min_commission',
        label: 'Minimum commission amount ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
        placeholder: '0',
      },
      {
        key: 'campaign_id',
        label: 'Campaign (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_affiliate_sale_created',
    label: 'Affiliate Sale Created',
    category: 'Affiliate',
    icon: 'ShoppingBag',
    color: '#f59e0b',
    description: 'Fires when a purchase is attributed to an affiliate.',
    configSchema: [
      {
        key: 'campaign_id',
        label: 'Campaign (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'min_sale_amount',
        label: 'Minimum sale amount ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 6: COURSES (12 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const COURSES_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_course_access_granted',
    label: 'Course Access Granted',
    category: 'Courses',
    icon: 'BookOpen',
    color: '#ec4899',
    description: 'Fires when a contact is granted access to a course.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any course',
      },
    ],
  },
  {
    id: 'trigger_course_access_revoked',
    label: 'Course Access Revoked',
    category: 'Courses',
    icon: 'BookX',
    color: '#ef4444',
    description: 'Fires when a contact\'s access to a course is revoked.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_course_completed',
    label: 'Course Completed',
    category: 'Courses',
    icon: 'GraduationCap',
    color: '#22c55e',
    description: 'Fires when a student completes an entire course.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
        placeholder: 'Select course...',
      },
    ],
  },
  {
    id: 'trigger_lesson_completed',
    label: 'Lesson Completed',
    category: 'Courses',
    icon: 'CheckCircle',
    color: '#10b981',
    description: 'Fires when a student completes a specific lesson.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
        placeholder: 'Select course...',
      },
      {
        key: 'lesson_id',
        label: 'Lesson (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any lesson completion',
      },
    ],
  },
  {
    id: 'trigger_category_completed',
    label: 'Category Completed',
    category: 'Courses',
    icon: 'FolderCheck',
    color: '#ec4899',
    description: 'Fires when a student completes all lessons in a course category/section.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
      },
      {
        key: 'category_id',
        label: 'Category/Section (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any category completion',
      },
    ],
  },
  {
    id: 'trigger_offer_access_granted',
    label: 'Offer Access Granted',
    category: 'Courses',
    icon: 'Unlock',
    color: '#22c55e',
    description: 'Fires when a contact gains access to a course offer.',
    configSchema: [
      {
        key: 'offer_id',
        label: 'Offer (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any offer',
      },
    ],
  },
  {
    id: 'trigger_offer_access_revoked',
    label: 'Offer Access Revoked',
    category: 'Courses',
    icon: 'Lock',
    color: '#ef4444',
    description: 'Fires when a contact\'s access to an offer is revoked.',
    configSchema: [
      {
        key: 'offer_id',
        label: 'Offer (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_course_product_purchased',
    label: 'Course Product Purchased',
    category: 'Courses',
    icon: 'ShoppingBag',
    color: '#22c55e',
    description: 'Fires when a course product or offer is purchased.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Product/Offer (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any course purchase',
      },
    ],
  },
  {
    id: 'trigger_course_user_login',
    label: 'Course User Login',
    category: 'Courses',
    icon: 'LogIn',
    color: '#8b5cf6',
    description: 'Fires when a student logs in to the course portal.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any login',
      },
    ],
  },
  {
    id: 'trigger_course_started',
    label: 'Course Started',
    category: 'Courses',
    icon: 'Play',
    color: '#3b82f6',
    description: 'Fires when a student starts a course for the first time.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
        placeholder: 'Select course...',
      },
    ],
  },
  {
    id: 'trigger_course_not_completed',
    label: 'Course Not Completed',
    category: 'Courses',
    icon: 'BookDashed',
    color: '#f97316',
    description: 'Fires when a student has not completed a course after a set number of days.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
        placeholder: 'Select course...',
      },
      {
        key: 'days_since_enrollment',
        label: 'Days since enrollment',
        type: 'number',
        required: true,
        defaultValue: 7,
        placeholder: '7',
      },
    ],
  },
  {
    id: 'trigger_lesson_not_completed',
    label: 'Lesson Not Completed',
    category: 'Courses',
    icon: 'CircleDashed',
    color: '#f97316',
    description: 'Fires when a student has not completed a lesson after a set number of days.',
    configSchema: [
      {
        key: 'course_id',
        label: 'Course',
        type: 'text',
        required: true,
      },
      {
        key: 'lesson_id',
        label: 'Lesson (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'days_since_last_activity',
        label: 'Days of inactivity',
        type: 'number',
        required: true,
        defaultValue: 3,
        placeholder: '3',
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 7: PAYMENTS (12 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const PAYMENTS_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_payment_received',
    label: 'Payment Received',
    category: 'Payments',
    icon: 'CreditCard',
    color: '#22c55e',
    description: 'Fires when any payment is successfully received.',
    configSchema: [
      {
        key: 'min_amount',
        label: 'Minimum payment amount ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
        placeholder: '0',
      },
      {
        key: 'product_id',
        label: 'Product (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any product',
      },
    ],
  },
  {
    id: 'trigger_order_submitted',
    label: 'Order Form Submitted',
    category: 'Payments',
    icon: 'ShoppingCart',
    color: '#22c55e',
    description: 'Fires when an order form is submitted (regardless of payment status).',
    configSchema: [
      {
        key: 'form_id',
        label: 'Order form (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for all order forms',
      },
      {
        key: 'status',
        label: 'Submission status',
        type: 'select',
        required: false,
        options: [
          { label: 'Any', value: 'any' },
          { label: 'Paid', value: 'paid' },
          { label: 'Pending', value: 'pending' },
          { label: 'Failed', value: 'failed' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_invoice_sent',
    label: 'Invoice Sent',
    category: 'Payments',
    icon: 'Send',
    color: '#3b82f6',
    description: 'Fires when an invoice is sent to a contact.',
    configSchema: [
      {
        key: 'invoice_template_id',
        label: 'Invoice template (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any invoice',
      },
    ],
  },
  {
    id: 'trigger_invoice_partially_paid',
    label: 'Invoice Partially Paid',
    category: 'Payments',
    icon: 'CreditCard',
    color: '#f59e0b',
    description: 'Fires when a partial payment is made on an invoice.',
    configSchema: [
      {
        key: 'min_amount',
        label: 'Minimum partial payment ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
      },
    ],
  },
  {
    id: 'trigger_invoice_fully_paid',
    label: 'Invoice Fully Paid',
    category: 'Payments',
    icon: 'CheckCircle',
    color: '#22c55e',
    description: 'Fires when an invoice is paid in full.',
    configSchema: [
      {
        key: 'invoice_template_id',
        label: 'Invoice template (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_invoice_overdue',
    label: 'Invoice Overdue',
    category: 'Payments',
    icon: 'AlertCircle',
    color: '#ef4444',
    description: 'Fires when an invoice passes its due date unpaid.',
    configSchema: [
      {
        key: 'days_overdue',
        label: 'Days overdue (0 = day it becomes overdue)',
        type: 'number',
        required: false,
        defaultValue: 0,
        placeholder: '0',
      },
    ],
  },
  {
    id: 'trigger_subscription_payment_succeeded',
    label: 'Subscription Payment Succeeded',
    category: 'Payments',
    icon: 'RefreshCw',
    color: '#22c55e',
    description: 'Fires when a recurring subscription payment succeeds.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Subscription product (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for any subscription',
      },
    ],
  },
  {
    id: 'trigger_subscription_payment_failed',
    label: 'Subscription Payment Failed',
    category: 'Payments',
    icon: 'XCircle',
    color: '#ef4444',
    description: 'Fires when a recurring subscription payment fails.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Subscription product (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'retry_number',
        label: 'On retry number (optional)',
        type: 'number',
        required: false,
        placeholder: 'Leave blank for any failed attempt',
        helpText: '1 = first failure, 2 = second retry failure, etc.',
      },
    ],
  },
  {
    id: 'trigger_subscription_cancelled',
    label: 'Subscription Cancelled',
    category: 'Payments',
    icon: 'XCircle',
    color: '#ef4444',
    description: 'Fires when a subscription is cancelled.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Subscription product (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'cancelled_by',
        label: 'Cancelled by',
        type: 'select',
        required: false,
        options: [
          { label: 'Anyone', value: 'any' },
          { label: 'Customer', value: 'customer' },
          { label: 'Team member', value: 'user' },
          { label: 'System', value: 'system' },
        ],
        defaultValue: 'any',
      },
    ],
  },
  {
    id: 'trigger_subscription_renewed',
    label: 'Subscription Renewed',
    category: 'Payments',
    icon: 'RefreshCcw',
    color: '#06b6d4',
    description: 'Fires when a subscription is renewed for another billing cycle.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Subscription product (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_coupon_expired',
    label: 'Coupon Code Expired',
    category: 'Payments',
    icon: 'Calendar',
    color: '#64748b',
    description: 'Fires when a coupon code expires.',
    configSchema: [
      {
        key: 'coupon_id',
        label: 'Coupon (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_coupon_redeemed',
    label: 'Coupon Code Redeemed',
    category: 'Payments',
    icon: 'Gift',
    color: '#22c55e',
    description: 'Fires when a coupon code is redeemed.',
    configSchema: [
      {
        key: 'coupon_id',
        label: 'Coupon (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORY 8: ECOMMERCE (6 triggers)
// ─────────────────────────────────────────────────────────────────────────────

const ECOMMERCE_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_shopify_abandoned_cart',
    label: 'Shopify Abandoned Cart',
    category: 'Ecommerce',
    icon: 'ShoppingCart',
    color: '#95bf47',
    description: 'Fires when a Shopify cart is abandoned. (Deprecating soon)',
    configSchema: [
      {
        key: 'min_cart_value',
        label: 'Minimum cart value ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
      },
      {
        key: 'delay_minutes',
        label: 'Minutes after abandonment',
        type: 'number',
        required: false,
        defaultValue: 30,
        helpText: 'Wait this many minutes before firing.',
      },
    ],
  },
  {
    id: 'trigger_shopify_order_placed',
    label: 'Shopify Order Placed',
    category: 'Ecommerce',
    icon: 'Package',
    color: '#95bf47',
    description: 'Fires when a Shopify order is placed.',
    configSchema: [
      {
        key: 'min_order_value',
        label: 'Minimum order value ($, optional)',
        type: 'number',
        required: false,
        placeholder: '0',
      },
    ],
  },
  {
    id: 'trigger_shopify_order_fulfilled',
    label: 'Shopify Order Fulfilled',
    category: 'Ecommerce',
    icon: 'PackageCheck',
    color: '#95bf47',
    description: 'Fires when a Shopify order is fulfilled. (Deprecating soon)',
    configSchema: [],
  },
  {
    id: 'trigger_order_fulfilled',
    label: 'Order Fulfilled',
    category: 'Ecommerce',
    icon: 'Truck',
    color: '#10b981',
    description: 'Fires when a store order is fulfilled in your current store connection.',
    configSchema: [
      {
        key: 'store_id',
        label: 'Store (optional)',
        type: 'text',
        required: false,
      },
    ],
  },
  {
    id: 'trigger_product_review_submitted',
    label: 'Product Review Submitted',
    category: 'Ecommerce',
    icon: 'Star',
    color: '#eab308',
    description: 'Fires when a product review is submitted.',
    configSchema: [
      {
        key: 'product_id',
        label: 'Product (optional)',
        type: 'text',
        required: false,
      },
      {
        key: 'min_rating',
        label: 'Minimum rating',
        type: 'select',
        required: false,
        options: [
          { label: 'Any', value: '0' },
          { label: '1 star', value: '1' },
          { label: '2 stars', value: '2' },
          { label: '3 stars', value: '3' },
          { label: '4 stars', value: '4' },
          { label: '5 stars', value: '5' },
        ],
        defaultValue: '0',
      },
    ],
  },
  {
    id: 'trigger_abandoned_checkout',
    label: 'Abandoned Checkout',
    category: 'Ecommerce',
    icon: 'ShoppingCartX',
    color: '#ef4444',
    description: 'Fires when a checkout session is abandoned.',
    configSchema: [
      {
        key: 'delay_minutes',
        label: 'Minutes after abandonment',
        type: 'number',
        required: false,
        defaultValue: 30,
      },
      {
        key: 'min_cart_value',
        label: 'Minimum cart value ($)',
        type: 'number',
        required: false,
        defaultValue: 0,
      },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// CATEGORIES 9-14: Remaining triggers
// ─────────────────────────────────────────────────────────────────────────────

const IVR_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_start_ivr',
    label: 'Start IVR Trigger',
    category: 'IVR',
    icon: 'Phone',
    color: '#64748b',
    description: 'Fires when a caller reaches a configured IVR entry or option.',
    configSchema: [
      {
        key: 'ivr_id',
        label: 'IVR flow',
        type: 'text',
        required: true,
        placeholder: 'Select IVR flow...',
      },
      {
        key: 'option',
        label: 'DTMF option pressed (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. 1, 2, * — leave blank for any entry',
      },
    ],
  },
];

const FB_IG_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_facebook_comment',
    label: 'Facebook – Comment(s) On A Post',
    category: 'Facebook/Instagram',
    icon: 'Facebook',
    color: '#1877f2',
    description: 'Fires when comments are added to the selected Facebook post.',
    configSchema: [
      {
        key: 'post_id',
        label: 'Facebook post ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for comments on any post',
      },
      {
        key: 'keyword',
        label: 'Comment contains keyword (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. interested, price, more info',
      },
    ],
  },
  {
    id: 'trigger_instagram_comment',
    label: 'Instagram – Comment(s) On A Post',
    category: 'Facebook/Instagram',
    icon: 'Instagram',
    color: '#e1306c',
    description: 'Fires when comments are added to the selected Instagram post.',
    configSchema: [
      {
        key: 'post_id',
        label: 'Instagram post ID (optional)',
        type: 'text',
        required: false,
        placeholder: 'Leave blank for comments on any post',
      },
      {
        key: 'keyword',
        label: 'Comment contains keyword (optional)',
        type: 'text',
        required: false,
        placeholder: 'e.g. interested, price, DM',
      },
    ],
  },
];

const COMMUNITIES_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_group_access_granted',
    label: 'Group Access Granted',
    category: 'Communities',
    icon: 'Users',
    color: '#a855f7',
    description: 'Fires when a member is granted access to a group.',
    configSchema: [
      { key: 'group_id', label: 'Group (optional)', type: 'text', required: false, placeholder: 'Leave blank for any group' },
    ],
  },
  {
    id: 'trigger_group_access_revoked',
    label: 'Group Access Revoked',
    category: 'Communities',
    icon: 'UserX',
    color: '#ef4444',
    description: 'Fires when a member\'s group access is revoked.',
    configSchema: [
      { key: 'group_id', label: 'Group (optional)', type: 'text', required: false },
    ],
  },
  {
    id: 'trigger_private_channel_access_granted',
    label: 'Private Channel Access Granted',
    category: 'Communities',
    icon: 'Unlock',
    color: '#22c55e',
    description: 'Fires when access to a private channel is granted.',
    configSchema: [
      { key: 'channel_id', label: 'Channel (optional)', type: 'text', required: false },
    ],
  },
  {
    id: 'trigger_private_channel_access_revoked',
    label: 'Private Channel Access Revoked',
    category: 'Communities',
    icon: 'Lock',
    color: '#ef4444',
    description: 'Fires when access to a private channel is revoked.',
    configSchema: [
      { key: 'channel_id', label: 'Channel (optional)', type: 'text', required: false },
    ],
  },
  {
    id: 'trigger_leaderboard_level_changed',
    label: 'Community Leaderboard Level Changed',
    category: 'Communities',
    icon: 'Trophy',
    color: '#eab308',
    description: 'Fires when a member\'s leaderboard level changes.',
    configSchema: [
      {
        key: 'direction',
        label: 'Level direction',
        type: 'select',
        required: false,
        options: [
          { label: 'Any change', value: 'any' },
          { label: 'Level up', value: 'up' },
          { label: 'Level down', value: 'down' },
        ],
        defaultValue: 'up',
      },
      { key: 'level', label: 'Specific level (optional)', type: 'number', required: false, placeholder: 'Leave blank for any level' },
    ],
  },
];

const CERTIFICATES_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_certificate_issued',
    label: 'Certificates Issued',
    category: 'Certificates',
    icon: 'Award',
    color: '#14b8a6',
    description: 'Fires when a course certificate is generated.',
    configSchema: [
      { key: 'course_id', label: 'Course (optional)', type: 'text', required: false },
      { key: 'certificate_template_id', label: 'Certificate template (optional)', type: 'text', required: false },
    ],
  },
];

const COMMUNICATION_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_tiktok_comment',
    label: 'TikTok – Comment(s) On A Video',
    category: 'Communication',
    icon: 'Music2',
    color: '#000000',
    description: 'Fires when comments are added to a selected TikTok video.',
    configSchema: [
      { key: 'video_id', label: 'TikTok video ID (optional)', type: 'text', required: false, placeholder: 'Leave blank for any video' },
      { key: 'keyword', label: 'Comment keyword (optional)', type: 'text', required: false },
    ],
  },
  {
    id: 'trigger_transcript_generated',
    label: 'Transcript Generated',
    category: 'Communication',
    icon: 'FileAudio',
    color: '#f43f5e',
    description: 'Fires when a call or conversation transcript is created.',
    configSchema: [
      {
        key: 'source',
        label: 'Source',
        type: 'select',
        required: false,
        options: [
          { label: 'Any', value: 'any' },
          { label: 'Phone call', value: 'call' },
          { label: 'Conversation', value: 'conversation' },
        ],
        defaultValue: 'any',
      },
    ],
  },
];

const GOOGLE_ADS_TRIGGERS: TriggerDef[] = [
  {
    id: 'trigger_google_lead_form',
    label: 'Google Lead Form Submitted',
    category: 'Google Ads',
    icon: 'Target',
    color: '#eab308',
    description: 'Fires when a Google Ads lead form submission is received.',
    configSchema: [
      { key: 'campaign_id', label: 'Campaign ID (optional)', type: 'text', required: false },
      { key: 'form_id', label: 'Form ID (optional)', type: 'text', required: false },
    ],
  },
];

// ─────────────────────────────────────────────────────────────────────────────
// MASTER REGISTRY — All 89 triggers
// ─────────────────────────────────────────────────────────────────────────────

export const ALL_TRIGGERS: TriggerDef[] = [
  ...CONTACT_TRIGGERS,       // 12
  ...EVENTS_TRIGGERS,        // 22
  ...APPOINTMENT_TRIGGERS,   // 4
  ...OPPORTUNITY_TRIGGERS,   // 5
  ...AFFILIATE_TRIGGERS,     // 4
  ...COURSES_TRIGGERS,       // 12
  ...PAYMENTS_TRIGGERS,      // 12
  ...ECOMMERCE_TRIGGERS,     // 6
  ...IVR_TRIGGERS,           // 1
  ...FB_IG_TRIGGERS,         // 2
  ...COMMUNITIES_TRIGGERS,   // 5
  ...CERTIFICATES_TRIGGERS,  // 1
  ...COMMUNICATION_TRIGGERS, // 2
  ...GOOGLE_ADS_TRIGGERS,    // 1
];
// Total: 89 ✓

export const TRIGGERS_BY_CATEGORY = TRIGGER_CATEGORIES.reduce((acc, cat) => {
  acc[cat] = ALL_TRIGGERS.filter((t) => t.category === cat);
  return acc;
}, {} as Record<TriggerCategory, TriggerDef[]>);

export function getTriggerById(id: string): TriggerDef | undefined {
  return ALL_TRIGGERS.find((t) => t.id === id);
}
