// Outbound links. An empty store link shows "coming soon" instead of the install button.
export const links = {
  site: 'https://zemolu.alexwaha.com/',
  store: '',
  github: 'https://github.com/AlexWaha',
  repo: 'https://github.com/AlexWaha/zemolu',
  license: 'https://github.com/AlexWaha/zemolu/blob/main/LICENSE',
  donate: 'https://ko-fi.com/alexwaha',
  author: 'https://alexwaha.com',
};

export const author = 'Alex Vakhovski';

declare global {
  const __APP_VERSION__: string;
}

export const version = __APP_VERSION__;
