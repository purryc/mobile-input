import { ArtifactVoice } from "../artifact-voice";
export type {ArtifactVoiceMode as PosterVoiceMode} from "../artifact-voice";

// Only the archived poster editor uses this legacy completion policy.
export class PosterVoice extends ArtifactVoice {
  constructor(...[factory,sink]:ConstructorParameters<typeof ArtifactVoice>) {
    super(factory,{...sink,waitForMore:unfinishedInstruction});
  }
}

// Incomplete values may be finalized by ASR, but must never become artifact text.
export function unfinishedInstruction(text: string) {
  return /(?:改成|改为|换成|换为|设为|写成|写为|增加|添加|change\s+.+\s+to|replace\s+.+\s+with)[\s。.…！!?？「『“"']*$/i.test(
    text.trim(),
  );
}
