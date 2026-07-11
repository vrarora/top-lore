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
  'truce': {
    title: 'Truce',
    album: 'Vessel',
    collectionId: COLLECTIONS.vessel,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/08/b3/66/08b366ab-26d6-caf0-8883-c5683b18551b/mzaf_11794938901239985656.plus.aac.p.m4a',
  },
  'stressed-out': {
    title: 'Stressed Out',
    album: 'Blurryface',
    collectionId: COLLECTIONS.blurryface,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/a9/74/e8/a974e8f2-0693-9371-bb6c-87047a486254/mzaf_1898989387861959316.plus.aac.p.m4a',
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
  'morph': {
    title: 'Morph',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/dc/6f/39/dc6f39f9-4777-883f-9e1d-722f10747418/mzaf_18193019777929552488.plus.aac.p.m4a',
  },
  'bandito': {
    title: 'Bandito',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/42/e3/eb/42e3eb7b-7a77-b7c0-4bbb-c582a1432837/mzaf_3511056542478652658.plus.aac.p.m4a',
  },
  'jumpsuit': {
    title: 'Jumpsuit',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/b3/90/b1/b390b182-ff3c-0eff-3907-cf36dcedf690/mzaf_3252300811541997375.plus.aac.p.m4a',
  },
  'leave-the-city': {
    title: 'Leave the City',
    album: 'Trench',
    collectionId: COLLECTIONS.trench,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/45/cd/6b/45cd6b8e-1438-f34e-94b4-8ab2fa115ff5/mzaf_13021705867692908097.plus.aac.p.m4a',
  },
  'good-day': {
    title: 'Good Day',
    album: 'Scaled And Icy',
    collectionId: COLLECTIONS.sai,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b8/0c/af/b80cafdb-307f-a506-6a94-d4baee617b2d/mzaf_16705383968423521421.plus.aac.p.m4a',
  },
  'saturday': {
    title: 'Saturday',
    album: 'Scaled And Icy',
    collectionId: COLLECTIONS.sai,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/a5/c4/79/a5c479f4-9180-1e1f-2456-be39cad84849/mzaf_15185644237862450609.plus.aac.p.m4a',
  },
  'overcompensate': {
    title: 'Overcompensate',
    album: 'Clancy',
    collectionId: COLLECTIONS.clancy,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/ff/71/0c/ff710c94-a055-59b5-6181-d7cf05248fb6/mzaf_4879672754594416882.plus.aac.p.m4a',
  },
  'paladin-strait': {
    title: 'Paladin Strait',
    album: 'Clancy',
    collectionId: COLLECTIONS.clancy,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/e0/b6/86/e0b68644-fd4d-8381-18c4-dee93d5d0abc/mzaf_10533368190800067484.plus.aac.p.m4a',
  },
  'city-walls': {
    title: 'City Walls',
    album: 'Breach',
    collectionId: COLLECTIONS.breach,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/81/ad/b0/81adb0e9-8fea-a35c-cf9f-ff015b0c976e/mzaf_4123314309387028451.plus.aac.p.m4a',
  },
  'drum-show': {
    title: 'Drum Show',
    album: 'Breach',
    collectionId: COLLECTIONS.breach,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview211/v4/b6/72/48/b6724858-3d9f-f181-4c6b-be6472c635e4/mzaf_2645487364996609129.plus.aac.p.m4a',
  },
  'intentions': {
    title: 'Intentions',
    album: 'Breach',
    collectionId: COLLECTIONS.breach,
    previewUrl: 'https://audio-ssl.itunes.apple.com/itunes-assets/AudioPreview221/v4/b9/63/7b/b9637b32-bd22-6c30-f84a-8ecf1763ce17/mzaf_13853495231940544041.plus.aac.p.m4a',
  },
};
