import { normalize } from 'path';

export const normalizePath = (p: string) => normalize(p);

export const isBlockedProtocol = (token: string) => {
  const lower = token.toLowerCase();
  if (lower.includes('://')) return true;
  const protocols = ['http:', 'https:', 'rtsp:', 'udp:', 'srt:', 'pipe:'];
  if (protocols.some((p) => lower.startsWith(p))) return true;
  if (lower === '-' || lower.startsWith('pipe:')) return true;
  return false;
};

export const isBlockedDevice = (token: string) => {
  const lower = token.toLowerCase();
  const devices = [
    'v4l2',
    'alsa',
    'avfoundation',
    'dshow',
    'x11grab',
    'gdigrab',
    'pulse',
    'decklink',
    'lavfi'
  ];
  return devices.some((d) => lower.includes(d));
};

export const isBlockedMultiFile = (token: string) => {
  const lower = token.toLowerCase();
  const blocked = ['hls', 'dash', 'segment', 'tee', 'image2'];
  if (blocked.includes(lower)) return true;
  if (lower.startsWith('-f')) return false;
  return blocked.some((b) => lower.includes(b));
};

export const isBlockedFlag = (token: string) => {
  const lower = token.toLowerCase();
  return lower === '-report' || lower === '-progress';
};
