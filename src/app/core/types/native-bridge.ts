import type { ReaderConfig, TagPage } from './tag-reading';

export type PushPermissionState = 'granted' | 'denied' | 'default';

/**
 * How the app shell reads tags. `passive`: whenever a screen is listening (Android reader
 * mode). `session`: only when the page calls scanTag(), which shows a system sheet for one read
 * (iOS Core NFC); a screen must offer a Scan button.
 */
export type TagReadingMode = 'passive' | 'session';

/** Whether the phone can read tags right now. */
export type NfcStatus = 'unsupported' | 'off' | 'ready';

/** The tag technology native read the UID with. */
export type TagTech = 'nfca' | 'nfcb' | 'nfcf' | 'nfcv';

/** A spool tag held to the phone: its UID (uppercase hex, no separators) and technology. */
export interface TagRead {
  uid: string;
  tech: TagTech;
  /** Every technology the tag reports. Absent from app builds that predate decoded reads. */
  techs?: string[];
  classicUnsupported?: boolean;
  /** Raw memory for the API to decode. Absent from app builds that predate decoded reads. */
  memory?: {
    kind: 'classic' | 'type2' | 'nfcv';
    data: string;
    keyFormat?: string;
    unreadable?: number[];
  };
}

/** Why native could not write a tag. */
export type TagWriteError =
  | 'no-session'
  | 'tag-gone'
  | 'busy'
  | 'unsupported-chip'
  | 'manufacturer-tag'
  | 'invalid-plan'
  | 'write-failed'
  | 'verify-failed';

/** `memory` (the read-back) when ok; `error` when not. */
export interface TagWriteResult {
  ok: boolean;
  memory?: TagRead['memory'];
  error?: TagWriteError;
}

export interface PendingTap {
  notificationId: string;
  printId: number;
}

/**
 * Injected by the Cordova app into the top-level frame on the app origin only.
 *
 * The raw FCM token is deliberately NOT exposed. The web layer hands its bearer token to
 * native and native performs the API call, so page script — including the third-party
 * scripts this origin serves under a report-only CSP — can never read a token it could use
 * to hijack a device registration.
 */
export interface PrintLogNativeBridge {
  platform: 'android' | 'ios';
  appVersion: string;
  pushPermission: PushPermissionState;
  requestPushPermission(): Promise<PushPermissionState>;
  registerForPush(bearerToken: string): Promise<{ ok: boolean }>;
  unregisterForPush(bearerToken: string): Promise<{ ok: boolean }>;
  consumePendingTap(): Promise<PendingTap | null>;

  /**
   * Register interest in taps that arrive after this page has loaded. Native calls the
   * listener; the listener drains the tap with consumePendingTap. Cordova's `resume` event
   * cannot be used for this — cordova.js is not present on this origin.
   *
   * Optional because an older app shell may not expose it yet.
   */
  onPendingTap?(listener: () => void): void;

  // NFC spool tags (app 1.3.0+). All optional: an older app shell has none of them, and the
  // presence of startTagReading is how the page tells. Delivery is signal-then-fetch, like taps.

  nfcStatus?(): Promise<NfcStatus>;
  /**
   * Opens a reading session; native reads tags until stopTagReading. The config tells native
   * which tag formats to read; an app shell predating it ignores the argument.
   */
  startTagReading?(config?: ReaderConfig | null): Promise<NfcStatus>;
  stopTagReading?(): Promise<void>;
  /** Absent before the iOS app, whose shells all read passively. */
  tagReadingMode?: TagReadingMode;
  /**
   * Session mode: shows the system scan sheet for one read while a session is open. Call it
   * from a user tap; the tag still arrives through onTag/consumeTag.
   */
  scanTag?(): Promise<NfcStatus>;
  /** The latest tag read, claimed once, or null. */
  consumeTag?(): Promise<TagRead | null>;
  openNfcSettings?(): Promise<void>;
  onTag?(listener: () => void): void;
  /** Fires when a tag is detected, before its read finishes. */
  onTagReading?(listener: () => void): void;
  onNfcStatus?(listener: () => void): void;

  /**
   * Android app 1.5+: writes pages onto the tag the open session read last (its UID must
   * match), then reads it back. Resolves, never rejects.
   */
  writeTag?(uid: string, pages: TagPage[]): Promise<TagWriteResult>;
}

declare global {
  interface Window {
    PrintLogNative?: PrintLogNativeBridge;
  }
}
