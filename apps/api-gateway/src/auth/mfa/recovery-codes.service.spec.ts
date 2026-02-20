import 'reflect-metadata';
import { Test, TestingModule } from '@nestjs/testing';
import * as bcrypt from 'bcryptjs';
import {
  RecoveryCodesService,
  RecoveryCodePair,
  StoredRecoveryCode,
} from './recovery-codes.service.js';

// ============================================================================
// MOCK DATA
// ============================================================================

const mockPlaintextCode = 'ABCD-1234';
const mockHashedCode = bcrypt.hashSync(mockPlaintextCode, 10);

const mockStoredCodes: StoredRecoveryCode[] = [
  { hash: mockHashedCode, used: false },
  { hash: bcrypt.hashSync('EFGH-5678', 10), used: false },
  { hash: bcrypt.hashSync('IJKL-9012', 10), used: true, usedAt: new Date().toISOString() },
];

// ============================================================================
// TEST SUITE
// ============================================================================

describe('RecoveryCodesService', () => {
  let service: RecoveryCodesService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [RecoveryCodesService],
    }).compile();

    service = module.get<RecoveryCodesService>(RecoveryCodesService);
  });

  // ==========================================================================
  // GENERATE RECOVERY CODES
  // ==========================================================================

  describe('generateRecoveryCodes', () => {
    it('should generate 10 recovery codes', async () => {
      const codes = await service.generateRecoveryCodes();

      expect(codes).toHaveLength(10);
    });

    it('should return codes with plaintext and hash', async () => {
      const codes = await service.generateRecoveryCodes();

      codes.forEach((code) => {
        expect(code.plaintext).toBeDefined();
        expect(code.hash).toBeDefined();
      });
    });

    it('should generate codes in XXXX-XXXX format', async () => {
      const codes = await service.generateRecoveryCodes();

      codes.forEach((code) => {
        expect(code.plaintext).toMatch(/^[A-Z0-9]{4}-[A-Z0-9]{4}$/);
      });
    });

    it('should exclude confusing characters (0, O, 1, I, L)', async () => {
      const codes = await service.generateRecoveryCodes();
      const confusingChars = ['0', 'O', '1', 'I', 'L'];

      codes.forEach((code) => {
        confusingChars.forEach((char) => {
          expect(code.plaintext).not.toContain(char);
        });
      });
    });

    it('should generate unique codes', async () => {
      const codes = await service.generateRecoveryCodes();
      const plaintexts = codes.map((c) => c.plaintext);
      const uniquePlaintexts = new Set(plaintexts);

      expect(uniquePlaintexts.size).toBe(plaintexts.length);
    });

    it('should generate different codes each time', async () => {
      const codes1 = await service.generateRecoveryCodes();
      const codes2 = await service.generateRecoveryCodes();

      const plaintexts1 = codes1.map((c) => c.plaintext);
      const plaintexts2 = codes2.map((c) => c.plaintext);

      // Very unlikely to have any overlap
      const overlap = plaintexts1.filter((p) => plaintexts2.includes(p));
      expect(overlap.length).toBeLessThan(plaintexts1.length);
    });

    it('should hash codes with bcrypt', async () => {
      const codes = await service.generateRecoveryCodes();

      for (const code of codes) {
        // bcrypt hashes start with $2a$ or $2b$
        expect(code.hash).toMatch(/^\$2[ab]\$/);

        // Verify the hash matches the plaintext
        const isMatch = await bcrypt.compare(code.plaintext, code.hash);
        expect(isMatch).toBe(true);
      }
    });
  });

  // ==========================================================================
  // VALIDATE RECOVERY CODE
  // ==========================================================================

  describe('validateRecoveryCode', () => {
    it('should return index for valid unused code', async () => {
      const result = await service.validateRecoveryCode(mockPlaintextCode, mockStoredCodes);

      expect(result).toBe(0);
    });

    it('should return -1 for invalid code', async () => {
      const result = await service.validateRecoveryCode('INVALID-CODE', mockStoredCodes);

      expect(result).toBe(-1);
    });

    it('should return -1 for already used code', async () => {
      // The third code is marked as used
      const usedCode = 'IJKL-9012';
      const result = await service.validateRecoveryCode(usedCode, mockStoredCodes);

      expect(result).toBe(-1);
    });

    it('should handle case-insensitive input', async () => {
      const result = await service.validateRecoveryCode(
        mockPlaintextCode.toLowerCase(),
        mockStoredCodes,
      );

      expect(result).toBe(0);
    });

    it('should handle input with whitespace', async () => {
      const result = await service.validateRecoveryCode(
        ' ABCD - 1234 ',
        mockStoredCodes,
      );

      expect(result).toBe(0);
    });

    it('should return -1 for empty stored codes', async () => {
      const result = await service.validateRecoveryCode(mockPlaintextCode, []);

      expect(result).toBe(-1);
    });

    it('should return -1 when all codes are used', async () => {
      const allUsedCodes: StoredRecoveryCode[] = mockStoredCodes.map((code) => ({
        ...code,
        used: true,
        usedAt: new Date().toISOString(),
      }));

      const result = await service.validateRecoveryCode(mockPlaintextCode, allUsedCodes);

      expect(result).toBe(-1);
    });
  });

  // ==========================================================================
  // MARK CODE AS USED
  // ==========================================================================

  describe('markCodeAsUsed', () => {
    it('should mark code as used at specified index', () => {
      const codes = [...mockStoredCodes];
      const result = service.markCodeAsUsed(codes, 0);

      expect(result[0].used).toBe(true);
      expect(result[0].usedAt).toBeDefined();
    });

    it('should not modify original array', () => {
      const originalCodes = [...mockStoredCodes];
      const result = service.markCodeAsUsed(originalCodes, 0);

      // Original should be unchanged
      expect(mockStoredCodes[0].used).toBe(false);
      expect(result).not.toBe(originalCodes);
    });

    it('should throw error for negative index', () => {
      expect(() => service.markCodeAsUsed(mockStoredCodes, -1)).toThrow(
        'Invalid recovery code index',
      );
    });

    it('should throw error for out of bounds index', () => {
      expect(() => service.markCodeAsUsed(mockStoredCodes, 100)).toThrow(
        'Invalid recovery code index',
      );
    });

    it('should set usedAt to ISO date string', () => {
      const result = service.markCodeAsUsed(mockStoredCodes, 0);

      expect(result[0].usedAt).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}.\d{3}Z$/,
      );
    });
  });

  // ==========================================================================
  // COUNT REMAINING CODES
  // ==========================================================================

  describe('countRemainingCodes', () => {
    it('should count unused codes correctly', () => {
      const count = service.countRemainingCodes(mockStoredCodes);

      expect(count).toBe(2); // 2 unused, 1 used
    });

    it('should return 0 when all codes are used', () => {
      const allUsedCodes: StoredRecoveryCode[] = mockStoredCodes.map((code) => ({
        ...code,
        used: true,
      }));

      const count = service.countRemainingCodes(allUsedCodes);

      expect(count).toBe(0);
    });

    it('should return total count when none are used', () => {
      const noneUsedCodes: StoredRecoveryCode[] = mockStoredCodes.map((code) => ({
        ...code,
        used: false,
      }));

      const count = service.countRemainingCodes(noneUsedCodes);

      expect(count).toBe(3);
    });

    it('should return 0 for empty array', () => {
      const count = service.countRemainingCodes([]);

      expect(count).toBe(0);
    });
  });

  // ==========================================================================
  // PREPARE FOR STORAGE
  // ==========================================================================

  describe('prepareForStorage', () => {
    it('should convert code pairs to storage format', async () => {
      const codePairs = await service.generateRecoveryCodes();
      const storedCodes = service.prepareForStorage(codePairs);

      expect(storedCodes).toHaveLength(codePairs.length);
      storedCodes.forEach((stored, i) => {
        expect(stored.hash).toBe(codePairs[i].hash);
        expect(stored.used).toBe(false);
        expect(stored.usedAt).toBeUndefined();
      });
    });

    it('should strip plaintext from output', async () => {
      const codePairs: RecoveryCodePair[] = [
        { plaintext: 'ABCD-1234', hash: 'hash1' },
      ];

      const storedCodes = service.prepareForStorage(codePairs);

      expect((storedCodes[0] as unknown as RecoveryCodePair).plaintext).toBeUndefined();
    });
  });

  // ==========================================================================
  // EXTRACT PLAINTEXT CODES
  // ==========================================================================

  describe('extractPlaintextCodes', () => {
    it('should extract only plaintext codes', async () => {
      const codePairs = await service.generateRecoveryCodes();
      const plaintexts = service.extractPlaintextCodes(codePairs);

      expect(plaintexts).toHaveLength(codePairs.length);
      plaintexts.forEach((plaintext, i) => {
        expect(plaintext).toBe(codePairs[i].plaintext);
      });
    });

    it('should return array of strings', async () => {
      const codePairs: RecoveryCodePair[] = [
        { plaintext: 'ABCD-1234', hash: 'hash1' },
        { plaintext: 'EFGH-5678', hash: 'hash2' },
      ];

      const plaintexts = service.extractPlaintextCodes(codePairs);

      expect(plaintexts).toEqual(['ABCD-1234', 'EFGH-5678']);
    });
  });

  // ==========================================================================
  // FULL FLOW INTEGRATION
  // ==========================================================================

  describe('full flow integration', () => {
    it('should support generate -> store -> validate -> use flow', async () => {
      // 1. Generate codes
      const codePairs = await service.generateRecoveryCodes();
      expect(codePairs.length).toBeGreaterThan(0);

      // 2. Prepare for storage
      let storedCodes = service.prepareForStorage(codePairs);
      expect(service.countRemainingCodes(storedCodes)).toBe(10);

      // 3. Get plaintext to show user
      const plaintexts = service.extractPlaintextCodes(codePairs);
      expect(plaintexts.length).toBe(10);

      // 4. User enters a code
      const userInput = plaintexts[0];
      const index = await service.validateRecoveryCode(userInput, storedCodes);
      expect(index).toBe(0);

      // 5. Mark code as used
      storedCodes = service.markCodeAsUsed(storedCodes, index);
      expect(storedCodes[0].used).toBe(true);
      expect(service.countRemainingCodes(storedCodes)).toBe(9);

      // 6. Same code should no longer work
      const secondAttempt = await service.validateRecoveryCode(userInput, storedCodes);
      expect(secondAttempt).toBe(-1);
    });
  });
});
