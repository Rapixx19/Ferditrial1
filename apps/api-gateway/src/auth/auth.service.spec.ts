import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import { UnauthorizedException, ConflictException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { ConfigService } from '@nestjs/config';
import { AuthService } from './auth.service.js';
import { PrismaService } from '../database/prisma.service.js';
import { AccountLockoutService } from './services/account-lockout.service.js';
import { RefreshTokenService } from './services/refresh-token.service.js';
import {
  MockedPrismaService,
  createMockPrismaService,
} from '../common/testing/mock-prisma.types.js';
import * as bcrypt from 'bcryptjs';

jest.mock('bcryptjs');

const mockUser = {
  id: 'user-123',
  email: 'test@example.com',
  passwordHash: 'hashedPassword123',
  name: 'Test User',
  role: 'business_staff',
  tenantId: 'tenant-123',
  active: true,
  emailVerified: true,
  settings: null,
  lastLogin: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockTokens = {
  accessToken: 'mock-access-token',
  refreshToken: 'mock-refresh-token',
};

describe('AuthService', () => {
  let service: AuthService;
  let prismaService: MockedPrismaService;
  let jwtService: jest.Mocked<JwtService>;

  beforeEach(async () => {
    prismaService = createMockPrismaService();

    const mockJwtService = {
      sign: jest.fn(),
      verify: jest.fn(),
    };

    const mockConfigService = {
      get: jest.fn((key: string, defaultValue?: string) => {
        const config: Record<string, string> = {
          JWT_SECRET: 'test-secret-key-for-jwt-testing-32chars',
          JWT_EXPIRES_IN: '15m',
          JWT_REFRESH_EXPIRES_IN: '7d',
        };
        return config[key] || defaultValue;
      }),
    };

    const mockAccountLockoutService = {
      isLocked: jest
        .fn()
        .mockResolvedValue({ isLocked: false, failedAttempts: 0, remainingAttempts: 5 }),
      recordFailedAttempt: jest
        .fn()
        .mockResolvedValue({ isLocked: false, failedAttempts: 1, remainingAttempts: 4 }),
      resetAttempts: jest.fn().mockResolvedValue(undefined),
      unlockAccount: jest.fn().mockResolvedValue(undefined),
      getConfig: jest
        .fn()
        .mockReturnValue({ maxAttempts: 5, lockoutDuration: 900, attemptWindow: 900 }),
    };

    const mockRefreshTokenService = {
      createTokenFamily: jest.fn().mockReturnValue('mock-family-id'),
      storeRefreshToken: jest.fn().mockResolvedValue(undefined),
      validateAndRotate: jest.fn().mockResolvedValue({
        valid: true,
        userId: 'user-123',
        email: 'test@example.com',
        familyId: 'mock-family-id',
      }),
      invalidateToken: jest.fn().mockResolvedValue(undefined),
      invalidateAllUserTokens: jest.fn().mockResolvedValue(undefined),
    };

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: PrismaService, useValue: prismaService },
        { provide: JwtService, useValue: mockJwtService },
        { provide: ConfigService, useValue: mockConfigService },
        { provide: AccountLockoutService, useValue: mockAccountLockoutService },
        { provide: RefreshTokenService, useValue: mockRefreshTokenService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
    jwtService = module.get(JwtService);
  });

  afterEach(() => {
    jest.clearAllMocks();
  });

  describe('validateUser', () => {
    it('should return user data when payload is valid and user is active', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);

      const payload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: 'tenant-123',
      };
      const result = await service.validateUser(payload);

      expect(result).toBeDefined();
      expect(result.id).toBe('user-123');
      expect(result.email).toBe('test@example.com');
      expect(result.name).toBe('Test User');
      expect(result.role).toBe('business_staff');
      expect(result.tenantId).toBe('tenant-123');
    });

    it('should throw UnauthorizedException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const payload = {
        sub: 'nonexistent',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: null,
      };

      await expect(service.validateUser(payload)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user is inactive', async () => {
      prismaService.user.findUnique.mockResolvedValue({ ...mockUser, active: false });

      const payload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: 'tenant-123',
      };

      await expect(service.validateUser(payload)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('login', () => {
    it('should return tokens on successful login', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);
      jwtService.sign.mockReturnValue(mockTokens.accessToken);
      prismaService.user.update.mockResolvedValue(mockUser);

      const loginDto = { email: 'test@example.com', password: 'password123' };
      const result = await service.login(loginDto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('expiresIn');
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { lastLogin: expect.any(Date) },
      });
    });

    it('should throw UnauthorizedException when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const loginDto = { email: 'invalid@example.com', password: 'password' };

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when password is invalid', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.compare as jest.Mock).mockResolvedValue(false);

      const loginDto = { email: 'test@example.com', password: 'wrongpassword' };

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user is inactive', async () => {
      prismaService.user.findUnique.mockResolvedValue({ ...mockUser, active: false });
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const loginDto = { email: 'test@example.com', password: 'password123' };

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });

    it('should return MFA challenge when MFA is enabled', async () => {
      const userWithMfa = {
        ...mockUser,
        settings: { mfa: { enabled: true, totpSecret: 'secret123' } },
      };
      prismaService.user.findUnique.mockResolvedValue(userWithMfa);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const mockMfaChallenge = {
        mfaRequired: true,
        challengeId: 'challenge-123',
        methods: ['totp'],
      };
      service.setMfaChallengeCreator(jest.fn().mockResolvedValue(mockMfaChallenge));

      const loginDto = { email: 'test@example.com', password: 'password123' };
      const result = await service.login(loginDto);

      expect(result).toEqual(mockMfaChallenge);
    });

    it('should throw UnauthorizedException when passwordHash is null', async () => {
      prismaService.user.findUnique.mockResolvedValue({ ...mockUser, passwordHash: null });

      const loginDto = { email: 'test@example.com', password: 'password123' };

      await expect(service.login(loginDto)).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('register', () => {
    const registerDto = {
      email: 'new@example.com',
      password: 'Password123!',
      firstName: 'New',
      lastName: 'User',
      tenantId: 'tenant-123',
    };

    it('should create a new user and return tokens', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      prismaService.user.create.mockResolvedValue({
        ...mockUser,
        id: 'new-user-123',
        email: 'new@example.com',
        name: 'New User',
      });
      jwtService.sign.mockReturnValue('token');

      const result = await service.register(registerDto);

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('expiresIn');
      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: 'new@example.com',
          passwordHash: 'hashedPassword',
          name: 'New User',
          role: 'business_staff',
          tenantId: 'tenant-123',
        },
      });
    });

    it('should create platform_admin role when no tenantId provided', async () => {
      const registerDtoNoTenant = {
        email: 'admin@example.com',
        password: 'Password123!',
        firstName: 'Admin',
        lastName: 'User',
      };

      prismaService.user.findUnique.mockResolvedValue(null);
      (bcrypt.hash as jest.Mock).mockResolvedValue('hashedPassword');
      prismaService.user.create.mockResolvedValue({
        ...mockUser,
        id: 'admin-user-123',
        email: 'admin@example.com',
        name: 'Admin User',
        role: 'platform_admin',
        tenantId: null,
      });
      jwtService.sign.mockReturnValue('token');

      await service.register(registerDtoNoTenant);

      expect(prismaService.user.create).toHaveBeenCalledWith({
        data: {
          email: 'admin@example.com',
          passwordHash: 'hashedPassword',
          name: 'Admin User',
          role: 'platform_admin',
          tenantId: null,
        },
      });
    });

    it('should throw ConflictException when email already exists', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);

      await expect(service.register(registerDto)).rejects.toThrow(ConflictException);
    });
  });

  describe('refreshTokens', () => {
    it('should return new tokens with valid refresh token', async () => {
      const payload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: 'tenant-123',
      };
      jwtService.verify.mockReturnValue(payload);
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      jwtService.sign.mockReturnValue('new-token');

      const result = await service.refreshTokens('valid-refresh-token');

      expect(result).toHaveProperty('accessToken');
      expect(result).toHaveProperty('refreshToken');
      expect(result).toHaveProperty('user');
      expect(result).toHaveProperty('expiresIn');
    });

    it('should throw UnauthorizedException when refresh token is invalid', async () => {
      jwtService.verify.mockImplementation(() => {
        throw new Error('Invalid token');
      });

      await expect(service.refreshTokens('invalid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user not found', async () => {
      const payload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: 'tenant-123',
      };
      jwtService.verify.mockReturnValue(payload);
      prismaService.user.findUnique.mockResolvedValue(null);

      await expect(service.refreshTokens('valid-token')).rejects.toThrow(UnauthorizedException);
    });

    it('should throw UnauthorizedException when user is inactive', async () => {
      const payload = {
        sub: 'user-123',
        email: 'test@example.com',
        role: 'business_staff',
        tenantId: 'tenant-123',
      };
      jwtService.verify.mockReturnValue(payload);
      prismaService.user.findUnique.mockResolvedValue({ ...mockUser, active: false });

      await expect(service.refreshTokens('valid-token')).rejects.toThrow(UnauthorizedException);
    });
  });

  describe('updatePasswordByEmail', () => {
    it('should update password successfully', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      prismaService.user.update.mockResolvedValue({
        ...mockUser,
        passwordHash: 'newHashedPassword',
      });

      const result = await service.updatePasswordByEmail('test@example.com', 'newPassword123!');

      expect(result).toBe(true);
      expect(prismaService.user.update).toHaveBeenCalledWith({
        where: { id: 'user-123' },
        data: { passwordHash: 'newHashedPassword' },
      });
    });

    it('should return false when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.updatePasswordByEmail('nonexistent@example.com', 'newPassword');

      expect(result).toBe(false);
    });

    it('should convert email to lowercase', async () => {
      prismaService.user.findUnique.mockResolvedValue(mockUser);
      (bcrypt.hash as jest.Mock).mockResolvedValue('newHashedPassword');
      prismaService.user.update.mockResolvedValue(mockUser);

      await service.updatePasswordByEmail('TEST@EXAMPLE.COM', 'newPassword123!');

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
      });
    });
  });

  describe('userExistsByEmail', () => {
    it('should return true when user exists', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: 'user-123' });

      const result = await service.userExistsByEmail('test@example.com');

      expect(result).toBe(true);
    });

    it('should return false when user does not exist', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.userExistsByEmail('nonexistent@example.com');

      expect(result).toBe(false);
    });

    it('should convert email to lowercase', async () => {
      prismaService.user.findUnique.mockResolvedValue({ id: 'user-123' });

      await service.userExistsByEmail('TEST@EXAMPLE.COM');

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        select: { id: true },
      });
    });
  });

  describe('getUserByEmail', () => {
    it('should return user data when found', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      });

      const result = await service.getUserByEmail('test@example.com');

      expect(result).toEqual({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      });
    });

    it('should return null when user not found', async () => {
      prismaService.user.findUnique.mockResolvedValue(null);

      const result = await service.getUserByEmail('nonexistent@example.com');

      expect(result).toBeNull();
    });

    it('should convert email to lowercase', async () => {
      prismaService.user.findUnique.mockResolvedValue({
        id: 'user-123',
        email: 'test@example.com',
        name: 'Test User',
      });

      await service.getUserByEmail('TEST@EXAMPLE.COM');

      expect(prismaService.user.findUnique).toHaveBeenCalledWith({
        where: { email: 'test@example.com' },
        select: { id: true, email: true, name: true },
      });
    });
  });

  describe('setMfaChallengeCreator', () => {
    it('should set the MFA challenge creator', async () => {
      const mockCreator = jest.fn().mockResolvedValue({ mfaRequired: true });
      service.setMfaChallengeCreator(mockCreator);

      // Test by logging in with MFA enabled user
      const userWithMfa = {
        ...mockUser,
        settings: { mfa: { enabled: true } },
      };
      prismaService.user.findUnique.mockResolvedValue(userWithMfa);
      (bcrypt.compare as jest.Mock).mockResolvedValue(true);

      const loginDto = { email: 'test@example.com', password: 'password123' };
      await service.login(loginDto);

      expect(mockCreator).toHaveBeenCalledWith('user-123', 'test@example.com');
    });
  });
});
