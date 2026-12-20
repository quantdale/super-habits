"""Cache corruption controls; never touch real references or publication directories."""

import unittest
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from unittest.mock import patch

from . import batch_m6 as batch
from . import video_extractor as extractor
from .content_cache import digest, read_record, write_record


class ContentCacheTest(unittest.TestCase):
    def setUp(self):
        tmp = TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.root = Path(tmp.name)
        self.video = self.root / 'test.mp4'
        self.video.write_bytes(b'first')
        self.spec = {'animId': 'probe', 'videoFiles': [str(self.video)]}

    def test_same_name_and_size_new_content_and_settings(self):
        before = extractor.bundle_key(self.spec, 'model')
        self.assertNotEqual(before, extractor.bundle_key(self.spec, 'model-v2'))
        self.assertNotEqual(before, extractor.bundle_key(dict(self.spec, rate=2), 'model'))
        self.video.write_bytes(b'other')
        self.assertNotEqual(before, extractor.bundle_key(self.spec, 'model'))
        self.assertNotEqual(batch._compiler_key(96, 96), batch._compiler_key(96, 192))

    def test_malformed_and_changed_record(self):
        path = self.root / 'result.json'
        path.write_bytes(b'{')
        self.assertIsNone(read_record(path, 'key'))
        write_record(path, 'key', {'passed': False})
        self.assertIsNone(read_record(path, 'stale'))
        path.write_bytes(path.read_bytes().replace(b'false', b'true'))
        self.assertIsNone(read_record(path, 'key'))

    def test_blob_and_pose_must_both_match(self):
        blob = self.root / 'probe.shanim'
        blob.write_bytes(b'original')
        pose = self.root / 'probe_bundle.json'
        write_record(pose, 'pose', {'sample': 0})
        write_record(self.root / 'probe.json', 'key', {
            'animId': 'probe', 'sourceLane': 'lane1_video',
            'blobSha256': sha256(blob.read_bytes()).hexdigest(), 'bundleSha256': digest({'sample': 0}),
        })
        with patch.object(batch, 'M6_CACHE_DIR', self.root), patch.object(extractor, 'POSE_CACHE_DIR', self.root):
            self.assertIsNotNone(batch._read_cached_exercise(self.spec, 'key', 'pose'))
            write_record(pose, 'pose', {'sample': 1})
            self.assertIsNone(batch._read_cached_exercise(self.spec, 'key', 'pose'))
            write_record(pose, 'pose', {'sample': 0})
            blob.write_bytes(b'modified')
            self.assertIsNone(batch._read_cached_exercise(self.spec, 'key', 'pose'))

    def test_missing_entry_refuses_publication(self):
        specs = {'probe': self.spec}
        with (
            patch.object(batch, 'M6_CACHE_DIR', self.root),
            patch.object(batch, 'read_object', return_value={'exercises': specs}),
            patch.object(batch, 'pose_environment', return_value='model'),
            patch.object(batch, 'build_packs_and_manifest') as publish,
        ):
            with self.assertRaisesRegex(RuntimeError, 'stale'):
                batch.finalize_all_256(specs)
            publish.assert_not_called()
