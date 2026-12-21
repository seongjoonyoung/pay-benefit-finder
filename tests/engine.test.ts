import { describe, expect, it } from 'vitest';
import { findBestPayments } from '../engine';

describe('findBestPayments', () => {
  it('구현 전에는 빈 결과를 돌려준다', () => {
    expect(findBestPayments()).toEqual([]);
  });
});
