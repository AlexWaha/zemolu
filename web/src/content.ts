import { author, links, version } from './links.ts';

export const description =
  'A free, open source new tab page that keeps your bookmarks in your browser and your own Google Drive, far away from servers, accounts and tracking.';

export const features = [
  { icon: 'grid', title: 'Groups and tiles', text: 'Groups as tabs, drag and drop between them.' },
  { icon: 'image', title: 'Real site previews', text: "A screenshot taken when you visit, or the site's image, icon, emoji or your own." },
  { icon: 'sun', title: 'Light, dark or auto', text: 'Logo palette themes, your own colors and background.' },
  { icon: 'sync', title: 'Browser sync', text: 'Your tiles survive a reinstall or a new laptop.' },
  { icon: 'cloud', title: 'Weekly Drive backup', text: 'To your own Google Drive, two newest kept. Optional.' },
  { icon: 'import', title: 'Speed Dial 2 import', text: 'Bring your old tiles over, export JSON any time.' },
] as const;

export const promises = [
  { title: 'No account', text: 'Nothing to sign up for' },
  { title: 'No analytics', text: 'Not in the app, not on this site' },
  { title: 'Your Drive only', text: 'It sees just its own backups' },
  { title: 'Open source', text: 'Every line is public' },
];

export const faq = [
  { q: 'What if Chrome "repairs" it again?', a: 'Your tiles come back from browser sync, and Drive backups can be restored from the settings.' },
  { q: 'Do I need an account?', a: 'No. Sync uses your browser profile. Drive backup is optional.' },
  { q: 'Why access to all sites?', a: "To screenshot a tile's site when you visit it. Images stay in your browser." },
  { q: 'Is it really free?', a: 'Yes. No premium plan, no locked features, no ads.' },
];

export const slides = [
  { id: 'light', label: 'Light theme', alt: 'Zemolu new tab in the light theme: a Home group with site preview tiles' },
  { id: 'dark', label: 'Dark theme', alt: 'Zemolu new tab in the dark theme: a Work group' },
  { id: 'reading', label: 'Your colors', alt: 'Zemolu new tab in the warm Sand theme: a Reading group' },
  { id: 'settings', label: 'Settings', alt: 'Zemolu settings panel open next to the tiles' },
];

export function jsonLd() {
  const site = links.site;
  const person = {
    '@type': 'Person',
    '@id': site + '#author',
    name: author,
    url: links.author,
    image: site + 'author.jpg',
    sameAs: [links.github, links.donate],
  };
  const app: Record<string, unknown> = {
    '@type': 'SoftwareApplication',
    '@id': site + '#app',
    name: 'Zemolu',
    alternateName: 'Zemolu - Speed Dial & Visual Bookmarks',
    description,
    url: site,
    applicationCategory: 'BrowserApplication',
    applicationSubCategory: 'New tab page, speed dial',
    operatingSystem: 'Chrome, Edge, Brave, Vivaldi, Opera',
    softwareVersion: version,
    isAccessibleForFree: true,
    license: 'https://www.gnu.org/licenses/gpl-3.0.html',
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'USD' },
    image: site + 'logo.svg',
    screenshot: slides.map((s) => site + 'shots/' + s.id + '.webp'),
    featureList: features.map((f) => f.title),
    author: { '@id': site + '#author' },
  };
  if (links.store) app.downloadUrl = links.store;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', '@id': site + '#website', name: 'Zemolu', url: site, inLanguage: 'en', publisher: { '@id': site + '#author' } },
      app,
      person,
      {
        '@type': 'FAQPage',
        '@id': site + '#faq',
        mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ],
  };
}
