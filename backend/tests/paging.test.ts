import test from 'node:test';
import assert from 'node:assert/strict';
import { readPageRequest, clampPage, pageResult, endOfDayIfDateOnly, DEFAULT_PAGE_SIZE, MAX_PAGE_SIZE } from '../src/paging';

test('paging is opt-in: no ?page= means the old unpaged response', () => {
  assert.equal(readPageRequest({}), null);
  assert.equal(readPageRequest({ pageSize: '25' }), null);
  assert.equal(readPageRequest({ page: '' }), null);
});

test('page and page size are read and made safe', () => {
  assert.deepEqual(readPageRequest({ page: '2', pageSize: '25' }), { page: 2, pageSize: 25 });
  assert.deepEqual(readPageRequest({ page: '0' }), { page: 1, pageSize: DEFAULT_PAGE_SIZE });
  assert.deepEqual(readPageRequest({ page: 'abc', pageSize: 'x' }), { page: 1, pageSize: DEFAULT_PAGE_SIZE });
  assert.deepEqual(readPageRequest({ page: '1', pageSize: '5000' }), { page: 1, pageSize: MAX_PAGE_SIZE });
  assert.deepEqual(readPageRequest({ page: '1', pageSize: '3' }), { page: 1, pageSize: 3 });
});

test('a page past the end is pulled back to the last page', () => {
  assert.deepEqual(clampPage({ page: 4, pageSize: 10 }, 26), { page: 3, pageSize: 10, totalPages: 3, skip: 20 });
  assert.deepEqual(clampPage({ page: 3, pageSize: 10 }, 0), { page: 1, pageSize: 10, totalPages: 1, skip: 0 });
  assert.deepEqual(clampPage({ page: 1, pageSize: 10 }, 10), { page: 1, pageSize: 10, totalPages: 1, skip: 0 });
  assert.equal(clampPage({ page: 2, pageSize: 10 }, 11).skip, 10);
});

test('page result carries totals for "1 to 10 of 26" and "Page 1 of 3"', () => {
  const r = pageResult(['a'], 26, { page: 1, pageSize: 10 });
  assert.equal(r.total, 26); assert.equal(r.totalPages, 3); assert.equal(r.page, 1);
  const big = pageResult([], 10000, { page: 1000, pageSize: 10 });
  assert.equal(big.totalPages, 1000); assert.equal(big.page, 1000);
});

test('a date-only end date includes the whole day', () => {
  assert.equal(endOfDayIfDateOnly('2026-12-10').toISOString(), '2026-12-10T23:59:59.999Z');
  assert.equal(endOfDayIfDateOnly('2026-12-10T08:00:00.000Z').toISOString(), '2026-12-10T08:00:00.000Z');
});
