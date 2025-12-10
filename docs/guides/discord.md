# Discord API Reference for TypeScript Integration

This document provides a comprehensive reference for integrating with the Discord API using TypeScript.

## Table of Contents

- [Getting Started](#getting-started)
- [API Reference](#api-reference)
- [Authentication](#authentication)
- [Rate Limiting](#rate-limiting)
- [Data Types](#data-types)
- [REST API Endpoints](#rest-api-endpoints)
- [Gateway (WebSocket)](#gateway-websocket)
- [Interactions](#interactions)
- [Permissions](#permissions)
- [Error Handling](#error-handling)

---

## Getting Started

### Base URL

```
https://discord.com/api/v10
```

### TypeScript Types Package

Install the official Discord API types:

```bash
npm install discord-api-types
```

### Import Pattern

```typescript
import {
  type APIUser,
  type APIChannel,
  type APIGuild,
  type APIMessage,
  type RESTPostAPIChannelMessageJSONBody,
  type RESTGetAPIGatewayBotResult
} from 'discord-api-types/v10';
```

### Submodule Imports

```typescript
// Gateway-specific types
import { GatewayVersion } from 'discord-api-types/gateway/v10';

// REST API types
import { RESTPostAPIChannelMessageJSONBody } from 'discord-api-types/rest/v10';

// Payload structures
import { APIUser } from 'discord-api-types/payloads/v10';
```

### Type Naming Conventions

| Prefix | Description | Example |
|--------|-------------|---------|
| `API` | REST or Gateway payloads | `APIUser`, `APIMessage` |
| `Gateway` | Gateway-exclusive data | `GatewayPresenceUpdate` |
| `REST` | REST API-exclusive data | `RESTPostAPIChannelMessageJSONBody` |

REST types follow the pattern: `REST<Method><Type><Body|Query|Result>`

---

## API Reference

### API Versioning

| Version | Status |
|---------|--------|
| 10 | Current/Recommended |
| 9 | Available |
| 8, 7 | Deprecated |
| 6 | Default (legacy) |
| ≤5 | Discontinued (returns 400) |

### Required Headers

```typescript
const headers = {
  'Authorization': 'Bot YOUR_TOKEN',
  'Content-Type': 'application/json',
  'User-Agent': 'DiscordBot (https://your-url.com, 1.0.0)'
};
```

### Snowflake IDs

Discord uses Twitter's Snowflake format (64-bit integers). In TypeScript, always handle as strings:

```typescript
type Snowflake = string;

interface Entity {
  id: Snowflake;
}
```

---

## Authentication

### Bot Token

```typescript
const headers = {
  'Authorization': `Bot ${process.env.DISCORD_BOT_TOKEN}`
};
```

### OAuth2 Bearer Token

```typescript
const headers = {
  'Authorization': `Bearer ${accessToken}`
};
```

### OAuth2 Endpoints

| Endpoint | Purpose |
|----------|---------|
| `https://discord.com/oauth2/authorize` | Authorization URL |
| `https://discord.com/api/oauth2/token` | Token exchange |
| `https://discord.com/api/oauth2/token/revoke` | Token revocation |
| `GET /oauth2/applications/@me` | Bot application info |
| `GET /oauth2/@me` | Current authorization details |

### OAuth2 Scopes

| Scope | Description |
|-------|-------------|
| `identify` | Basic user information |
| `email` | User email access |
| `guilds` | User guild membership |
| `guilds.join` | Add users to guilds |
| `bot` | Bot installation |
| `applications.commands` | Command management |
| `connections` | Linked accounts |
| `webhook.incoming` | Webhook generation |

---

## Rate Limiting

Discord implements rate limiting per RFC 6585. Handle rate limits gracefully:

```typescript
interface RateLimitResponse {
  message: string;
  retry_after: number; // seconds
  global: boolean;
}

async function handleRateLimit(response: Response): Promise<void> {
  if (response.status === 429) {
    const data: RateLimitResponse = await response.json();
    await sleep(data.retry_after * 1000);
  }
}
```

---

## Data Types

### User Object

```typescript
interface User {
  id: Snowflake;
  username: string;                    // 2-32 characters
  discriminator: string;
  global_name: string | null;
  avatar: string | null;
  bot?: boolean;
  system?: boolean;
  mfa_enabled?: boolean;
  banner?: string | null;
  accent_color?: number | null;
  locale?: string;
  verified?: boolean;
  email?: string | null;
  flags?: number;
  premium_type?: PremiumType;
  public_flags?: number;
}

enum PremiumType {
  None = 0,
  NitroClassic = 1,
  Nitro = 2,
  NitroBasic = 3
}

enum UserFlags {
  Staff = 1 << 0,
  Partner = 1 << 1,
  HypeSquad = 1 << 2,
  BugHunterLevel1 = 1 << 3,
  HypeSquadOnlineHouse1 = 1 << 6,
  HypeSquadOnlineHouse2 = 1 << 7,
  HypeSquadOnlineHouse3 = 1 << 8,
  PremiumEarlySupporter = 1 << 9,
  TeamPseudoUser = 1 << 10,
  BugHunterLevel2 = 1 << 14,
  VerifiedBot = 1 << 16,
  VerifiedDeveloper = 1 << 17,
  CertifiedModerator = 1 << 18,
  BotHTTPInteractions = 1 << 19,
  ActiveDeveloper = 1 << 22
}
```

### Channel Object

```typescript
interface Channel {
  id: Snowflake;
  type: ChannelType;
  guild_id?: Snowflake;
  position?: number;
  permission_overwrites?: PermissionOverwrite[];
  name?: string;                       // 1-100 characters
  topic?: string | null;
  nsfw?: boolean;
  last_message_id?: Snowflake | null;
  bitrate?: number;
  user_limit?: number;
  rate_limit_per_user?: number;
  recipients?: User[];
  icon?: string | null;
  owner_id?: Snowflake;
  application_id?: Snowflake;
  managed?: boolean;
  parent_id?: Snowflake | null;
  last_pin_timestamp?: string | null;
  rtc_region?: string | null;
  video_quality_mode?: number;
  message_count?: number;
  member_count?: number;
  thread_metadata?: ThreadMetadata;
  member?: ThreadMember;
  default_auto_archive_duration?: number;
  permissions?: string;
  flags?: number;
  total_message_sent?: number;
}

enum ChannelType {
  GuildText = 0,
  DM = 1,
  GuildVoice = 2,
  GroupDM = 3,
  GuildCategory = 4,
  GuildAnnouncement = 5,
  AnnouncementThread = 10,
  PublicThread = 11,
  PrivateThread = 12,
  GuildStageVoice = 13,
  GuildDirectory = 14,
  GuildForum = 15,
  GuildMedia = 16
}
```

### Guild Object

```typescript
interface Guild {
  id: Snowflake;
  name: string;                        // 2-100 characters
  icon: string | null;
  icon_hash?: string | null;
  splash: string | null;
  discovery_splash: string | null;
  owner?: boolean;
  owner_id: Snowflake;
  permissions?: string;
  region?: string | null;              // deprecated
  afk_channel_id: Snowflake | null;
  afk_timeout: number;
  widget_enabled?: boolean;
  widget_channel_id?: Snowflake | null;
  verification_level: VerificationLevel;
  default_message_notifications: MessageNotificationLevel;
  explicit_content_filter: ExplicitContentFilterLevel;
  roles: Role[];
  emojis: Emoji[];
  features: GuildFeature[];
  mfa_level: MFALevel;
  application_id: Snowflake | null;
  system_channel_id: Snowflake | null;
  system_channel_flags: number;
  rules_channel_id: Snowflake | null;
  max_presences?: number | null;
  max_members?: number;
  vanity_url_code: string | null;
  description: string | null;
  banner: string | null;
  premium_tier: PremiumTier;
  premium_subscription_count?: number;
  preferred_locale: string;
  public_updates_channel_id: Snowflake | null;
  max_video_channel_users?: number;
  max_stage_video_channel_users?: number;
  approximate_member_count?: number;
  approximate_presence_count?: number;
  welcome_screen?: WelcomeScreen;
  nsfw_level: GuildNSFWLevel;
  stickers?: Sticker[];
  premium_progress_bar_enabled: boolean;
  safety_alerts_channel_id: Snowflake | null;
}

enum VerificationLevel {
  None = 0,
  Low = 1,
  Medium = 2,
  High = 3,
  VeryHigh = 4
}

enum PremiumTier {
  None = 0,
  Tier1 = 1,
  Tier2 = 2,
  Tier3 = 3
}
```

### Guild Member Object

```typescript
interface GuildMember {
  user?: User;
  nick?: string | null;
  avatar?: string | null;
  roles: Snowflake[];
  joined_at: string;                   // ISO8601 timestamp
  premium_since?: string | null;
  deaf: boolean;
  mute: boolean;
  flags: number;
  pending?: boolean;
  permissions?: string;
  communication_disabled_until?: string | null;
}

enum GuildMemberFlags {
  DidRejoin = 1 << 0,
  CompletedOnboarding = 1 << 1,
  BypassesVerification = 1 << 2,
  StartedOnboarding = 1 << 3
}
```

### Message Object

```typescript
interface Message {
  id: Snowflake;
  channel_id: Snowflake;
  author: User;
  content: string;                     // max 2000 characters
  timestamp: string;
  edited_timestamp: string | null;
  tts: boolean;
  mention_everyone: boolean;
  mentions: User[];
  mention_roles: Snowflake[];
  mention_channels?: ChannelMention[];
  attachments: Attachment[];
  embeds: Embed[];                     // max 10
  reactions?: Reaction[];
  nonce?: string | number;
  pinned: boolean;
  webhook_id?: Snowflake;
  type: MessageType;
  activity?: MessageActivity;
  application?: Application;
  application_id?: Snowflake;
  message_reference?: MessageReference;
  flags?: number;
  referenced_message?: Message | null;
  interaction?: MessageInteraction;
  thread?: Channel;
  components?: Component[];
  sticker_items?: StickerItem[];
  position?: number;
}

enum MessageType {
  Default = 0,
  RecipientAdd = 1,
  RecipientRemove = 2,
  Call = 3,
  ChannelNameChange = 4,
  ChannelIconChange = 5,
  ChannelPinnedMessage = 6,
  UserJoin = 7,
  GuildBoost = 8,
  GuildBoostTier1 = 9,
  GuildBoostTier2 = 10,
  GuildBoostTier3 = 11,
  ChannelFollowAdd = 12,
  GuildDiscoveryDisqualified = 14,
  GuildDiscoveryRequalified = 15,
  GuildDiscoveryGracePeriodInitialWarning = 16,
  GuildDiscoveryGracePeriodFinalWarning = 17,
  ThreadCreated = 18,
  Reply = 19,
  ChatInputCommand = 20,
  ThreadStarterMessage = 21,
  GuildInviteReminder = 22,
  ContextMenuCommand = 23,
  AutoModerationAction = 24,
  RoleSubscriptionPurchase = 25,
  InteractionPremiumUpsell = 26,
  StageStart = 27,
  StageEnd = 28,
  StageSpeaker = 29,
  StageTopic = 31,
  GuildApplicationPremiumSubscription = 32
}

enum MessageFlags {
  Crossposted = 1 << 0,
  IsCrosspost = 1 << 1,
  SuppressEmbeds = 1 << 2,
  SourceMessageDeleted = 1 << 3,
  Urgent = 1 << 4,
  HasThread = 1 << 5,
  Ephemeral = 1 << 6,
  Loading = 1 << 7,
  FailedToMentionSomeRolesInThread = 1 << 8,
  SuppressNotifications = 1 << 12,
  IsVoiceMessage = 1 << 13
}
```

### Embed Object

```typescript
interface Embed {
  title?: string;                      // max 256 characters
  type?: 'rich' | 'image' | 'video' | 'gifv' | 'article' | 'link';
  description?: string;                // max 4096 characters
  url?: string;
  timestamp?: string;
  color?: number;
  footer?: EmbedFooter;
  image?: EmbedImage;
  thumbnail?: EmbedThumbnail;
  video?: EmbedVideo;
  provider?: EmbedProvider;
  author?: EmbedAuthor;
  fields?: EmbedField[];               // max 25 fields
}

interface EmbedField {
  name: string;                        // max 256 characters
  value: string;                       // max 1024 characters
  inline?: boolean;
}

// Total embed characters (title + description + fields + footer + author) max 6000
```

### Webhook Object

```typescript
interface Webhook {
  id: Snowflake;
  type: WebhookType;
  guild_id?: Snowflake | null;
  channel_id: Snowflake | null;
  user?: User;
  name: string | null;                 // 1-80 characters
  avatar: string | null;
  token?: string;
  application_id: Snowflake | null;
  source_guild?: PartialGuild;
  source_channel?: PartialChannel;
  url?: string;
}

enum WebhookType {
  Incoming = 1,
  ChannelFollower = 2,
  Application = 3
}
```

---

## REST API Endpoints

### Users

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/users/@me` | Get current user |
| GET | `/users/{user.id}` | Get user by ID |
| PATCH | `/users/@me` | Modify current user |
| GET | `/users/@me/guilds` | Get current user guilds |
| GET | `/users/@me/guilds/{guild.id}/member` | Get current user guild member |
| DELETE | `/users/@me/guilds/{guild.id}` | Leave guild |
| POST | `/users/@me/channels` | Create DM channel |
| GET | `/users/@me/connections` | Get user connections |
| GET | `/users/@me/applications/{app.id}/role-connection` | Get role connection |
| PUT | `/users/@me/applications/{app.id}/role-connection` | Update role connection |

### Channels

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/channels/{channel.id}` | Get channel |
| PATCH | `/channels/{channel.id}` | Modify channel |
| DELETE | `/channels/{channel.id}` | Delete channel |
| GET | `/channels/{channel.id}/messages` | Get messages |
| GET | `/channels/{channel.id}/messages/{message.id}` | Get message |
| POST | `/channels/{channel.id}/messages` | Create message |
| PATCH | `/channels/{channel.id}/messages/{message.id}` | Edit message |
| DELETE | `/channels/{channel.id}/messages/{message.id}` | Delete message |
| POST | `/channels/{channel.id}/messages/bulk-delete` | Bulk delete (2-100 messages) |
| PUT | `/channels/{channel.id}/permissions/{overwrite.id}` | Edit permissions |
| DELETE | `/channels/{channel.id}/permissions/{overwrite.id}` | Delete permission |
| GET | `/channels/{channel.id}/invites` | Get invites |
| POST | `/channels/{channel.id}/invites` | Create invite |
| DELETE | `/channels/{channel.id}/invites/{invite.code}` | Delete invite |
| POST | `/channels/{channel.id}/typing` | Trigger typing |
| GET | `/channels/{channel.id}/pins` | Get pinned messages |
| PUT | `/channels/{channel.id}/pins/{message.id}` | Pin message |
| DELETE | `/channels/{channel.id}/pins/{message.id}` | Unpin message |
| GET | `/channels/{channel.id}/webhooks` | Get webhooks |
| POST | `/channels/{channel.id}/webhooks` | Create webhook |

### Messages - Reactions

| Method | Endpoint | Description |
|--------|----------|-------------|
| PUT | `/channels/{channel.id}/messages/{message.id}/reactions/{emoji}/@me` | Add reaction |
| DELETE | `/channels/{channel.id}/messages/{message.id}/reactions/{emoji}/@me` | Remove own reaction |
| DELETE | `/channels/{channel.id}/messages/{message.id}/reactions/{emoji}/{user.id}` | Remove user reaction |
| GET | `/channels/{channel.id}/messages/{message.id}/reactions/{emoji}` | Get reactions |
| DELETE | `/channels/{channel.id}/messages/{message.id}/reactions` | Delete all reactions |
| DELETE | `/channels/{channel.id}/messages/{message.id}/reactions/{emoji}` | Delete emoji reactions |

### Threads

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/channels/{channel.id}/threads` | Create thread |
| POST | `/channels/{channel.id}/messages/{message.id}/threads` | Create thread from message |
| PUT | `/channels/{channel.id}/thread-members/@me` | Join thread |
| DELETE | `/channels/{channel.id}/thread-members/@me` | Leave thread |
| PUT | `/channels/{channel.id}/thread-members/{user.id}` | Add thread member |
| DELETE | `/channels/{channel.id}/thread-members/{user.id}` | Remove thread member |
| GET | `/channels/{channel.id}/thread-members` | List thread members |
| GET | `/channels/{channel.id}/threads/archived/public` | List public archived threads |
| GET | `/channels/{channel.id}/threads/archived/private` | List private archived threads |
| GET | `/channels/{channel.id}/users/@me/threads/archived/private` | List joined private archived |

### Guilds

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/guilds` | Create guild |
| GET | `/guilds/{guild.id}` | Get guild |
| GET | `/guilds/{guild.id}/preview` | Get guild preview |
| PATCH | `/guilds/{guild.id}` | Modify guild |
| DELETE | `/guilds/{guild.id}` | Delete guild |
| GET | `/guilds/{guild.id}/channels` | Get channels |
| POST | `/guilds/{guild.id}/channels` | Create channel |
| PATCH | `/guilds/{guild.id}/channels` | Modify channel positions |
| GET | `/guilds/{guild.id}/threads/active` | List active threads |
| GET | `/guilds/{guild.id}/members/{user.id}` | Get member |
| GET | `/guilds/{guild.id}/members` | List members |
| GET | `/guilds/{guild.id}/members/search` | Search members |
| PUT | `/guilds/{guild.id}/members/{user.id}` | Add member |
| PATCH | `/guilds/{guild.id}/members/{user.id}` | Modify member |
| PATCH | `/guilds/{guild.id}/members/@me` | Modify current member |
| DELETE | `/guilds/{guild.id}/members/{user.id}` | Remove member |
| PUT | `/guilds/{guild.id}/members/{user.id}/roles/{role.id}` | Add member role |
| DELETE | `/guilds/{guild.id}/members/{user.id}/roles/{role.id}` | Remove member role |
| GET | `/guilds/{guild.id}/bans` | Get bans |
| GET | `/guilds/{guild.id}/bans/{user.id}` | Get ban |
| PUT | `/guilds/{guild.id}/bans/{user.id}` | Create ban |
| DELETE | `/guilds/{guild.id}/bans/{user.id}` | Remove ban |
| POST | `/guilds/{guild.id}/bulk-ban` | Bulk ban (up to 200) |
| GET | `/guilds/{guild.id}/roles` | Get roles |
| POST | `/guilds/{guild.id}/roles` | Create role |
| PATCH | `/guilds/{guild.id}/roles` | Modify role positions |
| PATCH | `/guilds/{guild.id}/roles/{role.id}` | Modify role |
| DELETE | `/guilds/{guild.id}/roles/{role.id}` | Delete role |
| GET | `/guilds/{guild.id}/prune` | Get prune count |
| POST | `/guilds/{guild.id}/prune` | Begin prune |
| GET | `/guilds/{guild.id}/invites` | Get invites |
| GET | `/guilds/{guild.id}/integrations` | Get integrations |
| DELETE | `/guilds/{guild.id}/integrations/{integration.id}` | Delete integration |
| GET | `/guilds/{guild.id}/webhooks` | Get webhooks |
| GET | `/guilds/{guild.id}/audit-logs` | Get audit logs |
| GET | `/guilds/{guild.id}/emojis` | Get emojis |
| GET | `/guilds/{guild.id}/emojis/{emoji.id}` | Get emoji |
| POST | `/guilds/{guild.id}/emojis` | Create emoji |
| PATCH | `/guilds/{guild.id}/emojis/{emoji.id}` | Modify emoji |
| DELETE | `/guilds/{guild.id}/emojis/{emoji.id}` | Delete emoji |

### Webhooks

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/channels/{channel.id}/webhooks` | Create webhook |
| GET | `/channels/{channel.id}/webhooks` | Get channel webhooks |
| GET | `/guilds/{guild.id}/webhooks` | Get guild webhooks |
| GET | `/webhooks/{webhook.id}` | Get webhook |
| GET | `/webhooks/{webhook.id}/{webhook.token}` | Get webhook with token |
| PATCH | `/webhooks/{webhook.id}` | Modify webhook |
| PATCH | `/webhooks/{webhook.id}/{webhook.token}` | Modify webhook with token |
| DELETE | `/webhooks/{webhook.id}` | Delete webhook |
| DELETE | `/webhooks/{webhook.id}/{webhook.token}` | Delete webhook with token |
| POST | `/webhooks/{webhook.id}/{webhook.token}` | Execute webhook |
| POST | `/webhooks/{webhook.id}/{webhook.token}/slack` | Execute Slack-compatible |
| POST | `/webhooks/{webhook.id}/{webhook.token}/github` | Execute GitHub-compatible |
| GET | `/webhooks/{webhook.id}/{webhook.token}/messages/{message.id}` | Get webhook message |
| PATCH | `/webhooks/{webhook.id}/{webhook.token}/messages/{message.id}` | Edit webhook message |
| DELETE | `/webhooks/{webhook.id}/{webhook.token}/messages/{message.id}` | Delete webhook message |

### Application Commands

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/applications/{app.id}/commands` | Get global commands |
| POST | `/applications/{app.id}/commands` | Create global command |
| GET | `/applications/{app.id}/commands/{command.id}` | Get global command |
| PATCH | `/applications/{app.id}/commands/{command.id}` | Edit global command |
| DELETE | `/applications/{app.id}/commands/{command.id}` | Delete global command |
| PUT | `/applications/{app.id}/commands` | Bulk overwrite global |
| GET | `/applications/{app.id}/guilds/{guild.id}/commands` | Get guild commands |
| POST | `/applications/{app.id}/guilds/{guild.id}/commands` | Create guild command |
| GET | `/applications/{app.id}/guilds/{guild.id}/commands/{command.id}` | Get guild command |
| PATCH | `/applications/{app.id}/guilds/{guild.id}/commands/{command.id}` | Edit guild command |
| DELETE | `/applications/{app.id}/guilds/{guild.id}/commands/{command.id}` | Delete guild command |
| PUT | `/applications/{app.id}/guilds/{guild.id}/commands` | Bulk overwrite guild |
| GET | `/applications/{app.id}/guilds/{guild.id}/commands/permissions` | Get all permissions |
| GET | `/applications/{app.id}/guilds/{guild.id}/commands/{command.id}/permissions` | Get command permissions |
| PUT | `/applications/{app.id}/guilds/{guild.id}/commands/{command.id}/permissions` | Edit command permissions |

### Gateway

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/gateway` | Get Gateway URL |
| GET | `/gateway/bot` | Get Gateway URL with bot info |

### Voice

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/voice/regions` | List voice regions |

---

## Gateway (WebSocket)

### Connection URL

```typescript
const gatewayUrl = 'wss://gateway.discord.gg/?v=10&encoding=json';
```

### Opcodes

| Code | Name | Direction | Description |
|------|------|-----------|-------------|
| 0 | Dispatch | Receive | Event dispatched |
| 1 | Heartbeat | Both | Connection keepalive |
| 2 | Identify | Send | Initial handshake |
| 3 | Presence Update | Send | Update client status |
| 4 | Voice State Update | Send | Join/leave voice |
| 6 | Resume | Send | Resume session |
| 7 | Reconnect | Receive | Reconnect requested |
| 8 | Request Guild Members | Send | Request offline members |
| 9 | Invalid Session | Receive | Session invalidated |
| 10 | Hello | Receive | Contains heartbeat interval |
| 11 | Heartbeat ACK | Receive | Heartbeat acknowledged |

### Gateway Intents

```typescript
enum GatewayIntents {
  Guilds = 1 << 0,
  GuildMembers = 1 << 1,                    // Privileged
  GuildModeration = 1 << 2,
  GuildEmojisAndStickers = 1 << 3,
  GuildIntegrations = 1 << 4,
  GuildWebhooks = 1 << 5,
  GuildInvites = 1 << 6,
  GuildVoiceStates = 1 << 7,
  GuildPresences = 1 << 8,                  // Privileged
  GuildMessages = 1 << 9,
  GuildMessageReactions = 1 << 10,
  GuildMessageTyping = 1 << 11,
  DirectMessages = 1 << 12,
  DirectMessageReactions = 1 << 13,
  DirectMessageTyping = 1 << 14,
  MessageContent = 1 << 15,                 // Privileged
  GuildScheduledEvents = 1 << 16,
  AutoModerationConfiguration = 1 << 20,
  AutoModerationExecution = 1 << 21
}
```

### Identify Payload

```typescript
interface IdentifyPayload {
  op: 2;
  d: {
    token: string;
    intents: number;
    properties: {
      os: string;
      browser: string;
      device: string;
    };
    compress?: boolean;
    large_threshold?: number;          // 50-250
    shard?: [number, number];          // [shard_id, num_shards]
    presence?: PresenceUpdate;
  };
}
```

### Heartbeat

```typescript
// Send heartbeat every heartbeat_interval ms from Hello event
interface HeartbeatPayload {
  op: 1;
  d: number | null;  // Last sequence number received
}
```

### Common Gateway Events

| Event | Description |
|-------|-------------|
| `READY` | Connection established |
| `RESUMED` | Session resumed |
| `GUILD_CREATE` | Guild available/joined |
| `GUILD_UPDATE` | Guild modified |
| `GUILD_DELETE` | Guild unavailable/left |
| `CHANNEL_CREATE` | Channel created |
| `CHANNEL_UPDATE` | Channel modified |
| `CHANNEL_DELETE` | Channel deleted |
| `MESSAGE_CREATE` | Message received |
| `MESSAGE_UPDATE` | Message edited |
| `MESSAGE_DELETE` | Message deleted |
| `MESSAGE_REACTION_ADD` | Reaction added |
| `MESSAGE_REACTION_REMOVE` | Reaction removed |
| `GUILD_MEMBER_ADD` | Member joined |
| `GUILD_MEMBER_UPDATE` | Member modified |
| `GUILD_MEMBER_REMOVE` | Member left/kicked |
| `PRESENCE_UPDATE` | User presence changed |
| `TYPING_START` | User started typing |
| `VOICE_STATE_UPDATE` | Voice state changed |
| `INTERACTION_CREATE` | Interaction received |

---

## Interactions

### Interaction Types

```typescript
enum InteractionType {
  Ping = 1,
  ApplicationCommand = 2,
  MessageComponent = 3,
  ApplicationCommandAutocomplete = 4,
  ModalSubmit = 5
}
```

### Interaction Response Types

```typescript
enum InteractionResponseType {
  Pong = 1,
  ChannelMessageWithSource = 4,
  DeferredChannelMessageWithSource = 5,
  DeferredUpdateMessage = 6,
  UpdateMessage = 7,
  ApplicationCommandAutocompleteResult = 8,
  Modal = 9,
  LaunchActivity = 12
}
```

### Interaction Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/interactions/{interaction.id}/{interaction.token}/callback` | Respond to interaction |
| GET | `/webhooks/{app.id}/{interaction.token}/messages/@original` | Get original response |
| PATCH | `/webhooks/{app.id}/{interaction.token}/messages/@original` | Edit original response |
| DELETE | `/webhooks/{app.id}/{interaction.token}/messages/@original` | Delete original response |
| POST | `/webhooks/{app.id}/{interaction.token}` | Create followup message |
| GET | `/webhooks/{app.id}/{interaction.token}/messages/{message.id}` | Get followup message |
| PATCH | `/webhooks/{app.id}/{interaction.token}/messages/{message.id}` | Edit followup message |
| DELETE | `/webhooks/{app.id}/{interaction.token}/messages/{message.id}` | Delete followup message |

### Application Command Object

```typescript
interface ApplicationCommand {
  id: Snowflake;
  type?: ApplicationCommandType;
  application_id: Snowflake;
  guild_id?: Snowflake;
  name: string;                        // 1-32 characters
  name_localizations?: Record<string, string>;
  description: string;                 // 1-100 characters
  description_localizations?: Record<string, string>;
  options?: ApplicationCommandOption[];  // max 25
  default_member_permissions: string | null;
  dm_permission?: boolean;
  default_permission?: boolean;        // deprecated
  nsfw?: boolean;
  version: Snowflake;
}

enum ApplicationCommandType {
  ChatInput = 1,
  User = 2,
  Message = 3,
  PrimaryEntryPoint = 4
}

enum ApplicationCommandOptionType {
  SubCommand = 1,
  SubCommandGroup = 2,
  String = 3,
  Integer = 4,
  Boolean = 5,
  User = 6,
  Channel = 7,
  Role = 8,
  Mentionable = 9,
  Number = 10,
  Attachment = 11
}
```

### Interaction Response

```typescript
interface InteractionResponse {
  type: InteractionResponseType;
  data?: InteractionCallbackData;
}

interface InteractionCallbackData {
  tts?: boolean;
  content?: string;
  embeds?: Embed[];
  allowed_mentions?: AllowedMentions;
  flags?: number;
  components?: Component[];
  attachments?: Attachment[];
}
```

---

## Permissions

### Permission Flags

```typescript
enum Permission {
  CreateInstantInvite = 1n << 0n,
  KickMembers = 1n << 1n,
  BanMembers = 1n << 2n,
  Administrator = 1n << 3n,
  ManageChannels = 1n << 4n,
  ManageGuild = 1n << 5n,
  AddReactions = 1n << 6n,
  ViewAuditLog = 1n << 7n,
  PrioritySpeaker = 1n << 8n,
  Stream = 1n << 9n,
  ViewChannel = 1n << 10n,
  SendMessages = 1n << 11n,
  SendTTSMessages = 1n << 12n,
  ManageMessages = 1n << 13n,
  EmbedLinks = 1n << 14n,
  AttachFiles = 1n << 15n,
  ReadMessageHistory = 1n << 16n,
  MentionEveryone = 1n << 17n,
  UseExternalEmojis = 1n << 18n,
  ViewGuildInsights = 1n << 19n,
  Connect = 1n << 20n,
  Speak = 1n << 21n,
  MuteMembers = 1n << 22n,
  DeafenMembers = 1n << 23n,
  MoveMembers = 1n << 24n,
  UseVAD = 1n << 25n,
  ChangeNickname = 1n << 26n,
  ManageNicknames = 1n << 27n,
  ManageRoles = 1n << 28n,
  ManageWebhooks = 1n << 29n,
  ManageGuildExpressions = 1n << 30n,
  UseApplicationCommands = 1n << 31n,
  RequestToSpeak = 1n << 32n,
  ManageEvents = 1n << 33n,
  ManageThreads = 1n << 34n,
  CreatePublicThreads = 1n << 35n,
  CreatePrivateThreads = 1n << 36n,
  UseExternalStickers = 1n << 37n,
  SendMessagesInThreads = 1n << 38n,
  UseEmbeddedActivities = 1n << 39n,
  ModerateMembers = 1n << 40n,
  ViewCreatorMonetizationAnalytics = 1n << 41n,
  UseSoundboard = 1n << 42n,
  CreateGuildExpressions = 1n << 43n,
  CreateEvents = 1n << 44n,
  UseExternalSounds = 1n << 45n,
  SendVoiceMessages = 1n << 46n,
  SendPolls = 1n << 49n,
  UseExternalApps = 1n << 50n
}

// Helper function to check permissions
function hasPermission(permissions: bigint, permission: bigint): boolean {
  return (permissions & permission) === permission;
}

// Helper to compute permissions
function computePermissions(memberRoles: bigint[], rolePermissions: Map<Snowflake, bigint>): bigint {
  let permissions = 0n;
  for (const roleId of memberRoles) {
    const rolePerms = rolePermissions.get(roleId);
    if (rolePerms) permissions |= rolePerms;
  }
  return permissions;
}
```

---

## Error Handling

### HTTP Status Codes

| Code | Description |
|------|-------------|
| 200 | Success |
| 201 | Created |
| 204 | No Content |
| 304 | Not Modified |
| 400 | Bad Request |
| 401 | Unauthorized |
| 403 | Forbidden |
| 404 | Not Found |
| 405 | Method Not Allowed |
| 429 | Rate Limited |
| 500 | Internal Server Error |
| 502 | Gateway Unavailable |

### Error Response Structure

```typescript
interface DiscordError {
  code: number;
  message: string;
  errors?: Record<string, unknown>;
}
```

### Common Error Codes

| Code | Description |
|------|-------------|
| 0 | General error |
| 10001 | Unknown account |
| 10002 | Unknown application |
| 10003 | Unknown channel |
| 10004 | Unknown guild |
| 10006 | Unknown invite |
| 10007 | Unknown member |
| 10008 | Unknown message |
| 10011 | Unknown role |
| 10013 | Unknown user |
| 10014 | Unknown emoji |
| 10015 | Unknown webhook |
| 30001 | Maximum guilds reached |
| 30002 | Maximum friends reached |
| 30003 | Maximum pins reached |
| 30005 | Maximum roles reached |
| 30007 | Maximum webhooks reached |
| 30010 | Maximum reactions reached |
| 30013 | Maximum channels reached |
| 40001 | Unauthorized |
| 40002 | Verify account |
| 50001 | Missing access |
| 50006 | Cannot execute on DM |
| 50007 | Cannot message user |
| 50008 | Cannot send to voice channel |
| 50013 | Missing permissions |
| 50014 | Invalid token |
| 50035 | Invalid form body |

### Gateway Close Codes

| Code | Description | Reconnectable |
|------|-------------|---------------|
| 4000 | Unknown error | Yes |
| 4001 | Unknown opcode | Yes |
| 4002 | Decode error | Yes |
| 4003 | Not authenticated | Yes |
| 4004 | Authentication failed | No |
| 4005 | Already authenticated | Yes |
| 4007 | Invalid seq | Yes |
| 4008 | Rate limited | Yes |
| 4009 | Session timed out | Yes |
| 4010 | Invalid shard | No |
| 4011 | Sharding required | No |
| 4012 | Invalid API version | No |
| 4013 | Invalid intents | No |
| 4014 | Disallowed intents | No |

---

## TypeScript Usage Examples

### Creating a Simple Bot Client

```typescript
import {
  type APIUser,
  type APIMessage,
  type RESTPostAPIChannelMessageJSONBody,
  type RESTPostAPIChannelMessageResult
} from 'discord-api-types/v10';

const API_BASE = 'https://discord.com/api/v10';

class DiscordClient {
  private token: string;

  constructor(token: string) {
    this.token = token;
  }

  private async request<T>(
    method: string,
    endpoint: string,
    body?: unknown
  ): Promise<T> {
    const response = await fetch(`${API_BASE}${endpoint}`, {
      method,
      headers: {
        'Authorization': `Bot ${this.token}`,
        'Content-Type': 'application/json',
        'User-Agent': 'DiscordBot (https://example.com, 1.0.0)'
      },
      body: body ? JSON.stringify(body) : undefined
    });

    if (!response.ok) {
      throw new Error(`Discord API Error: ${response.status}`);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return response.json();
  }

  async getCurrentUser(): Promise<APIUser> {
    return this.request<APIUser>('GET', '/users/@me');
  }

  async sendMessage(
    channelId: string,
    message: RESTPostAPIChannelMessageJSONBody
  ): Promise<RESTPostAPIChannelMessageResult> {
    return this.request<RESTPostAPIChannelMessageResult>(
      'POST',
      `/channels/${channelId}/messages`,
      message
    );
  }
}
```

### Gateway Connection Example

```typescript
import WebSocket from 'ws';

interface GatewayPayload {
  op: number;
  d: unknown;
  s?: number;
  t?: string;
}

class GatewayClient {
  private ws: WebSocket | null = null;
  private heartbeatInterval: NodeJS.Timeout | null = null;
  private sequence: number | null = null;

  connect(token: string, intents: number): void {
    this.ws = new WebSocket('wss://gateway.discord.gg/?v=10&encoding=json');

    this.ws.on('message', (data) => {
      const payload: GatewayPayload = JSON.parse(data.toString());
      this.handlePayload(payload, token, intents);
    });
  }

  private handlePayload(payload: GatewayPayload, token: string, intents: number): void {
    if (payload.s) this.sequence = payload.s;

    switch (payload.op) {
      case 10: // Hello
        const { heartbeat_interval } = payload.d as { heartbeat_interval: number };
        this.startHeartbeat(heartbeat_interval);
        this.identify(token, intents);
        break;
      case 0: // Dispatch
        this.handleEvent(payload.t!, payload.d);
        break;
      case 11: // Heartbeat ACK
        console.log('Heartbeat acknowledged');
        break;
    }
  }

  private startHeartbeat(interval: number): void {
    this.heartbeatInterval = setInterval(() => {
      this.send({ op: 1, d: this.sequence });
    }, interval);
  }

  private identify(token: string, intents: number): void {
    this.send({
      op: 2,
      d: {
        token,
        intents,
        properties: {
          os: 'linux',
          browser: 'my-bot',
          device: 'my-bot'
        }
      }
    });
  }

  private handleEvent(type: string, data: unknown): void {
    console.log(`Event: ${type}`, data);
  }

  private send(payload: GatewayPayload): void {
    this.ws?.send(JSON.stringify(payload));
  }
}
```

---

## Resources

- [Official Discord Developer Portal](https://discord.com/developers/docs)
- [Discord API GitHub Repository](https://github.com/discord/discord-api-docs)
- [discord-api-types Package](https://discord-api-types.dev)
- [Discord.js Guide](https://discordjs.guide)
