import type { ForceNode } from '../types/graph.js';

export interface ExternalLink {
  readonly name: string;
  readonly url: string;
}

export function buildExternalLinks(node: ForceNode): ExternalLink[] {
  const links: ExternalLink[] = [];
  const seen = new Set<string>();

  const addLink = (name: string, url: string) => {
    const normalized = normalizeUrl(url);
    if (normalized === '' || seen.has(normalized)) return;
    seen.add(normalized);
    links.push({ name, url });
  };

  // MusicBrainz — always available (every node has mbid)
  addLink('MusicBrainz', `https://musicbrainz.org/artist/${node.mbid}`);

  if (node.metadata?.spotifyId) {
    addLink('Spotify', `https://open.spotify.com/artist/${node.metadata.spotifyId}`);
  }

  if (node.metadata?.deezerId) {
    addLink('Deezer', `https://www.deezer.com/artist/${node.metadata.deezerId}`);
  }

  for (const externalUrl of node.externalUrls ?? []) {
    addLink(labelExternalUrl(externalUrl.type, externalUrl.url), externalUrl.url);
  }

  // Last.fm — constructed from artist name (URL-encoded)
  addLink('Last.fm', `https://www.last.fm/music/${encodeURIComponent(node.name)}`);

  return links;
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (trimmed === '') return '';

  try {
    const parsed = new URL(trimmed);
    parsed.hash = '';
    if (parsed.pathname.length > 1) {
      parsed.pathname = parsed.pathname.replace(/\/+$/, '');
    }
    return parsed.toString().toLowerCase();
  } catch {
    return trimmed.toLowerCase();
  }
}

function labelExternalUrl(type: string, url: string): string {
  const hostname = getHostname(url);

  if (hostname.includes('musicbrainz.org')) return 'MusicBrainz';
  if (hostname.includes('open.spotify.com') || hostname.includes('spotify.com')) return 'Spotify';
  if (hostname.includes('deezer.com')) return 'Deezer';
  if (hostname.includes('youtube.com') || hostname.includes('youtu.be')) return 'YouTube';
  if (hostname.includes('listenbrainz.org')) return 'ListenBrainz';
  if (hostname.includes('wikidata.org')) return 'Wikidata';
  if (hostname.includes('discogs.com')) return 'Discogs';
  if (hostname.includes('bandcamp.com')) return 'Bandcamp';
  if (hostname.includes('soundcloud.com')) return 'SoundCloud';
  if (hostname.includes('instagram.com')) return 'Instagram';
  if (hostname.includes('twitter.com') || hostname.includes('x.com')) return 'X';
  if (hostname.includes('facebook.com')) return 'Facebook';

  const normalizedType = type.trim().toLowerCase();
  if (normalizedType === 'official homepage' || normalizedType === 'official website') {
    return 'Official';
  }

  return titleCase(normalizedType || 'External');
}

function getHostname(url: string): string {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
}

function titleCase(s: string): string {
  return s.replace(/\b\w/g, c => c.toUpperCase());
}
