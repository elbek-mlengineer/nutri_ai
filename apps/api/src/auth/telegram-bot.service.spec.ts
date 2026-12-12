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
});
