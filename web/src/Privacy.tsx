import { author, links } from './links.ts';

export const privacyUpdated = 'December 5, 2026';

export function Privacy() {
  return (
    <main className="legal wrap">
      <h1>Privacy policy</h1>
      <p className="legal-date">Last updated: {privacyUpdated}</p>

      <div className="legal-short">
        <p>
          <b>The short version.</b> Zemolu has no servers and collects nothing about you. Your tiles and settings stay
          in your browser, in your browser's own sync, and, if you turn it on, in your own Google Drive. I, the
          developer, never receive any of it.
        </p>
      </div>

      <h2>Who this covers</h2>
      <p>
        This policy covers the Zemolu browser extension ("Zemolu - Speed Dial &amp; Visual Bookmarks") and this website,
        zemolu.alexwaha.com. Both are made by {author}.
      </p>

      <h2>What the extension keeps, and where</h2>
      <ul>
        <li>
          <b>Your tiles, groups and settings</b> are stored on your device in the extension's local storage
          (<code>chrome.storage.local</code>).
        </li>
        <li>
          <b>A compact copy without images</b> is kept in <code>chrome.storage.sync</code>. Your browser syncs it to
          the account you are signed in to in the browser, so your tiles come back after a reinstall or on another
          computer. That sync is run by your browser's maker under its own privacy policy. Zemolu cannot read it from
          anywhere else.
        </li>
        <li>
          <b>Tile pictures</b> (site screenshots, share images, pictures you upload) and your background image are
          stored only on your device.
        </li>
        <li>
          <b>The Google Drive access token</b>, if you connect Drive, is stored on your device and used only to talk to
          Google Drive.
        </li>
      </ul>

      <h2>How the extension uses the websites you visit</h2>
      <p>Zemolu asks for access to all sites for two features, and uses it for nothing else:</p>
      <ul>
        <li>
          <b>Tile screenshots.</b> When you open a page whose address matches one of your tiles, or press "Refresh
          preview", Zemolu captures the visible part of that tab and saves a small image on your device. The address
          check happens on your device. Your browsing history is not recorded and not sent anywhere.
        </li>
        <li>
          <b>Tile details.</b> When you add a tile, Zemolu loads that page to read its title, share image and icons.
          This request goes straight from your browser to that website, the same as opening it yourself.
        </li>
      </ul>
      <p>Site icons come from the browser's built-in icon service on your device.</p>

      <h2>Google Drive backup (optional)</h2>
      <p>
        If you connect Google Drive, Zemolu signs you in through Google and asks for the <code>drive.file</code>{' '}
        permission. With it, Zemolu can see only the files it created, not the rest of your Drive. Once a week it saves
        a backup of your tiles and settings, without images, to a "Zemolu Backups" folder and keeps the two newest.
        Nothing is sent to the developer.
      </p>
      <p>
        You can disconnect in Zemolu's settings, which revokes the access token. You can also remove Zemolu's access
        at{' '}
        <a href="https://myaccount.google.com/permissions" rel="noopener">
          myaccount.google.com/permissions
        </a>
        .
      </p>

      <h2>What Zemolu does not do</h2>
      <ul>
        <li>No analytics, telemetry, ads or tracking.</li>
        <li>No Zemolu account and no developer server. There is nowhere for your data to go.</li>
        <li>No selling, renting or sharing of any data with anyone.</li>
        <li>No collection or transfer of your browsing activity.</li>
      </ul>
      <p>
        The use of information received from Google APIs adheres to the Chrome Web Store User Data Policy, including
        the Limited Use requirements, and to the Google API Services User Data Policy.
      </p>

      <h2>This website</h2>
      <p>
        The site uses no cookies, no analytics and no third-party scripts. Fonts are served from this site. Like most
        web servers, the server that hosts it may keep standard access logs (IP address, time, requested page,
        browser) for security and troubleshooting. They are not used to identify or track visitors. Links to GitHub
        and Ko-fi take you to those sites, which have their own privacy policies.
      </p>

      <h2>Your control over your data</h2>
      <ul>
        <li>Export everything to a JSON file at any time from Zemolu's settings.</li>
        <li>Removing the extension deletes its local data from your device.</li>
        <li>
          The synced copy belongs to your browser account. You can clear it in your browser's sync settings, for
          example by resetting sync.
        </li>
        <li>Drive backups are ordinary files in your Drive. Delete the "Zemolu Backups" folder to remove them.</li>
      </ul>

      <h2>Changes</h2>
      <p>
        If this policy changes, the new version will appear on this page with a new date. Zemolu's code is open, so
        anyone can check what it does.
      </p>

      <h2>Contact</h2>
      <p>
        Questions about privacy: reach me through <a href={links.author}>alexwaha.com</a> or on{' '}
        <a href={links.repo}>GitHub</a>.
      </p>
    </main>
  );
}
