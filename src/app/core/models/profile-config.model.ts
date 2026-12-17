import { LocalizedText } from './locale.model';

export interface SocialLinks {
  linkedin?: string;
  github?: string;
}

export interface ProfileConfig {
  displayName: string;
  avatarUrl?: string;
  role: LocalizedText;
  bio: LocalizedText;
  socialLinks: SocialLinks;
}

export const EMPTY_PROFILE_CONFIG: ProfileConfig = {
  displayName: '',
  role: {},
  bio: {},
  socialLinks: {},
};
