import { FFmpeg } from '@ffmpeg/ffmpeg';
import workerSource from 'ffmpeg-worker-source';

// A Blob worker cannot import the core from a file URL. Keep the CDN pin in sync with @ffmpeg/core.
const CORE_URL = location.protocol === 'file:' ? 'https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.10/dist/esm/ffmpeg-core.js'
  : new URL('./vendor/ffmpeg-core.js', document.baseURI).href;
// Uppercase V skips cover art. Silent videos are valid, but MP3 extraction requires audio.
const VIDEO_STREAMS = ['-map', '0:V:0', '-map', '0:a:0?'];

const FORMATS = {
  mp4: {
    type: 'video/mp4',
    // Pad odd dimensions for 4:2:0 chroma without cropping or stretching the frame.
    args: [...VIDEO_STREAMS, '-vf', 'pad=ceil(iw/2)*2:ceil(ih/2)*2', '-c:v', 'libx264',
      '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-movflags', '+faststart'],
  },
  webm: {
    type: 'video/webm',
    args: [...VIDEO_STREAMS, '-c:v', 'libvpx', '-deadline', 'realtime', '-cpu-used', '4',
      '-crf', '10', '-b:v', '2M', '-pix_fmt', 'yuv420p', '-c:a', 'libopus'],
  },
  mp3: {
    type: 'audio/mpeg',
    args: ['-map', '0:a:0', '-vn', '-c:a', 'libmp3lame', '-q:a', '2', '-ac', '2'],
  },
};

export class VideoEngineLoadError extends Error {}

export async function convertVideo(file, fmt, { signal, onReady }) {
  const { type, args } = FORMATS[fmt];
  const ffmpeg = new FFmpeg();
  const workerURL = URL.createObjectURL(new Blob([workerSource], { type: 'text/javascript' }));
  const stop = () => ffmpeg.terminate();
  signal.addEventListener('abort', stop, { once: true });

  let missingAudio = false;
  if (fmt === 'mp3') {
    ffmpeg.on('log', ({ message }) => {
      if (message.includes("Stream map '0:a:0' matches no streams")) missingAudio = true;
    });
  }

  try {
    signal.throwIfAborted();
    try {
      await ffmpeg.load({ classWorkerURL: workerURL, coreURL: CORE_URL }, { signal: AbortSignal.timeout(120_000) });
    } catch (error) {
      signal.throwIfAborted();
      throw new VideoEngineLoadError('Could not load the video converter. Check your connection and retry.', { cause: error });
    }
    onReady();

    const input = new Uint8Array(await file.arrayBuffer());
    signal.throwIfAborted();
    await ffmpeg.writeFile('input', input);
    const outputPath = `output.${fmt}`;
    const code = await ffmpeg.exec(['-nostdin', '-i', 'input', ...args, outputPath]);
    if (missingAudio) throw new Error('This video has no audio track to extract.');
    if (code !== 0) throw new Error('Could not convert this video. The file may be damaged or use an unsupported codec.');
    const output = await ffmpeg.readFile(outputPath);
    if (!output.byteLength) throw new Error('The conversion produced an empty file.');
    return new Blob([output], { type });
  } finally {
    signal.removeEventListener('abort', stop);
    stop();
    URL.revokeObjectURL(workerURL);
  }
}
