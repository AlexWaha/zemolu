import { bgImage } from '../actions.ts';
import { cssUrl } from '../ui/util.ts';
import './Background.css';

/** Page background: the theme gradient, or the user's image dimmed by the "Dim image" setting. */
export function Background() {
  const image = bgImage();
  return <div id="bg" class={image ? 'bg has-image' : 'bg'} style={{ backgroundImage: image ? cssUrl(image) : undefined }} />;
}
