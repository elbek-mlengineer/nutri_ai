import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ServiceUnavailableException } from '@nestjs/common';
import { TelegramBotService } from './telegram-bot.service.js';

describe('TelegramBotService', () => {
  let service: TelegramBotService;
  const originalEnv = { ...process.env };

  beforeEach(() => {
    process.env = { ...originalEnv };
    service = new TelegramBotService();
  });

  afterEach(() => {
    service.onModuleDestroy();
    process.env = { ...originalEnv };
    vi.restoreAllMocks();
  });

  it('TELEGRAM_BOT_TOKEN sozlanmaganida createLoginSession ServiceUnavailableException tashlashi kerak', async () => {
    process.env.TELEGRAM_BOT_TOKEN = 'mock-telegram-bot-token';

    await expect(service.createLoginSession()).rejects.toThrow(ServiceUnavailableException);
  });

  it('to‘liq Telegram Bot telefon raqam + 6 xonali kod + bir martalik havola kirish oqimi', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';
    process.env.WEB_URL = 'https://nutri.uz';

    const sentMessages: any[] = [];
    const apiSpy = vi.spyOn(service as any, 'callTelegramApi').mockImplementation(
      async (method: any, payload: any) => {
        if (method === 'getMe') {
          return { id: 123456, is_bot: true, username: 'Nutri_AI_auth_bot' };
        }
        if (method === 'sendMessage') {
          sentMessages.push(payload);
          return { message_id: sentMessages.length };
        }
        return {};
      },
    );

    const session = await service.createLoginSession();
    expect(session.botUsername).toBe('Nutri_AI_auth_bot');
    expect(session.botUrl).toBe(`https://t.me/Nutri_AI_auth_bot?start=auth_${session.code}`);
    expect(session.code).toMatch(/^[a-f0-9]{32}$/);

    // 1. Before /start -> PENDING
    expect(await service.getLoginSessionStatus(session.code)).toEqual({
      status: 'PENDING',
      phoneNumberMasked: undefined,
      quickLoginApproved: false,
    });

    // 2. Real user presses Start -> bot requests phone number via request_contact button
    await service.handleUpdate({
      update_id: 2,
      message: {
        message_id: 11,
        text: `/start auth_${session.code}`,
        chat: { id: 987654321 },
        from: {
          id: 987654321,
          is_bot: false,
          first_name: 'Azizbek',
          last_name: 'Karimov',
          username: 'azizbek_uz',
        },
      },
    });

    expect(await service.getLoginSessionStatus(session.code)).toEqual({
      status: 'AWAITING_PHONE',
      phoneNumberMasked: undefined,
      quickLoginApproved: false,
    });
    expect(apiSpy).toHaveBeenCalledWith(
      'sendMessage',
      expect.objectContaining({
        chat_id: 987654321,
        reply_markup: expect.objectContaining({
          keyboard: [[expect.objectContaining({ request_contact: true })]],
        }),
      }),
    );

    // 3. Spoofed contact from another user_id must be rejected
    await service.handleUpdate({
      update_id: 3,
      message: {
        message_id: 12,
        chat: { id: 987654321 },
        from: { id: 987654321, is_bot: false, first_name: 'Azizbek' },
        contact: { phone_number: '+998901112233', user_id: 111111 },
      },
    });
    expect((await service.getLoginSessionStatus(session.code)).status).toBe('AWAITING_PHONE');

    // 4. User shares own phone number -> bot removes keyboard and sends 6-digit OTP + one-time magic link
    await service.handleUpdate({
      update_id: 4,
      message: {
        message_id: 13,
        chat: { id: 987654321 },
        from: {
          id: 987654321,
          is_bot: false,
          first_name: 'Azizbek',
          last_name: 'Karimov',
          username: 'azizbek_uz',
        },
        contact: {
          phone_number: '998901234567',
          user_id: 987654321,
          first_name: 'Azizbek',
        },
      },
    });

    // Non-consuming status check reports APPROVED with masked phone
    expect(await service.getLoginSessionStatus(session.code)).toEqual({
      status: 'APPROVED',
      phoneNumberMasked: '+998 ••• •• 67',
      quickLoginApproved: false,
    });

    // Extract 6-digit OTP and one-time magic token from the sent Telegram message
    const credentialsMsg = sentMessages[sentMessages.length - 1];
    expect(credentialsMsg.parse_mode).toBe('HTML');
    const buttonUrl = credentialsMsg.reply_markup?.inline_keyboard?.[0]?.[0]?.url as string;
    expect(buttonUrl).toContain('https://nutri.uz/auth/telegram/magic?token=');
    expect(credentialsMsg.text).toContain('<blockquote><code>');
    const otpMatch = credentialsMsg.text.match(/<code>(\d{6})<\/code>/);
    const tokenMatch = buttonUrl.match(/\/auth\/telegram\/magic\?token=([a-f0-9]{64})/);
    expect(otpMatch).toBeTruthy();
    expect(tokenMatch).toBeTruthy();

    const otpCode = otpMatch![1];
    const magicToken = tokenMatch![1];

    // 5. Clicking one-time magic link logs in and consumes the session
    const magicResult = await service.consumeByMagicToken(magicToken);
    expect(magicResult).toEqual({
      status: 'APPROVED',
      telegramUser: {
        id: 987654321,
        first_name: 'Azizbek',
        last_name: 'Karimov',
        username: 'azizbek_uz',
        phone_number: '+998901234567',
      },
    });

    // 6. Reusing the magic link OR the 6-digit code afterward must fail (strictly one-time)
    expect(await service.consumeByMagicToken(magicToken)).toEqual({ status: 'EXPIRED' });
    expect(await service.consumeByOtpCode(otpCode, session.code)).toEqual({ status: 'INVALID' });
    expect(await service.getLoginSessionStatus(session.code)).toEqual({ status: 'CONSUMED' });
  });

  it('6 xonali kod orqali kirish (va plain /start bilan ham ishlashi) kerak', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';
    process.env.WEB_URL = 'http://localhost:3000';

    const sentMessages: any[] = [];
    vi.spyOn(service as any, 'callTelegramApi').mockImplementation(
      async (method: any, payload: any) => {
        if (method === 'sendMessage') {
          sentMessages.push(payload);
          return { message_id: sentMessages.length };
        }
        return {};
      },
    );

    // User sends plain /start directly in bot
    await service.handleUpdate({
      update_id: 20,
      message: {
        message_id: 20,
        text: '/start',
        chat: { id: 777001 },
        from: { id: 777001, is_bot: false, first_name: 'Madina' },
      },
    });

    // User shares phone number
    await service.handleUpdate({
      update_id: 21,
      message: {
        message_id: 21,
        chat: { id: 777001 },
        from: { id: 777001, is_bot: false, first_name: 'Madina' },
        contact: { phone_number: '+998991234567', user_id: 777001 },
      },
    });

    const credentialsMsg = sentMessages[sentMessages.length - 1];
    // On http://localhost:3000, inline URL button routes via localtest.me:4000 redirector so Telegram opens browser automatically!
    const quickBtn = credentialsMsg.reply_markup?.inline_keyboard?.[0]?.[0];
    expect(quickBtn?.text).toContain('1 bosishda kirish');
    expect(quickBtn?.url).toMatch(
      /^http:\/\/localtest\.me:4000\/api\/v1\/auth\/telegram\/magic\?token=[a-f0-9]{64}$/,
    );
    const otpCode = credentialsMsg.text.match(/<code>(\d{6})<\/code>/)![1];
    const magicToken = quickBtn.url.match(/token=([a-f0-9]{64})/)![1];

    // Login using 6-digit OTP code
    const otpResult = await service.consumeByOtpCode(otpCode);
    expect(otpResult).toEqual({
      status: 'APPROVED',
      telegramUser: {
        id: 777001,
        first_name: 'Madina',
        last_name: undefined,
        username: undefined,
        phone_number: '+998991234567',
      },
    });

    // After OTP is used, the magic link token is also strictly invalidated
    expect(await service.consumeByMagicToken(magicToken)).toEqual({ status: 'EXPIRED' });
  });

  it('Telegram bot link sessiyasi faqat o‘z egasi (userId) tomonidan tasdiqlanishi kerak', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';

    vi.spyOn(service as any, 'callTelegramApi').mockImplementation(async (method: any) => {
      if (method === 'getMe') {
        return { id: 123456, is_bot: true, username: 'Nutri_AI_auth_bot' };
      }
      return { message_id: 1 };
    });

    const linkSession = await service.createLinkSession('user-owner-1');
    expect(linkSession.botUrl).toBe(`https://t.me/Nutri_AI_auth_bot?start=auth_${linkSession.code}`);

    await service.handleUpdate({
      update_id: 10,
      message: {
        message_id: 20,
        text: `/start auth_${linkSession.code}`,
        chat: { id: 5550001 },
        from: { id: 5550001, is_bot: false, first_name: 'Elbek', username: 'elbek_dev' },
      },
    });

    expect(await service.consumeApprovedLinkSession(linkSession.code, 'other-user-2')).toEqual({
      status: 'EXPIRED',
    });
    expect(await service.consumeApprovedSession(linkSession.code)).toEqual({ status: 'EXPIRED' });

    expect(await service.consumeApprovedLinkSession(linkSession.code, 'user-owner-1')).toEqual({
      status: 'APPROVED',
      telegramUser: {
        id: 5550001,
        first_name: 'Elbek',
        last_name: undefined,
        username: 'elbek_dev',
        phone_number: undefined,
      },
    });
  });

  it('/delete_account buyrug‘i inline tasdiqlash chiqarishi va confirm bosilganda Telegram-only profilni o‘chirishi kerak', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';

    const mockTx = {
      authIdentity: {
        findUnique: vi.fn().mockResolvedValue({
          id: 'ident-tg-1',
          userId: 'old-tg-user-1',
          user: {
            id: 'old-tg-user-1',
            displayName: 'Elbek',
            passwordHash: null,
            identities: [{ id: 'ident-tg-1' }],
          },
        }),
        delete: vi.fn(),
      },
      user: {
        delete: vi.fn().mockResolvedValue({ id: 'old-tg-user-1' }),
      },
    };

    const mockPrisma: any = {
      authIdentity: {
        findUnique: mockTx.authIdentity.findUnique,
      },
      $transaction: vi.fn(async (cb: any) => cb(mockTx)),
    };

    const botWithDb = new TelegramBotService(mockPrisma);
    const apiSpy = vi.spyOn(botWithDb as any, 'callTelegramApi').mockResolvedValue({ ok: true });

    await botWithDb.handleUpdate({
      update_id: 50,
      message: {
        message_id: 100,
        text: '/delete_account',
        chat: { id: 999001 },
        from: { id: 999001, is_bot: false, first_name: 'Elbek' },
      },
    });

    expect(apiSpy).toHaveBeenCalledWith(
      'sendMessage',
      expect.objectContaining({
        chat_id: 999001,
        reply_markup: expect.objectContaining({
          inline_keyboard: expect.any(Array),
        }),
      }),
    );
    expect(mockTx.user.delete).not.toHaveBeenCalled();

    await botWithDb.handleUpdate({
      update_id: 51,
      callback_query: {
        id: 'cb-1',
        data: 'confirm_delete_account',
        from: { id: 999001, is_bot: false, first_name: 'Elbek' },
        message: { message_id: 101, chat: { id: 999001 } },
      },
    });

    expect(mockTx.user.delete).toHaveBeenCalledWith({ where: { id: 'old-tg-user-1' } });
    expect(apiSpy).toHaveBeenCalledWith(
      'editMessageText',
      expect.objectContaining({
        chat_id: 999001,
        message_id: 101,
      }),
    );

    botWithDb.onModuleDestroy();
  });
});
