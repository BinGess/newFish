import ryukinCutout from './assets/ryukin-cutout.webp?inline';
import vermilionCutout from './assets/vermilion-cutout.webp?inline';
import inkCutout from './assets/ink-cutout.webp?inline';
import ryukinSkin from './assets/ryukin-skin.webp?inline';
import vermilionSkin from './assets/vermilion-skin.webp?inline';
import inkSkin from './assets/ink-skin.webp?inline';
import discusSkin from './assets/discus-reference-skin.webp?inline';

// Vite embeds these URLs into the single-file build; no remote images at runtime.
export const FISH_ARTWORK = {
  ryukin: { cutout: ryukinCutout, skin: ryukinSkin },
  vermilion: { cutout: vermilionCutout, skin: vermilionSkin },
  ink: { cutout: inkCutout, skin: inkSkin },
  discus: { skin: discusSkin },
};
