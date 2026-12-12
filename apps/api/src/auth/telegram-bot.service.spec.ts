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

  it('to‘liq Telegram Bot Deep-Link kirish oqimi: init -> PENDING -> /start auth_<code> -> APPROVED (bir martalik)', async () => {
    process.env.TELEGRAM_BOT_TOKEN = '123456:TEST_BOT_TOKEN';

    const apiSpy = vi.spyOn(service as any, 'callTelegramApi').mockImplementation(
      async (method: any) => {
        if (method === 'getMe') {
          return { id: 123456, is_bot: true, username: 'recipe_finder_test_bot' };
        }
        if (method === 'sendMessage') {
          return { message_id: 1 };
        }
        return {};
      },
    );

    const session = await service.createLoginSession();
    expect(session.botUsername).toBe('recipe_finder_test_bot');
    expect(session.botUrl).toBe(`https://t.me/recipe_finder_test_bot?start=auth_${session.code}`);
    expect(session.code).toMatch(/^[a-f0-9]{32}$/);

    // Before user presses Start -> PENDING
    expect(service.consumeApprovedSession(session.code)).toEqual({ status: 'PENDING' });

    // Bot message from another bot should be ignored
    await service.handleUpdate({
      update_id: 1,
      message: {
        message_id: 10,
        text: `/start auth_${session.code}`,
        chat: { id: 555 },
        from: { id: 555, is_bot: true, first_name: 'FakeBot' },
      },
    });
    expect(service.consumeApprovedSession(session.code)).toEqual({ status: 'PENDING' });

    // Real user presses Start in Telegram bot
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

    // Confirmation message was sent back to Telegram chat
    expect(apiSpy).toHaveBeenCalledWith(
      'sendMessage',
      expect.objectContaining({
        chat_id: 987654321,
      }),
    );

    // First poll returns APPROVED with verified Telegram user
    const approved = service.consumeApprovedSession(session.code);
    expect(approved).toEqual({
      status: 'APPROVED',
      telegramUser: {
        id: 987654321,
        first_name: 'Azizbek',
        last_name: 'Karimov',
        username: 'azizbek_uz',
      },
    });

    // Second poll with same code must fail (one-time use)
    expect(service.consumeApprovedSession(session.code)).toEqual({ status: 'EXPIRED' });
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

    // Different userId or login endpoint cannot hijack a link session
    expect(service.consumeApprovedLinkSession(linkSession.code, 'other-user-2')).toEqual({
      status: 'EXPIRED',
    });
    expect(service.consumeApprovedSession(linkSession.code)).toEqual({ status: 'EXPIRED' });

    // Owner receives APPROVED once
    expect(service.consumeApprovedLinkSession(linkSession.code, 'user-owner-1')).toEqual({
      status: 'APPROVED',
      telegramUser: {
        id: 5550001,
        first_name: 'Elbek',
        last_name: undefined,
        username: 'elbek_dev',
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

    // 1. User sends /delete_account -> receives confirmation inline buttons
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

    // 2. User taps confirm_delete_account button -> old Telegram-only account is deleted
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
