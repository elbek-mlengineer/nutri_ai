import {
  Controller,
  Post,
  Get,
  Delete,
  Patch,
  Body,
  Param,
  Query,
  Redirect,
  Req,
  Res,
  Headers,
  UnauthorizedException,
  UseGuards,
  HttpCode,
  HttpStatus,
} from '@nestjs/common';
import { Throttle } from '@nestjs/throttler';
import { AuthService } from './auth.service.js';
import { TelegramBotService } from './telegram-bot.service.js';
import { JwtAuthGuard, CurrentUser } from '../common/guards/jwt-auth.guard.js';
import { Request, Response } from 'express';
import { AuthProvider } from '@recipe-finder/contracts';
import {
  SignUpDto,
  SignInDto,
  UpdatePreferencesDto,
  ForgotPasswordDto,
  ResetPasswordDto,
  PollTelegramBotAuthDto,
  VerifyTelegramOtpDto,
  VerifyTelegramMagicLinkDto,
  GoogleLoginDto,
} from './dto/index.js';

@Controller('auth')
export class AuthController {
  constructor(
    private readonly authService: AuthService,
    private readonly telegramBotService: TelegramBotService,
  ) {}

  @Post(['sign-up', 'register'])
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.CREATED)
  async signUp(
    @Body() dto: SignUpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.signUp(dto, ip, ua);

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post(['sign-in', 'login'])
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.OK)
  async signIn(
    @Body() dto: SignInDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.signIn(dto, ip, ua);

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post('forgot-password')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  async forgotPassword(@Body() dto: ForgotPasswordDto) {
    return this.authService.forgotPassword(dto);
  }

  @Post('reset-password')
  @Throttle({ default: { ttl: 60_000, limit: 5 } })
  @HttpCode(HttpStatus.OK)
  async resetPassword(@Body() dto: ResetPasswordDto) {
    return this.authService.resetPassword(dto);
  }

  @Get('google/status')
  getGoogleStatus() {
    return this.authService.getGoogleAuthStatus();
  }

  @Post('google')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.OK)
  async loginGoogle(
    @Body() dto: GoogleLoginDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.loginWithGoogle(dto.idToken, ip, ua);

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post('telegram')
  @Throttle({ default: { ttl: 60_000, limit: 10 } })
  @HttpCode(HttpStatus.OK)
  async loginTelegram(
    @Body() telegramData: any,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.loginWithTelegram(telegramData, ip, ua);

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Get('telegram/magic')
  @Redirect()
  @Throttle({ default: { ttl: 60_000, limit: 30 } })
  redirectTelegramMagicLink(@Query('token') token?: string) {
    const webBase = (process.env.WEB_URL || 'http://localhost:3000')
      .trim()
      .replace(/\/+$/, '');
    const cleanToken = (token || '').trim();
    if (!/^[a-f0-9]{32,128}$/i.test(cleanToken)) {
      return { url: `${webBase}/uz`, statusCode: 302 };
    }
    return {
      url: `${webBase}/auth/telegram/magic?token=${encodeURIComponent(cleanToken)}`,
      statusCode: 302,
    };
  }

  @Get('telegram/bot/status')
  async getTelegramBotStatus() {
    return this.telegramBotService.getBotStatus();
  }

  @Post('telegram/bot/init')
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @HttpCode(HttpStatus.OK)
  async initTelegramBotAuth() {
    return this.telegramBotService.createLoginSession();
  }

  @Post('telegram/bot/session-status')
  @Throttle({ default: { ttl: 60_000, limit: 120 } })
  @HttpCode(HttpStatus.OK)
  async getTelegramBotSessionStatus(@Body() dto: PollTelegramBotAuthDto) {
    return this.telegramBotService.getLoginSessionStatus(dto.code);
  }

  @Post('telegram/bot/verify-code')
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @HttpCode(HttpStatus.OK)
  async verifyTelegramBotOtp(
    @Body() dto: VerifyTelegramOtpDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const check = await this.telegramBotService.consumeByOtpCode(dto.otpCode, dto.sessionCode);
    if (check.status !== 'APPROVED') {
      throw new UnauthorizedException(
        check.status === 'EXPIRED'
          ? 'Tasdiqlash kodi muddati tugagan yoki allaqachon ishlatilgan'
          : "6 xonali kod noto'g'ri yoki muddati tugagan",
      );
    }

    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.loginWithVerifiedTelegramUser(
      check.telegramUser,
      ip,
      ua,
    );

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post('telegram/bot/verify-link')
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @HttpCode(HttpStatus.OK)
  async verifyTelegramBotMagicLink(
    @Body() dto: VerifyTelegramMagicLinkDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const check = await this.telegramBotService.consumeByMagicToken(dto.token);
    if (check.status !== 'APPROVED') {
      throw new UnauthorizedException(
        'Bir martalik kirish havolasi eskirgan yoki allaqachon ishlatilgan',
      );
    }

    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.loginWithVerifiedTelegramUser(
      check.telegramUser,
      ip,
      ua,
    );

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post('telegram/bot/poll')
  @Throttle({ default: { ttl: 60_000, limit: 90 } })
  @HttpCode(HttpStatus.OK)
  async pollTelegramBotAuth(
    @Body() dto: PollTelegramBotAuthDto,
    @Req() req: Request,
    @Res({ passthrough: true }) res: Response,
  ) {
    const check = await this.telegramBotService.consumeApprovedSession(dto.code);
    if (check.status !== 'APPROVED') {
      return { status: check.status };
    }

    const ip = req.ip || '127.0.0.1';
    const ua = req.headers['user-agent'] || 'Unknown';
    const result = await this.authService.loginWithVerifiedTelegramUser(
      check.telegramUser,
      ip,
      ua,
    );

    if (result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return {
      status: 'APPROVED' as const,
      ...result,
    };
  }

  @Post('telegram/webhook')
  @HttpCode(HttpStatus.OK)
  async telegramWebhook(
    @Body() update: any,
    @Headers('x-telegram-bot-api-secret-token') secretHeader?: string,
  ) {
    const expectedSecret = process.env.TELEGRAM_WEBHOOK_SECRET;
    if (expectedSecret && secretHeader !== expectedSecret) {
      throw new UnauthorizedException('Invalid Telegram webhook secret');
    }
    await this.telegramBotService.handleUpdate(update);
    return { ok: true };
  }

  @Post('refresh')
  @Throttle({ default: { ttl: 60_000, limit: 20 } })
  @HttpCode(HttpStatus.OK)
  async refresh(
    @Req() req: Request,
    @Body('refreshToken') bodyRefreshToken?: string,
    @Res({ passthrough: true }) res?: Response,
  ) {
    const token = bodyRefreshToken || req.cookies?.refresh_token;
    const result = await this.authService.refreshSession(token);

    if (res && result.refreshToken) {
      res.cookie('refresh_token', result.refreshToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });
    }

    return result;
  }

  @Post('logout')
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  async logout(@CurrentUser() user: any, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('refresh_token');
    return this.authService.logout(user.userId, user.sessionId);
  }

  @Get('me')
  @UseGuards(JwtAuthGuard)
  async getMe(@CurrentUser() user: any) {
    return this.authService.getMe(user.userId);
  }

  @Patch('preferences')
  @UseGuards(JwtAuthGuard)
  async updatePreferences(@CurrentUser() user: any, @Body() body: UpdatePreferencesDto) {
    return this.authService.updatePreferences(user.userId, body);
  }

  @Patch('avatar')
  @UseGuards(JwtAuthGuard)
  async updateAvatar(@CurrentUser() user: any, @Body('avatarUrl') avatarUrl: string) {
    return this.authService.updateAvatar(user.userId, avatarUrl);
  }

  @Get('sessions')
  @UseGuards(JwtAuthGuard)
  async getSessions(@CurrentUser() user: any) {
    return this.authService.listSessions(user.userId, user.sessionId);
  }

  @Delete('sessions/:sessionId')
  @UseGuards(JwtAuthGuard)
  async revokeSession(@CurrentUser() user: any, @Param('sessionId') sessionId: string) {
    return this.authService.revokeSession(user.userId, sessionId);
  }

  @Delete('sessions')
  @UseGuards(JwtAuthGuard)
  async revokeAllOtherSessions(@CurrentUser() user: any) {
    return this.authService.revokeAllOtherSessions(user.userId, user.sessionId);
  }

  @Post('identities/link')
  @UseGuards(JwtAuthGuard)
  async linkProvider(
    @CurrentUser() user: any,
    @Body('provider') provider: AuthProvider,
    @Body('providerUserId') providerUserId: string,
    @Body('email') email?: string,
  ) {
    return this.authService.linkProvider(user.userId, provider, providerUserId, email);
  }

  @Post('identities/telegram/bot/init')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 15 } })
  @HttpCode(HttpStatus.OK)
  async initTelegramBotLink(@CurrentUser() user: any) {
    return this.telegramBotService.createLinkSession(user.userId);
  }

  @Post('identities/telegram/bot/poll')
  @UseGuards(JwtAuthGuard)
  @Throttle({ default: { ttl: 60_000, limit: 90 } })
  @HttpCode(HttpStatus.OK)
  async pollTelegramBotLink(
    @CurrentUser() user: any,
    @Body() dto: PollTelegramBotAuthDto,
  ) {
    const check = await this.telegramBotService.consumeApprovedLinkSession(dto.code, user.userId);
    if (check.status !== 'APPROVED') {
      return { status: check.status };
    }

    const conflictCheck = await this.authService.checkTelegramLinkConflict(
      user.userId,
      check.telegramUser,
    );

    if (conflictCheck.conflict) {
      const botStatus = await this.telegramBotService.getBotStatus();
      const botUsername = botStatus.botUsername;

      return {
        status: 'CONFLICT' as const,
        telegramLabel: conflictCheck.telegramLabel,
        botUsername,
        botUrl: botUsername ? `https://t.me/${botUsername}` : null,
        conflictAccount: conflictCheck.conflictAccount,
      };
    }

    const updatedUser = await this.authService.linkVerifiedTelegramUser(
      user.userId,
      check.telegramUser,
    );

    return {
      status: 'APPROVED' as const,
      user: updatedUser,
    };
  }

  @Delete('identities/:provider')
  @UseGuards(JwtAuthGuard)
  async unlinkProvider(
    @CurrentUser() user: any,
    @Param('provider') provider: string,
  ) {
    return this.authService.unlinkProvider(user.userId, provider as AuthProvider);
  }

  @Post('delete-account')
  @UseGuards(JwtAuthGuard)
  async deleteAccount(@CurrentUser() user: any, @Res({ passthrough: true }) res: Response) {
    res.clearCookie('refresh_token');
    return this.authService.deleteAccount(user.userId);
  }
}
