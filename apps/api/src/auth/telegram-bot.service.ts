import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import { AuthProvider } from '@recipe-finder/contracts';
import { PrismaService } from '../prisma/prisma.service.js';

export interface VerifiedTelegramBotUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface PendingTelegramLogin {
  code: string;
  purpose: 'login' | 'link';
  linkUserId?: string;
  status: 'PENDING' | 'APPROVED';
  expiresAt: number;
  telegramUser?: VerifiedTelegramBotUser;
}

export interface TelegramUpdate {
  update_id: number;
  message?: {
    message_id: number;
    text?: string;
    chat?: { id: number };
    from?: {
      id: number;
      is_bot?: boolean;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
  };
  callback_query?: {
    id: string;
    data?: string;
    from: {
      id: number;
      is_bot?: boolean;
      first_name?: string;
      last_name?: string;
      username?: string;
    };
    message?: {
      message_id: number;
      chat?: { id: number };
    };
  };
}

const LOGIN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_PENDING_SESSIONS = 1000;
const START_AUTH_REGEX = /^\/start(?:@[A-Za-z0-9_]+)?\s+auth_([a-f0-9]{32})$/i;
const DELETE_ACCOUNT_REGEX = /^\/delete_account(?:@[A-Za-z0-9_]+)?$/i;
const CALLBACK_CONFIRM_DELETE = 'confirm_delete_account';
const CALLBACK_CANCEL_DELETE = 'cancel_delete_account';

@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name);
  private readonly pendingLogins = new Map<string, PendingTelegramLogin>();

  private cachedBotUsername: string | null = null;
  private isStopped = false;
  private pollingActive = false;
  private pollAbortController: AbortController | null = null;
  private lastUpdateId = 0;

  constructor(private readonly prisma?: PrismaService) {}

  private getBotToken(): string | null {
    const raw = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!raw || raw === 'mock-telegram-bot-token') {
      return null;
    }
    return raw;
  }

  isConfigured(): boolean {
    return Boolean(this.getBotToken());
  }

  async onModuleInit(): Promise<void> {
    if (!this.isConfigured()) {
      this.logger.log(
        'TELEGRAM_BOT_TOKEN is not set to a real bot token — Telegram Bot polling skipped.',
      );
      return;
    }

    // Never open long-lived polling connections during automated test runs
    if (process.env.NODE_ENV === 'test' || process.env.VITEST) {
      return;
    }

    if (process.env.TELEGRAM_USE_WEBHOOK === 'true') {
      this.logger.log('TELEGRAM_USE_WEBHOOK=true — using webhook mode instead of polling.');
      void this.registerBotCommands();
      void this.getBotUsername().catch((err) => {
        this.logger.warn(`Could not fetch Telegram bot info on startup: ${err.message}`);
      });
      return;
    }

    // Start polling in background so API startup is never blocked
    void this.startPolling();
  }

  onModuleDestroy(): void {
    this.isStopped = true;
    this.pollAbortController?.abort();
    this.pollAbortController = null;
  }

  protected async callTelegramApi<T = any>(
    method: string,
    payload?: Record<string, any>,
    signal?: AbortSignal,
  ): Promise<T> {
    const token = this.getBotToken();
    if (!token) {
      throw new ServiceUnavailableException(
        'Telegram bot tokeni sozlanmagan. .env faylida TELEGRAM_BOT_TOKEN ni kiriting.',
      );
    }

    const res = await fetch(`https://api.telegram.org/bot${token}/${method}`, {
      method: payload ? 'POST' : 'GET',
      headers: payload ? { 'Content-Type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
      signal,
    });

    const data = (await res.json().catch(() => null)) as
      | { ok: boolean; result?: T; description?: string }
      | null;

    if (!res.ok || !data?.ok) {
      throw new Error(data?.description || `Telegram API error (${res.status})`);
    }

    return data.result as T;
  }

  private async registerBotCommands(): Promise<void> {
    try {
      await this.callTelegramApi('setMyCommands', {
        commands: [
          { command: 'start', description: 'Saytga kirish yoki ulash' },
          { command: 'delete_account', description: "Ulangan Telegram hisobini o'chirish / uzish" },
        ],
      });
    } catch (err: any) {
      this.logger.warn(`Failed to register Telegram bot commands: ${err?.message}`);
    }
  }

  async getBotUsername(): Promise<string> {
    if (this.cachedBotUsername) {
      return this.cachedBotUsername;
    }

    const envUsername = (process.env.TELEGRAM_BOT_USERNAME || process.env.VITE_TELEGRAM_BOT_USERNAME || '')
      .trim()
      .replace(/^@/, '');

    try {
      const me = await this.callTelegramApi<{ username?: string }>('getMe');
      if (me?.username) {
        this.cachedBotUsername = me.username;
        return me.username;
      }
    } catch (err: any) {
      if (envUsername && envUsername !== 'mock_telegram_bot') {
        this.cachedBotUsername = envUsername;
        return envUsername;
      }
      throw new ServiceUnavailableException(
        `Telegram bot bilan bog'lanib bo'lmadi: ${err?.message || 'Unknown error'}`,
      );
    }

    if (envUsername && envUsername !== 'mock_telegram_bot') {
      this.cachedBotUsername = envUsername;
      return envUsername;
    }

    throw new ServiceUnavailableException('Telegram bot username topilmadi');
  }

  async getBotStatus(): Promise<{ configured: boolean; botUsername: string | null }> {
    if (!this.isConfigured()) {
      return { configured: false, botUsername: null };
    }
    try {
      const botUsername = await this.getBotUsername();
      return { configured: true, botUsername };
    } catch {
      return { configured: true, botUsername: this.cachedBotUsername };
    }
  }

  async createLoginSession(): Promise<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresInSeconds: number;
  }> {
    return this.createSessionInternal('login');
  }

  async createLinkSession(userId: string): Promise<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresInSeconds: number;
  }> {
    return this.createSessionInternal('link', userId);
  }

  private async createSessionInternal(
    purpose: 'login' | 'link',
    linkUserId?: string,
  ): Promise<{
    code: string;
    botUsername: string;
    botUrl: string;
    expiresInSeconds: number;
  }> {
    this.pruneExpired();

    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Telegram bot tokeni sozlanmagan. Iltimos, .env faylida TELEGRAM_BOT_TOKEN ni kiriting.',
      );
    }

    // Ensure polling is running if token was configured at runtime
    if (
      !this.pollingActive &&
      !this.isStopped &&
      process.env.NODE_ENV !== 'test' &&
      !process.env.VITEST &&
      process.env.TELEGRAM_USE_WEBHOOK !== 'true'
    ) {
      void this.startPolling();
    }

    const botUsername = await this.getBotUsername();

    // Prevent unbounded growth under heavy load
    if (this.pendingLogins.size >= MAX_PENDING_SESSIONS) {
      const oldestKey = this.pendingLogins.keys().next().value;
      if (oldestKey) this.pendingLogins.delete(oldestKey);
    }

    const code = crypto.randomBytes(16).toString('hex');
    this.pendingLogins.set(code, {
      code,
      purpose,
      linkUserId,
      status: 'PENDING',
      expiresAt: Date.now() + LOGIN_TTL_MS,
    });

    return {
      code,
      botUsername,
      botUrl: `https://t.me/${botUsername}?start=auth_${code}`,
      expiresInSeconds: Math.floor(LOGIN_TTL_MS / 1000),
    };
  }

  consumeApprovedSession(code: string):
    | { status: 'PENDING' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser } {
    return this.consumeSessionInternal(code, 'login');
  }

  consumeApprovedLinkSession(
    code: string,
    userId: string,
  ):
    | { status: 'PENDING' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser } {
    return this.consumeSessionInternal(code, 'link', userId);
  }

  private consumeSessionInternal(
    code: string,
    expectedPurpose: 'login' | 'link',
    expectedUserId?: string,
  ):
    | { status: 'PENDING' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser } {
    this.pruneExpired();

    const normalized = (code || '').trim().toLowerCase();
    const entry = this.pendingLogins.get(normalized);

    if (
      !entry ||
      entry.expiresAt <= Date.now() ||
      entry.purpose !== expectedPurpose ||
      (expectedPurpose === 'link' && entry.linkUserId !== expectedUserId)
    ) {
      if (entry && entry.expiresAt <= Date.now()) {
        this.pendingLogins.delete(normalized);
      }
      return { status: 'EXPIRED' };
    }

    if (entry.status === 'PENDING') {
      return { status: 'PENDING' };
    }

    if (entry.status === 'APPROVED' && entry.telegramUser) {
      // One-time use: immediately remove after consumption
      this.pendingLogins.delete(normalized);
      return {
        status: 'APPROVED',
        telegramUser: entry.telegramUser,
      };
    }

    this.pendingLogins.delete(normalized);
    return { status: 'EXPIRED' };
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    // 1. Handle inline button callbacks (e.g. /delete_account confirmation)
    if (update?.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
      return;
    }

    const message = update?.message;
    const text = message?.text?.trim();
    const from = message?.from;
    const chatId = message?.chat?.id;

    if (!text || !from || from.is_bot || !chatId) {
      return;
    }

    // 2. Handle /delete_account command
    if (DELETE_ACCOUNT_REGEX.test(text)) {
      await this.handleDeleteAccountCommand(chatId, from.id);
      return;
    }

    // 3. Handle /start auth_<code> deep link (Login or Link)
    const match = text.match(START_AUTH_REGEX);
    if (match) {
      const code = match[1].toLowerCase();
      this.pruneExpired();
      const entry = this.pendingLogins.get(code);

      if (!entry || entry.expiresAt <= Date.now() || entry.status !== 'PENDING') {
        await this.sendMessageSafe(
          chatId,
          '⚠️ Kirish havolasi eskirgan yoki allaqachon ishlatilgan.\n\nIltimos, saytdan qaytadan "Telegram orqali" tugmasini bosing.',
        );
        return;
      }

      entry.status = 'APPROVED';
      entry.telegramUser = {
        id: from.id,
        first_name: from.first_name,
        last_name: from.last_name,
        username: from.username,
      };

      const fullName =
        [from.first_name, from.last_name].filter(Boolean).join(' ') ||
        (from.username ? `@${from.username}` : 'Foydalanuvchi');

      // If linking to an existing profile, warn immediately in Telegram if already linked to another user
      if (entry.purpose === 'link' && this.prisma) {
        const existingIdentity = await this.prisma.authIdentity.findUnique({
          where: {
            provider_providerUserId: {
              provider: AuthProvider.TELEGRAM,
              providerUserId: from.id.toString(),
            },
          },
        });

        if (existingIdentity && existingIdentity.userId !== entry.linkUserId) {
          await this.sendMessageSafe(
            chatId,
            '⚠️ Bu Telegram hisobi allaqachon boshqa profilga ulangan.\n\nOldingi ulangan hisobni o‘chirish (bo‘shatish) uchun shu botga /delete_account buyrug‘ini yuboring, tasdiqlang va so‘ng saytdan qaytadan "Ulash" tugmasini bosing.',
          );
          return;
        }
      }

      const replyText =
        entry.purpose === 'link'
          ? `✅ Telegram hisobingiz profilga muvaffaqiyatli ulandi, ${fullName}!\n\nEndi brauzerga (Profil sahifasiga) qaytishingiz mumkin.`
          : `✅ Kirish tasdiqlandi, ${fullName}!\n\nEndi Recipe Finder saytiga (brauzerga) qaytishingiz mumkin — hisobingiz avtomatik ochiladi.`;

      await this.sendMessageSafe(chatId, replyText);
      return;
    }

    // 4. Plain /start greeting
    if (/^\/start(?:@[A-Za-z0-9_]+)?$/i.test(text)) {
      await this.sendMessageSafe(
        chatId,
        '👋 Salom! Recipe Finder saytiga Telegram orqali kirish uchun saytdagi "Telegram orqali" tugmasini bosing.\n\nAgar Telegram hisobingiz oldin boshqa profilga ulangan bo‘lsa, uni o‘chirish/uzish uchun /delete_account buyrug‘ini yuboring.',
      );
    }
  }

  private async handleDeleteAccountCommand(chatId: number, telegramUserId: number): Promise<void> {
    if (!this.prisma) {
      await this.sendMessageSafe(chatId, "⚠️ Ma'lumotlar bazasiga ulanib bo'lmadi.");
      return;
    }

    const identity = await this.prisma.authIdentity.findUnique({
      where: {
        provider_providerUserId: {
          provider: AuthProvider.TELEGRAM,
          providerUserId: telegramUserId.toString(),
        },
      },
      include: {
        user: {
          include: { identities: true },
        },
      },
    });

    if (!identity) {
      await this.sendMessageSafe(
        chatId,
        'ℹ️ Sizning Telegram hisobingiz hali hech qanday profilga ulanmagan.\n\nSaytda "Telegram orqali" yoki Profil → "Ulash" tugmasidan foydalanishingiz mumkin.',
      );
      return;
    }

    const otherUser = identity.user;
    const isTelegramOnly = otherUser.identities.length <= 1 && !otherUser.passwordHash;

    const warningText = isTelegramOnly
      ? `⚠️ Diqqat!\n\nSizning Telegram hisobingiz «${otherUser.displayName}» profiliga ulangan (boshqa kirish usuli yo'q).\nTasdiqlasangiz, ushbu profil va uning barcha ma'lumotlari butunlay o'chiriladi. Keyin saytdan yangi profilga qaytadan ulashingiz mumkin.`
      : `⚠️ Diqqat!\n\nSizning Telegram hisobingiz «${otherUser.displayName}» profiliga ulangan.\nTasdiqlasangiz, Telegram ulanishi u profildan uziladi (profilning o'zi Email/Google orqali saqlanib qoladi). Keyin boshqa profilga qaytadan ulashingiz mumkin.`;

    const confirmBtnText = isTelegramOnly
      ? "🗑️ Ha, profilni o'chirish"
      : "🔓 Ha, Telegram'ni uzish";

    await this.sendMessageSafe(chatId, warningText, {
      reply_markup: {
        inline_keyboard: [
          [
            { text: confirmBtnText, callback_data: CALLBACK_CONFIRM_DELETE },
            { text: '❌ Bekor qilish', callback_data: CALLBACK_CANCEL_DELETE },
          ],
        ],
      },
    });
  }

  private async handleCallbackQuery(
    query: NonNullable<TelegramUpdate['callback_query']>,
  ): Promise<void> {
    const { id: callbackId, data, from, message } = query;
    const chatId = message?.chat?.id;
    const messageId = message?.message_id;

    if (!from || from.is_bot) return;

    if (data === CALLBACK_CANCEL_DELETE) {
      await this.answerCallbackQuerySafe(callbackId, 'Bekor qilindi');
      if (chatId && messageId) {
        await this.editMessageTextSafe(chatId, messageId, "❌ Bekor qilindi. Hisobingiz o'zgarmadi.");
      }
      return;
    }

    if (data === CALLBACK_CONFIRM_DELETE) {
      if (!this.prisma) {
        await this.answerCallbackQuerySafe(callbackId, 'Server xatoligi');
        return;
      }

      const result = await this.deleteOrUnlinkByTelegramId(from.id);
      await this.answerCallbackQuerySafe(
        callbackId,
        result.deleted ? 'Bajarildi!' : 'Ulangan hisob topilmadi',
      );

      const finalMsg = !result.deleted
        ? 'ℹ️ Ulangan profil topilmadi (allaqachon o‘chirilgan bo‘lishi mumkin).'
        : result.deletedWholeAccount
          ? '✅ Eski Telegram profili butunlay o‘chirildi!\n\nEndi saytga qaytib, Profil → Telegram → "Ulash" tugmasini bosib hisobingizni qaytadan ulashingiz mumkin.'
          : '✅ Telegram ulanishi oldingi profildan uzildi!\n\nEndi saytga qaytib, Profil → Telegram → "Ulash" tugmasini bosib hisobingizni qaytadan ulashingiz mumkin.';

      if (chatId && messageId) {
        await this.editMessageTextSafe(chatId, messageId, finalMsg);
      } else if (chatId) {
        await this.sendMessageSafe(chatId, finalMsg);
      }
    }
  }

  async deleteOrUnlinkByTelegramId(
    telegramUserId: number | string,
  ): Promise<{ deleted: boolean; deletedWholeAccount: boolean }> {
    if (!this.prisma) {
      return { deleted: false, deletedWholeAccount: false };
    }

    const providerUserId = telegramUserId.toString();

    return this.prisma.$transaction(async (tx) => {
      const identity = await tx.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: AuthProvider.TELEGRAM,
            providerUserId,
          },
        },
        include: {
          user: {
            include: { identities: true },
          },
        },
      });

      if (!identity) {
        return { deleted: false, deletedWholeAccount: false };
      }

      const user = identity.user;
      const isTelegramOnly = user.identities.length <= 1 && !user.passwordHash;

      if (isTelegramOnly) {
        await tx.user.delete({ where: { id: user.id } });
        return { deleted: true, deletedWholeAccount: true };
      }

      await tx.authIdentity.delete({ where: { id: identity.id } });
      return { deleted: true, deletedWholeAccount: false };
    });
  }

  private async sendMessageSafe(
    chatId: number,
    text: string,
    extra?: Record<string, any>,
  ): Promise<void> {
    try {
      await this.callTelegramApi('sendMessage', {
        chat_id: chatId,
        text,
        ...extra,
      });
    } catch (err: any) {
      this.logger.warn(`Failed to send Telegram reply to chat ${chatId}: ${err?.message}`);
    }
  }

  private async editMessageTextSafe(
    chatId: number,
    messageId: number,
    text: string,
  ): Promise<void> {
    try {
      await this.callTelegramApi('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text,
      });
    } catch {
      await this.sendMessageSafe(chatId, text);
    }
  }

  private async answerCallbackQuerySafe(callbackQueryId: string, text?: string): Promise<void> {
    try {
      await this.callTelegramApi('answerCallbackQuery', {
        callback_query_id: callbackQueryId,
        text,
      });
    } catch (err: any) {
      this.logger.warn(`Failed to answer callback query: ${err?.message}`);
    }
  }

  private pruneExpired(): void {
    const now = Date.now();
    for (const [key, value] of this.pendingLogins.entries()) {
      if (value.expiresAt <= now) {
        this.pendingLogins.delete(key);
      }
    }
  }

  private async startPolling(): Promise<void> {
    if (this.pollingActive || this.isStopped) return;
    this.pollingActive = true;

    try {
      const username = await this.getBotUsername();
      this.logger.log(`Telegram Bot Auth connected: @${username}`);

      // Register /start and /delete_account commands in Telegram menu
      await this.registerBotCommands();

      // Clear any leftover webhook so getUpdates polling can work cleanly
      await this.callTelegramApi('deleteWebhook', { drop_pending_updates: false }).catch(() => {});

      while (!this.isStopped) {
        this.pollAbortController = new AbortController();
        try {
          const updates = await this.callTelegramApi<TelegramUpdate[]>(
            'getUpdates',
            {
              offset: this.lastUpdateId + 1,
              timeout: 25,
              allowed_updates: ['message', 'callback_query'],
            },
            this.pollAbortController.signal,
          );

          if (Array.isArray(updates)) {
            for (const update of updates) {
              if (typeof update.update_id === 'number' && update.update_id >= this.lastUpdateId) {
                this.lastUpdateId = update.update_id;
              }
              await this.handleUpdate(update);
            }
          }
        } catch (err: any) {
          if (this.isStopped || err?.name === 'AbortError') {
            break;
          }
          this.logger.warn(`Telegram polling error: ${err?.message || 'Unknown error'}`);
          await new Promise((resolve) => setTimeout(resolve, 3000));
        }
      }
    } catch (err: any) {
      this.logger.warn(`Telegram Bot Auth could not start: ${err?.message || 'Unknown error'}`);
    } finally {
      this.pollingActive = false;
      this.pollAbortController = null;
    }
  }
}
