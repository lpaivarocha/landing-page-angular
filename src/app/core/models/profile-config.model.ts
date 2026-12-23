import { LocalizedText } from './locale.model';

export interface SocialLinks {
  linkedin?: string;
  github?: string;
}

export interface AnalyticsConfig {
  websiteId: string;
  scriptUrl: string;
}

export interface ProfileConfig {
  displayName: string;
  avatarUrl?: string;
  role: LocalizedText;
  bio: LocalizedText;
  socialLinks: SocialLinks;
  analytics?: AnalyticsConfig;
}

export const EMPTY_PROFILE_CONFIG: ProfileConfig = {
  displayName: '',
  role: {},
  bio: {},
  socialLinks: {},
};
