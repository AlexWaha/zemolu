import { bgImage } from '../actions.ts';
import { settings } from '../state.ts';
import { cssUrl } from '../ui/util.ts';
import './Background.css';
import { Wallpaper } from './Wallpaper.tsx';

/** Page background: the style's own page, or the user's image dimmed by the "Dim image" setting. */
export function Background() {
  const image = bgImage();
  return (
    <div id="bg" class={image ? 'bg has-image' : 'bg'} style={{ backgroundImage: image ? cssUrl(image) : undefined }}>
      {!image && settings.value.style === 'glass' && <Wallpaper />}
    </div>
  );
}
