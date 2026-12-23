import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { canonicalizeRow, checksumRows, sha256Hex, utf8Bytes } from '@/lib/checksum';
import {
  isPortableOwnerFingerprint,
  PORTABLE_OWNER_DOMAIN,
  portableOwnerFingerprint,
} from '@/lib/portableOwnerFingerprint';

describe('lib/checksum SHA-256 and canonical row hashing', () => {
  it('matches standard NIST FIPS 180-4 SHA-256 vectors and handles UTF-8 surrogate pairs', () => {
    assert.equal(sha256Hex(''), 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855');
    assert.equal(
      sha256Hex('abc'),
      'ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad',
    );
    assert.equal(
      sha256Hex('abcdbcdecdefdefgefghfghighijhijkijkljklmklmnlmnomnopnopq'),
      '248d6a61d20638b8e5c026930c3e6039a33ce45964ff2167f6ecedd419db06c1',
    );
    // 4-byte UTF-8 emoji encoding (U+1F331 seedling -> F0 9F 8C B1)
    assert.deepEqual(utf8Bytes('🌱'), [0xf0, 0x9f, 0x8c, 0xb1]);
    assert.equal(sha256Hex('🌱').length, 64);
  });

  it('canonicalizes rows in fixed column order and normalizes undefined to null', () => {
    const a = canonicalizeRow({ b: 2, a: 1, extra: 'ignored' }, ['a', 'b', 'c']);
    const b = canonicalizeRow({ c: undefined, a: 1, b: 2 }, ['a', 'b', 'c']);
    assert.equal(a, '{"a":1,"b":2,"c":null}');
    assert.equal(a, b);
  });

  it('produces order-independent, tamper-sensitive checksumRows digests', () => {
    const columns = ['id', 'title', 'completed'];
    const row1 = { id: 'todo_1_aaaaaaaa', title: 'Alpha', completed: 0 };
    const row2 = { id: 'todo_2_bbbbbbbb', title: 'Beta', completed: 1 };

    const forward = checksumRows([row1, row2], columns);
    const reversed = checksumRows([row2, row1], columns);
    assert.equal(forward.count, 2);
    assert.equal(forward.checksum, reversed.checksum);

    const tampered = checksumRows([{ ...row1, completed: 1 }, row2], columns);
    assert.notEqual(tampered.checksum, forward.checksum);
  });
});

describe('lib/portableOwnerFingerprint', () => {
  it('computes domain-separated 64-hex fingerprints without exposing raw UUIDs', () => {
    const uid = '11111111-2222-4333-8444-555555555555';
    const fp = portableOwnerFingerprint(uid);
    assert.equal(isPortableOwnerFingerprint(fp), true);
    assert.equal(fp, sha256Hex(PORTABLE_OWNER_DOMAIN + uid));
    assert.notEqual(fp, sha256Hex(uid));
    assert.equal(isPortableOwnerFingerprint(fp.toUpperCase()), false);
    assert.equal(isPortableOwnerFingerprint('short'), false);
    assert.equal(isPortableOwnerFingerprint(null), false);
  });
});
