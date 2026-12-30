import {
  Injectable,
  Logger,
  OnModuleDestroy,
  OnModuleInit,
  ServiceUnavailableException,
} from '@nestjs/common';
import * as crypto from 'crypto';
import {
  AuthProvider,
  Locale,
  Theme,
  UserStatus,
  getDefaultPresetAvatar,
} from '@recipe-finder/contracts';
import { PrismaService } from '../prisma/prisma.service.js';

export interface VerifiedTelegramBotUser {
  id: number;
  first_name?: string;
  last_name?: string;
  username?: string;
  photo_url?: string;
  phone_number?: string;
}

export type TelegramSessionStatus =
  | 'PENDING'
  | 'AWAITING_PHONE'
  | 'APPROVED'
  | 'CONSUMED'
  | 'EXPIRED';

interface InMemoryTelegramSession {
  id: string;
  sessionCode: string;
  purpose: 'login' | 'link';
  linkUserId?: string;
  status: TelegramSessionStatus;
  telegramChatId?: string;
  telegramUserId?: string;
  telegramUser?: VerifiedTelegramBotUser;
  phoneNumber?: string;
  otpCode?: string;
  magicTokenHash?: string;
  quickLoginApproved?: boolean;
  expiresAt: number;
  consumedAt?: number;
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
    contact?: {
      phone_number: string;
      first_name?: string;
      last_name?: string;
      user_id?: number;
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
const PLAIN_START_REGEX = /^\/start(?:@[A-Za-z0-9_]+)?$/i;
const DELETE_ACCOUNT_REGEX = /^\/delete_account(?:@[A-Za-z0-9_]+)?$/i;
const CALLBACK_CONFIRM_DELETE = 'confirm_delete_account';
const CALLBACK_CANCEL_DELETE = 'cancel_delete_account';
const CALLBACK_QUICK_LOGIN_PREFIX = 'quick_login:';

export function normalizePhoneNumber(raw: string): string {
  const digits = (raw || '').replace(/[^\d]/g, '');
  if (!digits) return '';
  return `+${digits}`;
}

export function maskPhoneNumber(phone?: string | null): string | undefined {
  if (!phone) return undefined;
  const cleaned = normalizePhoneNumber(phone);
  if (cleaned.length < 7) return cleaned;
  return `${cleaned.slice(0, 4)} ••• •• ${cleaned.slice(-2)}`;
}

function hashToken(raw: string): string {
  return crypto.createHash('sha256').update(raw).digest('hex');
}

@Injectable()
export class TelegramBotService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(TelegramBotService.name);
  private readonly memorySessions = new Map<string, InMemoryTelegramSession>();

  private cachedBotUsername: string | null = null;
  private isStopped = false;
  private pollingActive = false;
  private pollAbortController: AbortController | null = null;
  private lastUpdateId = 0;

  constructor(private readonly prisma?: PrismaService) {}

  private hasDbSessionStore(): boolean {
    return Boolean(this.prisma && (this.prisma as any).telegramAuthSession);
  }

  private getBotToken(): string | null {
    const raw = (process.env.TELEGRAM_BOT_TOKEN || '').trim();
    if (!raw || raw === 'mock-telegram-bot-token') {
      return null;
    }
    return raw;
  }

  private getWebBaseUrl(): string {
    const raw = (process.env.WEB_URL || 'http://localhost:3000').trim().replace(/\/+$/, '');
    return raw || 'http://localhost:3000';
  }

  private isLocalWebUrl(): boolean {
    try {
      const parsed = new URL(this.getWebBaseUrl());
      const host = parsed.hostname.toLowerCase();
      return host === 'localhost' || host === '127.0.0.1' || host === '::1' || host === '[::1]';
    } catch {
      return true;
    }
  }

  private buildMagicButtonUrl(rawMagicToken: string): string {
    const webBase = this.getWebBaseUrl();
    const directUrl = `${webBase}/auth/telegram/magic?token=${rawMagicToken}`;

    if (!this.isLocalWebUrl()) {
      return directUrl;
    }

    try {
      const apiBase = (
        process.env.API_URL || `http://localhost:${process.env.PORT || 4000}`
      ).trim();
      const parsedApi = new URL(apiBase);
      const apiPort = parsedApi.port || (parsedApi.protocol === 'https:' ? '443' : '80');
      return `http://localtest.me:${apiPort}/api/v1/auth/telegram/magic?token=${rawMagicToken}`;
    } catch {
      return directUrl;
    }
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
          { command: 'start', description: 'Nutri saytiga kirish (telefon raqam va kod olish)' },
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

    const envUsername = (
      process.env.TELEGRAM_BOT_USERNAME ||
      process.env.VITE_TELEGRAM_BOT_USERNAME ||
      ''
    )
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
    await this.pruneExpired();

    if (!this.isConfigured()) {
      throw new ServiceUnavailableException(
        'Telegram bot tokeni sozlanmagan. Iltimos, .env faylida TELEGRAM_BOT_TOKEN ni kiriting.',
      );
    }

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
    const code = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + LOGIN_TTL_MS);

    if (this.hasDbSessionStore()) {
      await this.prisma!.telegramAuthSession.create({
        data: {
          sessionCode: code,
          purpose,
          linkUserId: linkUserId || null,
          status: 'PENDING',
          expiresAt,
        },
      });
    } else {
      if (this.memorySessions.size >= MAX_PENDING_SESSIONS) {
        const oldestKey = this.memorySessions.keys().next().value;
        if (oldestKey) this.memorySessions.delete(oldestKey);
      }
      this.memorySessions.set(code, {
        id: crypto.randomUUID(),
        sessionCode: code,
        purpose,
        linkUserId,
        status: 'PENDING',
        expiresAt: expiresAt.getTime(),
      });
    }

    return {
      code,
      botUsername,
      botUrl: `https://t.me/${botUsername}?start=auth_${code}`,
      expiresInSeconds: Math.floor(LOGIN_TTL_MS / 1000),
    };
  }

  /**
   * Non-consuming status check for the web login modal so polling NEVER invalidates
   * the user's 6-digit code or one-time magic link before they use it.
   */
  async getLoginSessionStatus(sessionCode: string): Promise<{
    status: TelegramSessionStatus;
    phoneNumberMasked?: string;
    quickLoginApproved?: boolean;
  }> {
    await this.pruneExpired();
    const normalized = (sessionCode || '').trim().toLowerCase();
    if (!normalized) {
      return { status: 'EXPIRED' };
    }

    if (this.hasDbSessionStore()) {
      const entry = await this.prisma!.telegramAuthSession.findUnique({
        where: { sessionCode: normalized },
      });

      if (!entry || entry.purpose !== 'login') {
        return { status: 'EXPIRED' };
      }
      if (entry.status === 'CONSUMED' || entry.consumedAt) {
        return { status: 'CONSUMED' };
      }
      if (entry.expiresAt.getTime() <= Date.now()) {
        return { status: 'EXPIRED' };
      }

      const rawData = entry.telegramData as Record<string, any> | null;
      return {
        status: entry.status as TelegramSessionStatus,
        phoneNumberMasked: maskPhoneNumber(entry.phoneNumber),
        quickLoginApproved: Boolean(rawData?.quickLoginApproved),
      };
    }

    const mem = this.memorySessions.get(normalized);
    if (!mem || mem.purpose !== 'login') {
      return { status: 'EXPIRED' };
    }
    if (mem.status === 'CONSUMED' || mem.consumedAt) {
      return { status: 'CONSUMED' };
    }
    if (mem.expiresAt <= Date.now()) {
      this.memorySessions.delete(normalized);
      return { status: 'EXPIRED' };
    }
    return {
      status: mem.status,
      phoneNumberMasked: maskPhoneNumber(mem.phoneNumber),
      quickLoginApproved: Boolean(mem.quickLoginApproved),
    };
  }

  /**
   * One-time verification using the 6-digit OTP code sent by the Telegram bot.
   */
  async consumeByOtpCode(
    otpCode: string,
    sessionCode?: string,
  ): Promise<
    | { status: 'INVALID' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser }
  > {
    await this.pruneExpired();
    const cleanOtp = (otpCode || '').replace(/\D/g, '');
    if (!/^\d{6}$/.test(cleanOtp)) {
      return { status: 'INVALID' };
    }

    const normalizedSession = sessionCode ? sessionCode.trim().toLowerCase() : undefined;
    const now = new Date();

    if (this.hasDbSessionStore()) {
      const whereBase: any = {
        otpCode: cleanOtp,
        purpose: 'login',
        status: 'APPROVED',
        consumedAt: null,
        expiresAt: { gt: now },
      };

      // Prefer matching the caller's sessionCode if provided, otherwise fall back to any matching active OTP
      let candidate = normalizedSession
        ? await this.prisma!.telegramAuthSession.findFirst({
            where: { ...whereBase, sessionCode: normalizedSession },
            orderBy: { updatedAt: 'desc' },
          })
        : null;

      if (!candidate) {
        candidate = await this.prisma!.telegramAuthSession.findFirst({
          where: whereBase,
          orderBy: { updatedAt: 'desc' },
        });
      }

      if (!candidate || !candidate.telegramData) {
        return { status: 'INVALID' };
      }

      // Atomic one-time consumption
      const updated = await this.prisma!.telegramAuthSession.updateMany({
        where: {
          id: candidate.id,
          status: 'APPROVED',
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          status: 'CONSUMED',
          consumedAt: now,
        },
      });

      if (updated.count !== 1) {
        return { status: 'EXPIRED' };
      }

      const rawUser = candidate.telegramData as unknown as VerifiedTelegramBotUser;
      return {
        status: 'APPROVED',
        telegramUser: {
          ...rawUser,
          phone_number: candidate.phoneNumber || rawUser.phone_number,
        },
      };
    }

    // In-memory fallback
    let match: InMemoryTelegramSession | undefined;
    if (normalizedSession) {
      const candidate = this.memorySessions.get(normalizedSession);
      if (
        candidate &&
        candidate.purpose === 'login' &&
        candidate.status === 'APPROVED' &&
        !candidate.consumedAt &&
        candidate.otpCode === cleanOtp &&
        candidate.expiresAt > Date.now()
      ) {
        match = candidate;
      }
    }

    if (!match) {
      for (const entry of this.memorySessions.values()) {
        if (
          entry.purpose === 'login' &&
          entry.status === 'APPROVED' &&
          !entry.consumedAt &&
          entry.otpCode === cleanOtp &&
          entry.expiresAt > Date.now()
        ) {
          match = entry;
          break;
        }
      }
    }

    if (!match || !match.telegramUser) {
      return { status: 'INVALID' };
    }

    match.status = 'CONSUMED';
    match.consumedAt = Date.now();
    return {
      status: 'APPROVED',
      telegramUser: {
        ...match.telegramUser,
        phone_number: match.phoneNumber || match.telegramUser.phone_number,
      },
    };
  }

  /**
   * One-time verification using the magic login link token sent by the Telegram bot.
   */
  async consumeByMagicToken(
    rawToken: string,
  ): Promise<
    | { status: 'INVALID' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser }
  > {
    await this.pruneExpired();
    const cleaned = (rawToken || '').trim();
    if (!/^[a-f0-9]{32,128}$/i.test(cleaned)) {
      return { status: 'INVALID' };
    }

    const tokenHash = hashToken(cleaned);
    const now = new Date();

    if (this.hasDbSessionStore()) {
      const candidate = await this.prisma!.telegramAuthSession.findUnique({
        where: { magicTokenHash: tokenHash },
      });

      if (!candidate || candidate.purpose !== 'login') {
        return { status: 'INVALID' };
      }

      if (candidate.status !== 'APPROVED' || candidate.consumedAt || candidate.expiresAt <= now) {
        return { status: 'EXPIRED' };
      }

      const updated = await this.prisma!.telegramAuthSession.updateMany({
        where: {
          id: candidate.id,
          status: 'APPROVED',
          consumedAt: null,
          expiresAt: { gt: now },
        },
        data: {
          status: 'CONSUMED',
          consumedAt: now,
        },
      });

      if (updated.count !== 1 || !candidate.telegramData) {
        return { status: 'EXPIRED' };
      }

      const rawUser = candidate.telegramData as unknown as VerifiedTelegramBotUser;
      return {
        status: 'APPROVED',
        telegramUser: {
          ...rawUser,
          phone_number: candidate.phoneNumber || rawUser.phone_number,
        },
      };
    }

    // In-memory fallback
    let match: InMemoryTelegramSession | undefined;
    for (const entry of this.memorySessions.values()) {
      if (entry.magicTokenHash === tokenHash && entry.purpose === 'login') {
        match = entry;
        break;
      }
    }

    if (!match) {
      return { status: 'INVALID' };
    }
    if (
      match.status !== 'APPROVED' ||
      match.consumedAt ||
      match.expiresAt <= Date.now() ||
      !match.telegramUser
    ) {
      return { status: 'EXPIRED' };
    }

    match.status = 'CONSUMED';
    match.consumedAt = Date.now();
    return {
      status: 'APPROVED',
      telegramUser: {
        ...match.telegramUser,
        phone_number: match.phoneNumber || match.telegramUser.phone_number,
      },
    };
  }

  async consumeApprovedSession(code: string): Promise<
    | { status: 'PENDING' | 'AWAITING_PHONE' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser }
  > {
    return this.consumeSessionInternal(code, 'login');
  }

  async consumeApprovedLinkSession(
    code: string,
    userId: string,
  ): Promise<
    | { status: 'PENDING' | 'AWAITING_PHONE' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser }
  > {
    return this.consumeSessionInternal(code, 'link', userId);
  }

  private async consumeSessionInternal(
    code: string,
    expectedPurpose: 'login' | 'link',
    expectedUserId?: string,
  ): Promise<
    | { status: 'PENDING' | 'AWAITING_PHONE' }
    | { status: 'EXPIRED' }
    | { status: 'APPROVED'; telegramUser: VerifiedTelegramBotUser }
  > {
    await this.pruneExpired();
    const normalized = (code || '').trim().toLowerCase();
    const now = new Date();

    if (this.hasDbSessionStore()) {
      const entry = await this.prisma!.telegramAuthSession.findUnique({
        where: { sessionCode: normalized },
      });

      if (
        !entry ||
        entry.expiresAt <= now ||
        entry.purpose !== expectedPurpose ||
        (expectedPurpose === 'link' && entry.linkUserId !== expectedUserId)
      ) {
        return { status: 'EXPIRED' };
      }

      if (entry.status === 'PENDING' || entry.status === 'AWAITING_PHONE') {
        return { status: entry.status };
      }

      if (entry.status === 'APPROVED' && !entry.consumedAt && entry.telegramData) {
        const updated = await this.prisma!.telegramAuthSession.updateMany({
          where: {
            id: entry.id,
            status: 'APPROVED',
            consumedAt: null,
          },
          data: {
            status: 'CONSUMED',
            consumedAt: now,
          },
        });
        if (updated.count !== 1) {
          return { status: 'EXPIRED' };
        }
        const rawUser = entry.telegramData as unknown as VerifiedTelegramBotUser;
        return {
          status: 'APPROVED',
          telegramUser: {
            ...rawUser,
            phone_number: entry.phoneNumber || rawUser.phone_number,
          },
        };
      }

      return { status: 'EXPIRED' };
    }

    const entry = this.memorySessions.get(normalized);
    if (
      !entry ||
      entry.expiresAt <= Date.now() ||
      entry.purpose !== expectedPurpose ||
      (expectedPurpose === 'link' && entry.linkUserId !== expectedUserId)
    ) {
      if (entry && entry.expiresAt <= Date.now()) {
        this.memorySessions.delete(normalized);
      }
      return { status: 'EXPIRED' };
    }

    if (entry.status === 'PENDING' || entry.status === 'AWAITING_PHONE') {
      return { status: entry.status };
    }

    if (entry.status === 'APPROVED' && !entry.consumedAt && entry.telegramUser) {
      entry.status = 'CONSUMED';
      entry.consumedAt = Date.now();
      return {
        status: 'APPROVED',
        telegramUser: {
          ...entry.telegramUser,
          phone_number: entry.phoneNumber || entry.telegramUser.phone_number,
        },
      };
    }

    return { status: 'EXPIRED' };
  }

  async handleUpdate(update: TelegramUpdate): Promise<void> {
    // 1. Handle inline button callbacks (e.g. /delete_account confirmation)
    if (update?.callback_query) {
      await this.handleCallbackQuery(update.callback_query);
      return;
    }

    const message = update?.message;
    const from = message?.from;
    const chatId = message?.chat?.id;

    if (!message || !from || from.is_bot || !chatId) {
      return;
    }

    // 2. Handle shared phone number contact from Telegram's request_contact button
    if (message.contact) {
      await this.handleContactMessage(chatId, from, message.contact);
      return;
    }

    const text = message.text?.trim();
    if (!text) {
      return;
    }

    // 3. Handle /delete_account command
    if (DELETE_ACCOUNT_REGEX.test(text)) {
      await this.handleDeleteAccountCommand(chatId, from.id);
      return;
    }

    // 4. Handle /start auth_<code> deep link (Login or Link)
    const match = text.match(START_AUTH_REGEX);
    if (match) {
      await this.handleStartWithAuthCode(chatId, from, match[1].toLowerCase());
      return;
    }

    // 5. Handle plain /start (direct bot launch -> also starts phone-number login flow)
    if (PLAIN_START_REGEX.test(text)) {
      await this.handlePlainStart(chatId, from);
    }
  }

  private async handleStartWithAuthCode(
    chatId: number,
    from: NonNullable<NonNullable<TelegramUpdate['message']>['from']>,
    code: string,
  ): Promise<void> {
    await this.pruneExpired();

    const fullName =
      [from.first_name, from.last_name].filter(Boolean).join(' ') ||
      (from.username ? `@${from.username}` : 'Foydalanuvchi');

    const telegramUser: VerifiedTelegramBotUser = {
      id: from.id,
      first_name: from.first_name,
      last_name: from.last_name,
      username: from.username,
    };

    if (this.hasDbSessionStore()) {
      const entry = await this.prisma!.telegramAuthSession.findUnique({
        where: { sessionCode: code },
      });

      if (
        !entry ||
        entry.expiresAt.getTime() <= Date.now() ||
        (entry.status !== 'PENDING' && entry.status !== 'AWAITING_PHONE')
      ) {
        await this.sendMessageSafe(
          chatId,
          '⚠️ Kirish havolasi eskirgan yoki allaqachon ishlatilgan.\n\nIltimos, Nutri saytidan qaytadan "Telegram orqali kirish" tugmasini bosing yoki /start yuboring.',
        );
        return;
      }

      if (entry.purpose === 'link') {
        await this.handleLinkApproval(chatId, from, entry.linkUserId || undefined, code, telegramUser, fullName);
        return;
      }

      // If this Telegram user already verified and saved a phone number in DB, issue a fresh code + 1-click link directly
      const existingPhone = await this.findSavedPhoneForTelegramUser(from.id);
      if (existingPhone) {
        await this.issueCredentialsForSession(chatId, { ...telegramUser, phone_number: existingPhone }, existingPhone, entry.id);
        return;
      }

      await this.prisma!.telegramAuthSession.update({
        where: { id: entry.id },
        data: {
          status: 'AWAITING_PHONE',
          telegramChatId: chatId.toString(),
          telegramUserId: from.id.toString(),
          telegramData: telegramUser as any,
          expiresAt: new Date(Date.now() + LOGIN_TTL_MS),
        },
      });
    } else {
      const entry = this.memorySessions.get(code);
      if (
        !entry ||
        entry.expiresAt <= Date.now() ||
        (entry.status !== 'PENDING' && entry.status !== 'AWAITING_PHONE')
      ) {
        await this.sendMessageSafe(
          chatId,
          '⚠️ Kirish havolasi eskirgan yoki allaqachon ishlatilgan.\n\nIltimos, Nutri saytidan qaytadan "Telegram orqali kirish" tugmasini bosing.',
        );
        return;
      }

      if (entry.purpose === 'link') {
        entry.status = 'APPROVED';
        entry.telegramUser = telegramUser;
        await this.sendMessageSafe(
          chatId,
          `✅ Telegram hisobingiz profilga muvaffaqiyatli ulandi, ${fullName}!\n\nEndi brauzerga (Profil sahifasiga) qaytishingiz mumkin.`,
        );
        return;
      }

      entry.status = 'AWAITING_PHONE';
      entry.telegramChatId = chatId.toString();
      entry.telegramUserId = from.id.toString();
      entry.telegramUser = telegramUser;
      entry.expiresAt = Date.now() + LOGIN_TTL_MS;
    }

    await this.requestPhoneNumberKeyboard(chatId, fullName);
  }

  private async handleLinkApproval(
    chatId: number,
    from: NonNullable<NonNullable<TelegramUpdate['message']>['from']>,
    linkUserId: string | undefined,
    code: string,
    telegramUser: VerifiedTelegramBotUser,
    fullName: string,
  ): Promise<void> {
    if (this.prisma) {
      const existingIdentity = await this.prisma.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: AuthProvider.TELEGRAM,
            providerUserId: from.id.toString(),
          },
        },
      });

      if (existingIdentity && existingIdentity.userId !== linkUserId) {
        await this.sendMessageSafe(
          chatId,
          '⚠️ Bu Telegram hisobi allaqachon boshqa profilga ulangan.\n\nOldingi ulangan hisobni o‘chirish (bo‘shatish) uchun shu botga /delete_account buyrug‘ini yuboring, tasdiqlang va so‘ng saytdan qaytadan "Ulash" tugmasini bosing.',
        );
        return;
      }
    }

    if (this.hasDbSessionStore()) {
      await this.prisma!.telegramAuthSession.update({
        where: { sessionCode: code },
        data: {
          status: 'APPROVED',
          telegramChatId: chatId.toString(),
          telegramUserId: from.id.toString(),
          telegramData: telegramUser as any,
        },
      });
    }

    await this.sendMessageSafe(
      chatId,
      `✅ Telegram hisobingiz profilga muvaffaqiyatli ulandi, ${fullName}!\n\nEndi brauzerga (Profil sahifasiga) qaytishingiz mumkin.`,
    );
  }

  private async handlePlainStart(
    chatId: number,
    from: NonNullable<NonNullable<TelegramUpdate['message']>['from']>,
  ): Promise<void> {
    await this.pruneExpired();

    const fullName =
      [from.first_name, from.last_name].filter(Boolean).join(' ') ||
      (from.username ? `@${from.username}` : 'Foydalanuvchi');

    const telegramUser: VerifiedTelegramBotUser = {
      id: from.id,
      first_name: from.first_name,
      last_name: from.last_name,
      username: from.username,
    };

    const code = crypto.randomBytes(16).toString('hex');
    const expiresAt = new Date(Date.now() + LOGIN_TTL_MS);

    if (this.hasDbSessionStore()) {
      const existingPhone = await this.findSavedPhoneForTelegramUser(from.id);
      if (existingPhone) {
        const created = await this.prisma!.telegramAuthSession.create({
          data: {
            sessionCode: code,
            purpose: 'login',
            status: 'AWAITING_PHONE',
            telegramChatId: chatId.toString(),
            telegramUserId: from.id.toString(),
            telegramData: telegramUser as any,
            expiresAt,
          },
        });
        await this.issueCredentialsForSession(
          chatId,
          { ...telegramUser, phone_number: existingPhone },
          existingPhone,
          created.id,
        );
        return;
      }

      await this.prisma!.telegramAuthSession.create({
        data: {
          sessionCode: code,
          purpose: 'login',
          status: 'AWAITING_PHONE',
          telegramChatId: chatId.toString(),
          telegramUserId: from.id.toString(),
          telegramData: telegramUser as any,
          expiresAt,
        },
      });
    } else {
      this.memorySessions.set(code, {
        id: crypto.randomUUID(),
        sessionCode: code,
        purpose: 'login',
        status: 'AWAITING_PHONE',
        telegramChatId: chatId.toString(),
        telegramUserId: from.id.toString(),
        telegramUser,
        expiresAt: expiresAt.getTime(),
      });
    }

    await this.requestPhoneNumberKeyboard(chatId, fullName);
  }

  private async requestPhoneNumberKeyboard(chatId: number, fullName: string): Promise<void> {
    await this.sendMessageSafe(
      chatId,
      `👋 Xush kelibsiz, ${fullName}!\n\nNutri hisobingizga kirish uchun quyidagi tugmani bosib telefon raqamingizni yuboring.\n\nRaqamingiz tasdiqlangach, sizga 6 xonali kod va bir martalik avtomatik kirish havolasi beriladi.`,
      {
        reply_markup: {
          keyboard: [[{ text: '📱 Telefon raqamni yuborish', request_contact: true }]],
          resize_keyboard: true,
          one_time_keyboard: true,
        },
      },
    );
  }

  private async handleContactMessage(
    chatId: number,
    from: NonNullable<NonNullable<TelegramUpdate['message']>['from']>,
    contact: NonNullable<NonNullable<TelegramUpdate['message']>['contact']>,
  ): Promise<void> {
    // Prevent sharing someone else's phone contact to spoof identity
    if (contact.user_id && contact.user_id !== from.id) {
      await this.sendMessageSafe(
        chatId,
        "⚠️ Iltimos, faqat o'zingizning telefon raqamingizni pastdagi «📱 Telefon raqamni yuborish» tugmasi orqali yuboring.",
      );
      return;
    }

    const phoneNumber = normalizePhoneNumber(contact.phone_number);
    if (!phoneNumber || phoneNumber.length < 8) {
      await this.sendMessageSafe(
        chatId,
        "⚠️ Telefon raqamingiz noto'g'ri formatda. Iltimos, tugmani qaytadan bosing.",
      );
      return;
    }

    const telegramUser: VerifiedTelegramBotUser = {
      id: from.id,
      first_name: from.first_name || contact.first_name,
      last_name: from.last_name || contact.last_name,
      username: from.username,
      phone_number: phoneNumber,
    };

    // 1. Immediately persist user & phone number in PostgreSQL
    await this.persistPhoneNumberToDatabase(telegramUser, phoneNumber);

    // 2. Remove the contact reply keyboard cleanly
    await this.sendMessageSafe(
      chatId,
      `✅ Telefon raqamingiz (${phoneNumber}) tasdiqlandi.`,
      {
        reply_markup: { remove_keyboard: true },
      },
    );

    // 3. Issue 6-digit OTP code & one-time 1-click magic link
    await this.issueCredentialsForSession(chatId, telegramUser, phoneNumber);
  }

  private async findSavedPhoneForTelegramUser(telegramUserId: number): Promise<string | null> {
    if (!this.prisma) return null;
    try {
      const identity = await this.prisma.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: AuthProvider.TELEGRAM,
            providerUserId: telegramUserId.toString(),
          },
        },
        include: { user: { select: { phoneNumber: true } } },
      });
      const phone = identity?.user?.phoneNumber;
      return phone && phone.length >= 8 ? phone : null;
    } catch {
      return null;
    }
  }

  private async issueCredentialsForSession(
    chatId: number,
    telegramUser: VerifiedTelegramBotUser,
    phoneNumber: string,
    explicitDbSessionId?: string,
  ): Promise<void> {
    const otpCode = await this.generateUniqueOtpCode();
    const rawMagicToken = crypto.randomBytes(32).toString('hex');
    const magicTokenHash = hashToken(rawMagicToken);
    const expiresAt = new Date(Date.now() + LOGIN_TTL_MS);
    let resolvedSessionCode = '';

    if (this.hasDbSessionStore()) {
      const targetRow = explicitDbSessionId
        ? await this.prisma!.telegramAuthSession.findUnique({
            where: { id: explicitDbSessionId },
            select: { id: true, sessionCode: true },
          })
        : await this.prisma!.telegramAuthSession.findFirst({
            where: {
              telegramChatId: chatId.toString(),
              purpose: 'login',
              status: 'AWAITING_PHONE',
              expiresAt: { gt: new Date() },
            },
            orderBy: { updatedAt: 'desc' },
            select: { id: true, sessionCode: true },
          });

      if (targetRow) {
        resolvedSessionCode = targetRow.sessionCode;
        await this.prisma!.telegramAuthSession.update({
          where: { id: targetRow.id },
          data: {
            status: 'APPROVED',
            telegramChatId: chatId.toString(),
            telegramUserId: telegramUser.id.toString(),
            telegramData: { ...telegramUser, quickLoginApproved: false } as any,
            phoneNumber,
            otpCode,
            magicTokenHash,
            expiresAt,
          },
        });
      } else {
        resolvedSessionCode = crypto.randomBytes(16).toString('hex');
        await this.prisma!.telegramAuthSession.create({
          data: {
            sessionCode: resolvedSessionCode,
            purpose: 'login',
            status: 'APPROVED',
            telegramChatId: chatId.toString(),
            telegramUserId: telegramUser.id.toString(),
            telegramData: { ...telegramUser, quickLoginApproved: false } as any,
            phoneNumber,
            otpCode,
            magicTokenHash,
            expiresAt,
          },
        });
      }
    } else {
      let target: InMemoryTelegramSession | undefined;
      for (const entry of this.memorySessions.values()) {
        if (
          entry.telegramChatId === chatId.toString() &&
          entry.purpose === 'login' &&
          entry.status === 'AWAITING_PHONE' &&
          entry.expiresAt > Date.now()
        ) {
          target = entry;
          break;
        }
      }

      if (target) {
        resolvedSessionCode = target.sessionCode;
        target.status = 'APPROVED';
        target.telegramUserId = telegramUser.id.toString();
        target.telegramUser = telegramUser;
        target.phoneNumber = phoneNumber;
        target.otpCode = otpCode;
        target.magicTokenHash = magicTokenHash;
        target.quickLoginApproved = false;
        target.expiresAt = expiresAt.getTime();
      } else {
        resolvedSessionCode = crypto.randomBytes(16).toString('hex');
        this.memorySessions.set(resolvedSessionCode, {
          id: crypto.randomUUID(),
          sessionCode: resolvedSessionCode,
          purpose: 'login',
          status: 'APPROVED',
          telegramChatId: chatId.toString(),
          telegramUserId: telegramUser.id.toString(),
          telegramUser,
          phoneNumber,
          otpCode,
          magicTokenHash,
          quickLoginApproved: false,
          expiresAt: expiresAt.getTime(),
        });
      }
    }

    const isLocal = this.isLocalWebUrl();
    const buttonUrl = this.buildMagicButtonUrl(rawMagicToken);

    const loginMsg =
      `<blockquote><code>${otpCode}</code></blockquote>\n\n` +
      `⏳ Kod <b>5 daqiqa</b> amal qiladi. Saytga kodni kiriting yoki quyidagi tugma orqali 1 bosishda kiring.`;

    // On localhost, use callback_data quick_login so 1-click works from BOTH phone and desktop Telegram
    // (http://localtest.me:4000 fails on mobile devices because it resolves to the phone's own 127.0.0.1).
    // On a real public HTTPS domain, offer both 1-click callback and direct magic link.
    const inlineKeyboard: Array<Array<{ text: string; callback_data?: string; url?: string }>> = isLocal
      ? [[{ text: '⚡ 1 bosishda kirish', callback_data: `${CALLBACK_QUICK_LOGIN_PREFIX}${resolvedSessionCode}` }]]
      : [
          [{ text: '⚡ 1 bosishda kirish ↗', url: buttonUrl }],
          [{ text: '✅ Ochiq brauzerda tasdiqlash', callback_data: `${CALLBACK_QUICK_LOGIN_PREFIX}${resolvedSessionCode}` }],
        ];

    const extra: Record<string, any> = {
      parse_mode: 'HTML',
      disable_web_page_preview: true,
      reply_markup: {
        inline_keyboard: inlineKeyboard,
      },
    };

    await this.sendMessageSafe(chatId, loginMsg, extra);
  }

  private async persistPhoneNumberToDatabase(
    telegramUser: VerifiedTelegramBotUser,
    phoneNumber: string,
  ): Promise<void> {
    if (!this.prisma) return;

    const telegramUserId = telegramUser.id.toString();
    const displayName =
      [telegramUser.first_name, telegramUser.last_name].filter(Boolean).join(' ') ||
      (telegramUser.username ? `@${telegramUser.username}` : phoneNumber);

    try {
      const existingIdentity = await this.prisma.authIdentity.findUnique({
        where: {
          provider_providerUserId: {
            provider: AuthProvider.TELEGRAM,
            providerUserId: telegramUserId,
          },
        },
        include: { user: true },
      });

      const providerData = {
        username: telegramUser.username || null,
        firstName: telegramUser.first_name || null,
        lastName: telegramUser.last_name || null,
        phoneNumber,
      };

      if (existingIdentity) {
        const phoneOwner = await this.prisma.user.findUnique({
          where: { phoneNumber },
        });
        if (!phoneOwner || phoneOwner.id === existingIdentity.userId) {
          await this.prisma.user.update({
            where: { id: existingIdentity.userId },
            data: { phoneNumber },
          });
        }
        await this.prisma.authIdentity.update({
          where: { id: existingIdentity.id },
          data: { providerData },
        });
        return;
      }

      const existingByPhone = await this.prisma.user.findUnique({
        where: { phoneNumber },
      });

      if (existingByPhone) {
        await this.prisma.authIdentity.create({
          data: {
            userId: existingByPhone.id,
            provider: AuthProvider.TELEGRAM,
            providerUserId: telegramUserId,
            providerData,
          },
        });
        return;
      }

      await this.prisma.user.create({
        data: {
          displayName,
          phoneNumber,
          avatarUrl: telegramUser.photo_url || getDefaultPresetAvatar(telegramUserId || displayName),
          status: UserStatus.ACTIVE,
          preferences: {
            create: {
              language: Locale.UZ,
              theme: Theme.SYSTEM,
              historyEnabled: true,
            },
          },
          identities: {
            create: {
              provider: AuthProvider.TELEGRAM,
              providerUserId: telegramUserId,
              providerData,
            },
          },
        },
      });
    } catch (err: any) {
      this.logger.warn(`Could not persist Telegram phone number in DB: ${err?.message}`);
    }
  }

  private async generateUniqueOtpCode(): Promise<string> {
    for (let attempt = 0; attempt < 10; attempt++) {
      const otp = crypto.randomInt(100000, 1000000).toString();
      if (this.hasDbSessionStore()) {
        const collision = await this.prisma!.telegramAuthSession.findFirst({
          where: {
            otpCode: otp,
            status: 'APPROVED',
            consumedAt: null,
            expiresAt: { gt: new Date() },
          },
          select: { id: true },
        });
        if (!collision) return otp;
      } else {
        const hasCollision = Array.from(this.memorySessions.values()).some(
          (s) => s.otpCode === otp && s.status === 'APPROVED' && !s.consumedAt && s.expiresAt > Date.now(),
        );
        if (!hasCollision) return otp;
      }
    }
    return crypto.randomInt(100000, 1000000).toString();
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
        'ℹ️ Sizning Telegram hisobingiz hali hech qanday profilga ulanmagan.\n\nNutri saytida "Telegram orqali kirish" tugmasidan foydalanishingiz mumkin.',
      );
      return;
    }

    const otherUser = identity.user;
    const isTelegramOnly = otherUser.identities.length <= 1 && !otherUser.passwordHash;

    const warningText = isTelegramOnly
      ? `⚠️ Diqqat!\n\nSizning Telegram hisobingiz «${otherUser.displayName}» profiliga ulangan (boshqa kirish usuli yo'q).\nTasdiqlasangiz, ushbu profil va uning barcha ma'lumotlari butunlay o'chiriladi.`
      : `⚠️ Diqqat!\n\nSizning Telegram hisobingiz «${otherUser.displayName}» profiliga ulangan.\nTasdiqlasangiz, Telegram ulanishi u profildan uziladi.`;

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

    if (data && data.startsWith(CALLBACK_QUICK_LOGIN_PREFIX)) {
      const sessionCode = data.slice(CALLBACK_QUICK_LOGIN_PREFIX.length).trim().toLowerCase();
      await this.handleQuickLoginCallback(callbackId, from.id, sessionCode, chatId, messageId);
      return;
    }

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
          ? '✅ Eski Telegram profili butunlay o‘chirildi!\n\nEndi Nutri saytiga qaytib qaytadan kirishingiz mumkin.'
          : '✅ Telegram ulanishi oldingi profildan uzildi!\n\nEndi Nutri saytiga qaytib qaytadan ulashingiz mumkin.';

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

  private async handleQuickLoginCallback(
    callbackId: string,
    telegramUserId: number,
    sessionCode: string,
    chatId?: number,
    messageId?: number,
  ): Promise<void> {
    await this.pruneExpired();
    const now = new Date();
    let approved = false;

    if (this.hasDbSessionStore()) {
      const entry = await this.prisma!.telegramAuthSession.findUnique({
        where: { sessionCode },
      });

      if (
        entry &&
        entry.purpose === 'login' &&
        entry.status === 'APPROVED' &&
        !entry.consumedAt &&
        entry.expiresAt > now &&
        entry.telegramUserId === telegramUserId.toString()
      ) {
        const prevData = (entry.telegramData as Record<string, any>) || {};
        await this.prisma!.telegramAuthSession.update({
          where: { id: entry.id },
          data: {
            telegramData: { ...prevData, quickLoginApproved: true } as any,
          },
        });
        approved = true;
      }
    } else {
      const mem = this.memorySessions.get(sessionCode);
      if (
        mem &&
        mem.purpose === 'login' &&
        mem.status === 'APPROVED' &&
        !mem.consumedAt &&
        mem.expiresAt > Date.now() &&
        mem.telegramUserId === telegramUserId.toString()
      ) {
        mem.quickLoginApproved = true;
        approved = true;
      }
    }

    if (!approved) {
      await this.answerCallbackQuerySafe(
        callbackId,
        '⚠️ Bu kirish tugmasi eskirgan yoki allaqachon ishlatilgan.',
      );
      if (chatId && messageId) {
        await this.editMessageTextSafe(
          chatId,
          messageId,
          '⚠️ Kirish havolasi eskirgan yoki allaqachon ishlatilgan. Saytdan qaytadan kirishni bosing.',
        );
      }
      return;
    }

    await this.answerCallbackQuerySafe(
      callbackId,
      '✅ Kirish tasdiqlandi! Saytda Dashboard ochilmoqda...',
    );

    if (chatId && messageId) {
      await this.editMessageTextSafe(
        chatId,
        messageId,
        '✅ <b>1 bosishda kirish tasdiqlandi!</b>\n\nBrauzerga qayting — Nutri Dashboard avtomatik ochiladi.',
        { parse_mode: 'HTML' },
      );
    }
  }

  private async editMessageTextSafe(
    chatId: number,
    messageId: number,
    text: string,
    extra?: Record<string, any>,
  ): Promise<void> {
    try {
      await this.callTelegramApi('editMessageText', {
        chat_id: chatId,
        message_id: messageId,
        text,
        ...extra,
      });
    } catch {
      await this.sendMessageSafe(chatId, text, extra);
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

  private async pruneExpired(): Promise<void> {
    const now = Date.now();
    for (const [key, value] of this.memorySessions.entries()) {
      if (value.expiresAt <= now) {
        this.memorySessions.delete(key);
      }
    }

    if (this.hasDbSessionStore()) {
      const cutoff = new Date(now - 60 * 60 * 1000); // Keep recent rows 1h for diagnostics, prune older
      await this.prisma!.telegramAuthSession
        .deleteMany({
          where: {
            expiresAt: { lt: cutoff },
          },
        })
        .catch(() => {});
    }
  }

  private async startPolling(): Promise<void> {
    if (this.pollingActive || this.isStopped) return;
    this.pollingActive = true;

    try {
      const username = await this.getBotUsername();
      this.logger.log(`Telegram Bot Auth connected: @${username}`);

      await this.registerBotCommands();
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
