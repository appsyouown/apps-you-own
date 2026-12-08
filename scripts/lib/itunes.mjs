const CHUNK_SIZE = 40;

export async function lookupAppleApps(ids, country = 'us') {
  const uniqueIds = [...new Set(ids.map(String).filter(Boolean))];
  const map = new Map();

  for (let i = 0; i < uniqueIds.length; i += CHUNK_SIZE) {
    const chunk = uniqueIds.slice(i, i + CHUNK_SIZE);
    const url = `https://itunes.apple.com/lookup?id=${chunk.join(',')}&country=${country}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'AppsYouOwn-CatalogSync/1.0 (+https://appsyouown.com)' },
    });
    if (!res.ok) {
      throw new Error(`iTunes lookup failed (${res.status}) for chunk starting at ${i}`);
    }
    const payload = await res.json();
    for (const item of payload.results ?? []) {
      map.set(String(item.trackId), item);
    }
  }
  return map;
}

export function inferApplePlatforms(item, fallback = ['ios']) {
  if (!item) return fallback;
  const set = new Set();
  if (item.kind === 'mac-software') {
    set.add('macos');
    return [...set];
  }
  const devices = item.supportedDevices ?? [];
  const joined = devices.join(' ').toLowerCase();
  if (joined.includes('iphone')) set.add('ios');
  if (joined.includes('ipad') || (item.ipadScreenshotUrls?.length ?? 0) > 0) set.add('ipados');
  if (joined.includes('watch')) set.add('watchos');
  if (joined.includes('mac') || joined.includes('apple-silicon')) set.add('macos');
  if (set.size === 0) {
    for (const p of fallback) set.add(p);
  }
  return [...set];
}

export function extractArtwork(item) {
  const raw = item?.artworkUrl512 || item?.artworkUrl100 || item?.artworkUrl60 || null;
  if (!raw) return null;
  return raw.replace(/\/\d+x\d+bb\./, '/256x256bb.');
}

export function extractScreenshots(item, limit = 4) {
  const urls = (item?.screenshotUrls?.length ? item.screenshotUrls : item?.ipadScreenshotUrls) ?? [];
  return urls.slice(0, limit);
}
