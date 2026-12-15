import test from 'node:test';
import assert from 'node:assert/strict';
import {
  MAX_VIDEO_SIZE_BYTES,
  validateVideoFileMeta,
  buildVideoStoragePath,
  formatVideoDuration,
  formatVideoSizeLabel,
  parseExternalVideoLink,
  resolveVideoPlayback,
} from './videoUpload';

test('validateVideoFileMeta accepts MP4/WebM/MOV and rejects invalid or oversized files', () => {
  assert.equal(
    validateVideoFileMeta({ name: 'Physics_Form3.mp4', type: 'video/mp4', size: 12 * 1024 * 1024 }).valid,
    true
  );
  assert.equal(
    validateVideoFileMeta({ name: 'Chemistry_Lab.webm', type: 'video/webm', size: 5 * 1024 * 1024 }).valid,
    true
  );
  assert.equal(
    validateVideoFileMeta({ name: 'Lesson.pdf', type: 'application/pdf', size: 1024 }).valid,
    false
  );
  assert.equal(
    validateVideoFileMeta({ name: 'Fake.mp4', type: 'image/png', size: 1024 }).valid,
    false
  );
  assert.equal(
    validateVideoFileMeta({ name: 'Empty.mp4', type: 'video/mp4', size: 0 }).valid,
    false
  );
  assert.equal(
    validateVideoFileMeta({ name: 'Huge.mp4', type: 'video/mp4', size: MAX_VIDEO_SIZE_BYTES + 1 }).valid,
    false
  );
});

test('buildVideoStoragePath generates storage-rule compliant video filenames', () => {
  const path = buildVideoStoragePath('../../Newton Laws (2026)!.MP4', 1700000000000);
  assert.equal(path, 'videos/1700000000000_newton-laws-2026.mp4');
  assert.match(path, /^videos\/[0-9]+_[a-z0-9\-]+\.(mp4|webm|mov|m4v|ogg)$/);
});

test('formatVideoDuration and formatVideoSizeLabel format values clearly', () => {
  assert.equal(formatVideoDuration(75), '1:15');
  assert.equal(formatVideoDuration(3665), '1:01:05');
  assert.equal(formatVideoSizeLabel(10 * 1024 * 1024), '10.0 MB');
  assert.equal(formatVideoSizeLabel(512 * 1024), '512 KB');
});

test('parseExternalVideoLink and resolveVideoPlayback support YouTube, Google Drive, Vimeo, and direct MP4 URLs', () => {
  const yt = parseExternalVideoLink('https://youtu.be/dQw4w9WgXcQ');
  assert.equal(yt.valid, true);
  assert.equal(yt.kind, 'youtube');
  assert.equal(yt.youtubeId, 'dQw4w9WgXcQ');

  const drive = parseExternalVideoLink('https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/view?usp=sharing');
  assert.equal(drive.valid, true);
  assert.equal(drive.kind, 'drive');
  assert.equal(drive.videoUrl, 'https://drive.google.com/file/d/1AbCdEfGhIjKlMnOpQrStUv/preview');

  const direct = parseExternalVideoLink('https://firebasestorage.googleapis.com/v0/b/app/o/videos%2F1700_lesson.mp4?alt=media');
  assert.equal(direct.valid, true);
  assert.equal(direct.kind, 'direct');

  assert.deepEqual(resolveVideoPlayback({ youtubeId: 'abc123XYZ00' }), {
    kind: 'youtube',
    src: 'https://www.youtube.com/embed/abc123XYZ00?autoplay=1',
  });
  assert.deepEqual(resolveVideoPlayback({ videoUrl: 'https://cdn.example.com/lesson.mp4' }), {
    kind: 'native',
    src: 'https://cdn.example.com/lesson.mp4',
  });
  assert.deepEqual(resolveVideoPlayback({ videoUrl: 'https://drive.google.com/file/d/1AbCdEfGhIj/view' }), {
    kind: 'iframe',
    src: 'https://drive.google.com/file/d/1AbCdEfGhIj/preview',
  });
});
