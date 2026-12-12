import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';

export interface VerifiedTelegramBotUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
}

interface PendingTelegramLogin {
  code: string;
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
}

const LOGIN_TTL_MS = 5 * 60 * 1000; // 5 minutes
const MAX_PENDING_SESSIONS = 1000;
const START_AUTH_REGEX = /^\/start(?:@[A-Za-z0-9_]+)?\s+auth_([a-f0-9]{32})$/i;

@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name);
  private readonly pendingLogins = new Map<string, PendingTelegramLogin>();

  private cachedBotUsername: string | null = null;
  private isStopped = false;
  private pollingActive = false;
  private pollAbortController: AbortController | null = null;
  private lastUpdateId = 0;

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
    this.pruneExpired();

    const normalized = (code || '').trim().toLowerCase();
    const entry = this.pendingLogins.get(normalized);

    if (!entry || entry.expiresAt <= Date.now()) {
      this.pendingLogins.delete(normalized);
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
    const message = update?.message;
    const text = message?.text?.trim();
    const from = message?.from;
    const chatId = message?.chat?.id;

    if (!text || !from || from.is_bot || !chatId) {
      return;
    }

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

      await this.sendMessageSafe(
        chatId,
        `✅ Kirish tasdiqlandi, ${fullName}!\n\nEndi Recipe Finder saytiga (brauzerga) qaytishingiz mumkin — hisobingiz avtomatik ochiladi.`,
      );
      return;
    }

    if (/^\/start(?:@[A-Za-z0-9_]+)?$/i.test(text)) {
      await this.sendMessageSafe(
        chatId,
        '👋 Salom! Recipe Finder saytiga Telegram orqali kirish uchun saytdagi "Telegram orqali" tugmasini bosing va berilgan havola orqali botni oching.',
      );
    }
  }

  private async sendMessageSafe(chatId: number, text: string): Promise<void> {
    try {
      await this.callTelegramApi('sendMessage', {
        chat_id: chatId,
        text,
      });
    } catch (err: any) {
      this.logger.warn(`Failed to send Telegram reply to chat ${chatId}: ${err?.message}`);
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
              allowed_updates: ['message'],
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
