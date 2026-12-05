/** Join class names, skipping empty ones. */
export const cx = (...names: (string | false | null | undefined)[]) => names.filter(Boolean).join(' ');

export const cssUrl = (src: string) => `url("${src.replace(/"/g, '%22')}")`;
