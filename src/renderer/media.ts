import type { FFProbeSummary } from '../../electron/media/ffprobe';
import type { GenerateResult } from '../../electron/llm/generateWithRepair';

export type Media = { path: string; url: string; summary: FFProbeSummary };
export type Review = Required<Pick<GenerateResult, 'validation' | 'parsed'>> & GenerateResult & {
  model: string;
  edited?: boolean;
};
export const formats = ['mp4', 'mov', 'mkv', 'webm', 'mp3', 'm4a', 'aac', 'wav', 'flac', 'ogg'];
export const fileName = (path: string) => path.split(/[\\/]/).pop() || '';
export const folder = (path: string) => path.slice(0, -fileName(path).length);
export const extension = (path: string) => fileName(path).match(/\.([^.]+)$/)?.[1].toLowerCase() || '';
export const withFormat = (path: string, format: string) =>
  path ? path.slice(0, extension(path) ? -(extension(path).length + 1) : undefined) + '.' + format : '';

export function suggestOutput(source: string, dir: string, format: string) {
  if (!source) return '';
  const base = fileName(source).replace(/\.[^.]+$/, '');
  const sep = source.includes('\\') ? '\\' : '/';
  return (dir ? dir.replace(/[\\/]$/, '') + sep : folder(source)) + base + '_export.' + format;
}

export function clock(seconds = 0) {
  const whole = Math.max(0, Math.floor(seconds));
  const pad = (n: number) => String(n).padStart(2, '0');
  return (whole >= 3600 ? Math.floor(whole / 3600) + ':' : '') + pad(Math.floor(whole / 60) % 60) + ':' + pad(whole % 60);
}

export function duration(seconds?: number) {
  if (seconds == null) return 'Unknown';
  if (seconds < 1) return '< 1 sec';
  const n = Math.round(seconds);
  return [n >= 3600 && Math.floor(n / 3600) + ' hr', n % 3600 >= 60 && Math.floor(n / 60) % 60 + ' min',
    n % 60 > 0 && n % 60 + ' sec'].filter(Boolean).join(' ');
}

export function fileSize(bytes: number) {
  const unit = Math.min(4, Math.floor(Math.log10(Math.max(1, bytes)) / 3));
  return Number((bytes / 1000 ** unit).toFixed(1)) + ' ' + ['B', 'KB', 'MB', 'GB', 'TB'][unit];
}

const codecs: Record<string, string> = {
  h264: 'H.264', libx264: 'H.264', libx265: 'HEVC', libvpx: 'VP8', 'libvpx-vp9': 'VP9',
  libopus: 'Opus', libmp3lame: 'MP3', libvorbis: 'Vorbis', 'libaom-av1': 'AV1', libsvtav1: 'AV1',
  libfdk_aac: 'AAC', prores: 'ProRes'
};
const codec = (value: string) => codecs[value] || value.toUpperCase();
const dimensions = (w?: number, h?: number) => w && h ? w + ' × ' + h : '';

export function metadata({ video: [v], audio: [a] }: FFProbeSummary) {
  const [n, d] = v?.fps?.split('/').map(Number) || [];
  const rate = n / (d ?? 1);
  return [
    dimensions(v?.width, v?.height),
    rate > 0 && Number.isFinite(rate) && Number(rate.toFixed(2)) + ' fps',
    v && codec(v.codec), a && codec(a.codec),
    !v && a?.sampleRate && (a.sampleRate / 1000) + ' kHz',
    !v && a?.channels && (a.channels === 2 ? 'Stereo' : a.channels + ' ch')
  ].filter(Boolean);
}

export function audioOutput(files: Media[], output: string, args: string[]) {
  return args.includes('-vn') || ['mp3', 'm4a', 'aac', 'wav', 'flac'].includes(extension(output))
    || files.every(f => !f.summary.video.length);
}

// Leave complex filters and implicit encoder choices to FFmpeg.
export function comparison(files: Media[], output: string, args: string[]) {
  const { path, summary: { video: [v], audio: [a] } } = files[0];
  const noVideo = audioOutput(files, output, args);
  const simple = files.length === 1 && !args.includes('-filter_complex') && !args.includes('-map');
  const option = (...flags: string[]) => {
    const index = args.findLastIndex(arg => flags.includes(arg));
    return index >= 0 ? args[index + 1] : undefined;
  };
  const predict = (kind: 'video' | 'audio', source?: string) => {
    const video = kind === 'video';
    if (video ? noVideo : args.includes('-an')) return 'Removed';
    if (!source && simple) return 'None';
    const encoder = option('-c', video ? '-c:v' : '-c:a', video ? '-vcodec' : '-acodec');
    if (!encoder) return 'Automatic';
    if (encoder === 'copy') return simple && source ? codec(source) + ' (copy)' : 'Copy';
    return codec(encoder);
  };
  const size = dimensions(v?.width, v?.height);
  const scale = option('-vf');
  const resize = option('-s', '-s:v');
  const target = scale?.match(/^scale=(-?\d+):(-?\d+)$/) ?? resize?.match(/^(\d+)x(\d+)$/);
  let resolution = simple && !scale && !resize ? size : 'See command';
  if (noVideo) resolution = 'Removed';
  else if (target && !(scale && resize)) {
    let [, w, h] = target.map(Number);
    if (simple && v?.width && v.height) {
      if (w < 0 && h > 0) w = Math.round(h * v.width / v.height / -w) * -w;
      if (h < 0 && w > 0) h = Math.round(w * v.height / v.width / -h) * -h;
    }
    if (w > 0 && h > 0) resolution = dimensions(w, h);
  }
  return [
    ['Format', extension(path).toUpperCase(), extension(output).toUpperCase()],
    ...(v ? [['Resolution', size, resolution], ['Video', codec(v.codec), predict('video', v.codec)]] : []),
    ['Audio', a ? codec(a.codec) : 'None', predict('audio', a?.codec)]
  ];
}
