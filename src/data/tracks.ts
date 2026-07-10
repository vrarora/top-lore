/**
 * 30-second era previews via the iTunes Search API (no key, legal previews).
 * URLs resolved and HEAD-verified against the official album collections.
 * If a preview URL ever rots, AudioEngine re-resolves it at runtime through
 * `itunes.apple.com/lookup?id=<collectionId>&entity=song`.
 */

export interface TrackDef {
  title: string;
  album: string;
  /** iTunes collection id, for runtime re-resolution. */
  collectionId: number;
  previewUrl: string;
}

export const COLLECTIONS = {
  vessel: 585128397,
  blurryface: 974485462,
  trench: 1422828208,
  sai: 1561836997,
  clancy: 1733370881,
  breach: 1827507396,
} as const;

export const TRACKS: Record<string, TrackDef> = {
  'holding-on-to-you': {
    title: 'Holding on to You',
    album: 'Vessel',
    collectionId: COLLECTIONS.vessel,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/09/9d/51/099d5159-bba2-f1c8-8476-2b8d2e6b6eed/mzaf_11858233020590662931.plus.aac.p.m4a',
  },
  'heavydirtysoul': {
    title: 'Heavydirtysoul',
    album: 'Blurryface',
    collectionId: COLLECTIONS.blurryface,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/54/29/2a/54292a4f-a2e4-a1fe-a5a2-4ff1b7b4e1ca/mzaf_3786874339030210375.plus.aac.p.m4a',
  },
  'nico-and-the-niners': {
    title: 'Nico and the Niners',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/96/ad/1f/96ad1fc4-0600-ad72-a0c0-964c11a15a46/mzaf_14603824564368073055.plus.aac.p.m4a',
  },
  'jumpsuit': {
    title: 'Jumpsuit',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/b3/90/b1/b390b182-ff3c-0eff-3907-cf36dcedf690/mzaf_3252300811541997375.plus.aac.p.m4a',
  },
  'good-day': {
    title: 'Good Day',
    album: 'Scaled And Icy',
    collectionId: COLLECTIONS.sai,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b8/0c/af/b80cafdb-307f-a506-6a94-d4baee617b2d/mzaf_16705383968423521421.plus.aac.p.m4a',
  },
  'overcompensate': {
    title: 'Overcompensate',
    album: 'Clancy',
    collectionId: COLLECTIONS.clancy,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ff/71/0c/ff710c94-a055-59b5-6181-d7cf05248fb6/mzaf_4879672754594416882.plus.aac.p.m4a',
  },
  'city-walls': {
    title: 'City Walls',
    album: 'Breach',
    collectionId: COLLECTIONS.breach,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/81/ad/b0/81adb0e9-8fea-a35c-cf9f-ff015b0c976e/mzaf_4123314309387028451.plus.aac.p.m4a',
  },
};
