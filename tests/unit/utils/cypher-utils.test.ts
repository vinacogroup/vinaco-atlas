import { describe, it, expect } from 'vitest';
import { escapeCypherString, sanitizeIdentifier } from '../../../src/utils/cypher-utils.js';

describe('Cypher Utilities', () => {
  describe('escapeCypherString', () => {
    it('should escape single quotes', () => {
      const input = "test'string";
      const escaped = escapeCypherString(input);
      expect(escaped).toBe("test\\'string");
    });

    it('should escape double quotes', () => {
      const input = 'test"string';
      const escaped = escapeCypherString(input);
      expect(escaped).toBe('test\\"string');
    });

    it('should escape backslashes', () => {
      const input = 'test\\string';
      const escaped = escapeCypherString(input);
      expect(escaped).toBe('test\\\\string');
    });

    it('should escape newlines', () => {
      const input = 'test\nstring';
      const escaped = escapeCypherString(input);
      expect(escaped).toBe('test\\nstring');
    });

    it('should escape carriage returns', () => {
      const input = 'test\rstring';
      const escaped = escapeCypherString(input);
      expect(escaped).toBe('test\\rstring');
    });

    it('should escape tabs', () => {
      const input = 'test\tstring';
      const escaped = escapeCypherString(input);
      expect(escaped).toBe('test\\tstring');
    });

    it('should handle mixed special characters', () => {
      const input = "test'string\"with\\backslash\nnewline";
      const escaped = escapeCypherString(input);
      expect(escaped).toBe("test\\'string\\\"with\\\\backslash\\nnewline");
    });
  });

  describe('sanitizeIdentifier', () => {
    it('should replace non-alphanumeric characters with underscore', () => {
      const input = 'invalid-identifier.with$dots';
      const sanitized = sanitizeIdentifier(input);
      expect(sanitized).toBe('invalid_identifier_with_dots');
    });

    it('should preserve alphanumeric characters', () => {
      const input = 'validIdentifier123';
      const sanitized = sanitizeIdentifier(input);
      expect(sanitized).toBe('validIdentifier123');
    });

    it('should handle mixed valid and invalid characters', () => {
      const input = 'my-valid_Identifie$r123!';
      const sanitized = sanitizeIdentifier(input);
      expect(sanitized).toBe('my_valid_Identifie_r123_');
    });
  });
});