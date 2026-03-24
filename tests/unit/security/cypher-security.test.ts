import { describe, it, expect } from 'vitest';
import { escapeCypherString, sanitizeIdentifier } from '../../../src/utils/cypher-utils.js';

describe('Security Tests', () => {
  describe('SQL Injection Prevention', () => {
    it('should properly escape malicious Cypher strings', () => {
      // Test cases that could potentially be used for injection
      const maliciousInputs = [
        "' OR 1=1 --",
        "'; DROP TABLE --",
        "' UNION SELECT * FROM --",
        "' MATCH (n) DETACH DELETE n --",
        "' CREATE INDEX ON :User(email) --",
        '" RETURN 1 AS x UNION RETURN 2 AS x --',
      ];

      for (const input of maliciousInputs) {
        const escaped = escapeCypherString(input);
        if (input.includes("'")) {
          expect(escaped).toContain("\\'");
        }
        if (input.includes('"')) {
          expect(escaped).toContain('\\"');
        }
      }
    });

    it('should escape all dangerous characters', () => {
      const dangerousString = "'; DROP TABLE Users; --";
      const escaped = escapeCypherString(dangerousString);
      
      expect(escaped).toBe("\\'; DROP TABLE Users; --");
    });

    it('should handle nested quotes', () => {
      const nestedQuotes = `"test'string" and 'test"string'`;
      const escaped = escapeCypherString(nestedQuotes);
      
      expect(escaped).toContain('\\"');
      expect(escaped).toContain("\\'");
    });

    it('should escape newlines and other control characters', () => {
      const stringWithControlChars = "test\nstring\rwith\tcontrol";
      const escaped = escapeCypherString(stringWithControlChars);
      
      expect(escaped).toBe('test\\nstring\\rwith\\tcontrol');
    });

    it('should not allow Cypher injection in identifiers', () => {
      const maliciousIdentifier = "name) RETURN (n";
      const sanitized = sanitizeIdentifier(maliciousIdentifier);
      
      expect(sanitized).toBe("name__RETURN__n");
    });
  });

  describe('Input Validation', () => {
    it('should reject empty query strings', () => {
      expect(() => {
        escapeCypherString(null as any);
      }).toThrow();

      expect(() => {
        escapeCypherString(undefined as any);
      }).toThrow();
    });

    it('should handle Unicode characters properly', () => {
      const unicodeString = "tëst'ünïcödé";
      const escaped = escapeCypherString(unicodeString);
      
      expect(escaped).toContain("tëst");
      expect(escaped).toContain("\\'");
    });

    it('should handle very long strings', () => {
      const longString = 'a'.repeat(10000) + "'";
      const escaped = escapeCypherString(longString);
      
      expect(escaped.length).toBeGreaterThan(10000);
      expect(escaped.endsWith("\\'")).toBe(true);
    });
  });

  describe('Sanitize Identifier', () => {
    it('should only allow alphanumeric characters and underscores', () => {
      const testCases = [
        { input: 'normalIdentifier', expected: 'normalIdentifier' },
        { input: 'identifier-with-dashes', expected: 'identifier_with_dashes' },
        { input: 'identifier.with.dots', expected: 'identifier_with_dots' },
        { input: 'identifier$with$symbols', expected: 'identifier_with_symbols' },
        { input: 'identifier123', expected: 'identifier123' },
        { input: '123identifier', expected: '123identifier' },
      ];

      for (const testCase of testCases) {
        const result = sanitizeIdentifier(testCase.input);
        expect(result).toBe(testCase.expected);
      }
    });

    it('should handle empty and null inputs', () => {
      expect(sanitizeIdentifier('')).toBe('');
      expect(sanitizeIdentifier('_')).toBe('_');
    });
  });
});