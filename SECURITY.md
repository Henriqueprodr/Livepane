# Security

Please report vulnerabilities privately through GitHub's **Report a vulnerability** (Security → Advisories) on this repository, rather than in a public issue. You'll get a response within a week.

Livepane runs locally. It talks to one network service, [Open-Meteo](https://open-meteo.com), and only while "Live overcast" is on or "Check Now" is pressed; it sends rounded coordinates. Livepane stores no credentials.

It writes in these places:
- its own folder, `~/Library/Application Support/Livepane`
- `~/Pictures/Livepane`
- `~/Library/Screen Savers/Livepane.saver`
- macOS's wallpaper and screen-saver stores, through the bundled `desktop-picture` helper, only for the options that ask for it

The only permission it can ask for is Location, and only when you press "Use My Location".

Supported versions: the latest release.
