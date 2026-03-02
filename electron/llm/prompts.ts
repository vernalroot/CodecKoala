import type { FFProbeSummary } from '../media/ffprobe';

export const systemPrompt = `You are an assistant that returns ONLY strict JSON. No markdown, no extra text.\n\nReturn JSON with EXACT keys:\n{\n  "command": string,\n  "explanation": string,\n  "assumptions": string[],\n  "warnings": string[]\n}\nNo additional keys.\n\nConstraints:\n- Do not include -y or -n in the command.\n- Do not use URLs or protocols (http, https, rtsp, udp, srt, pipe).\n- Do not use device inputs (v4l2, alsa, avfoundation, dshow, x11grab, gdigrab).\n- Single output only.\n- Do not use multi-file writers (hls, dash, segment, tee, image2) or related flags.\n- Do not use -report or -progress.\n- The command MUST start with ffmpeg and include -i for each input path provided.\n- The final output path must equal the provided output path.\n\nIf you are unsure, make conservative assumptions and include them in assumptions.`;

export const buildUserPrompt = (params: {
  instruction: string;
  inputs: string[];
  output: string;
  summaries?: Record<string, FFProbeSummary>;
}) => {
  const summaryLines = params.summaries
    ? Object.entries(params.summaries)
        .map(([path, summary]) => {
          const parts: string[] = [];
          if (summary.duration) parts.push(`duration=${summary.duration}s`);
          if (summary.video.length > 0) {
            parts.push(
              `video=${summary.video
                .map((v) => `${v.codec} ${v.width || '?'}x${v.height || '?'} ${v.fps || ''}`)
                .join('; ')}`
            );
          }
          if (summary.audio.length > 0) {
            parts.push(
              `audio=${summary.audio
                .map((a) => `${a.codec} ${a.sampleRate || '?'}Hz ${a.channels || '?'}ch`)
                .join('; ')}`
            );
          }
          return `- ${path}: ${parts.join(' | ')}`;
        })
        .join('\n')
    : '';

  return `Instruction:\n${params.instruction}\n\nInputs (verbatim paths):\n${params.inputs.map((i) => `- ${i}`).join('\n')}\n\nOutput (verbatim path):\n${params.output}\n\nFFprobe summaries (optional):\n${summaryLines || '(none)'}\n\nRemember constraints. Return JSON only.`;
};

export const buildRepairPrompt = (params: {
  instruction: string;
  inputs: string[];
  output: string;
  blockedReasons: string[];
  priorOutput: string;
}) => {
  return `The previous output was invalid or blocked.\n\nReasons:\n${params.blockedReasons
    .map((r) => `- ${r}`)
    .join('\n')}\n\nPrevious raw output:\n${params.priorOutput}\n\nInstruction:\n${params.instruction}\n\nInputs (verbatim paths):\n${params.inputs.map((i) => `- ${i}`).join('\n')}\n\nOutput (verbatim path):\n${params.output}\n\nReturn strict JSON only, with exact keys, and obey all constraints.`;
};
