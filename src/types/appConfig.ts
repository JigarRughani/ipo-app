/** Update rules for one platform, from data/app-config.json */
export interface PlatformUpdateConfig {
  /** Newest version in the store. Older versions get a skippable "update available" dialog. */
  latestVersion: string;
  /** Oldest version that may still be used. Older versions must update (force update). */
  minVersion: string;
  /** Store page. Empty = no update prompt for this platform. */
  updateUrl: string;
}

export interface AppConfig {
  android?: PlatformUpdateConfig;
  ios?: PlatformUpdateConfig;
  /** Optional extra line shown in the update dialog */
  message?: string;
}
