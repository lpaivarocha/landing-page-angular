import { Injectable, inject, signal } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { firstValueFrom } from 'rxjs';
import {
  AnalyticsConfig,
  EMPTY_PROFILE_CONFIG,
  ProfileConfig,
  SocialLinks,
} from '../models/profile-config.model';
import { LocalizedText, SUPPORTED_LOCALES } from '../models/locale.model';

function sanitizeString(value: unknown): string {
  return typeof value === 'string' ? value.trim() : '';
}

function sanitizeHttpUrl(value: unknown): string | undefined {
  const raw = sanitizeString(value);
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:'
      ? parsed.toString()
      : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeHttpsUrl(value: unknown): string | undefined {
  const raw = sanitizeString(value);
  if (!raw) {
    return undefined;
  }
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' ? parsed.toString() : undefined;
  } catch {
    return undefined;
  }
}

function sanitizeAnalytics(value: unknown): AnalyticsConfig | undefined {
  if (!value || typeof value !== 'object' || Array.isArray(value)) {
    return undefined;
  }
  const record = value as Record<string, unknown>;
  const websiteId = sanitizeString(record['websiteId']);
  const scriptUrl = sanitizeHttpsUrl(record['scriptUrl']);
  if (!websiteId || !scriptUrl) {
    return undefined;
  }
  return { websiteId, scriptUrl };
}

function sanitizeLocalizedText(value: unknown): LocalizedText {
  if (!value || typeof value !== 'object') {
    return {};
  }
  const record = value as Record<string, unknown>;
  const result: LocalizedText = {};
  for (const locale of SUPPORTED_LOCALES) {
    const cleaned = sanitizeString(record[locale]);
    if (cleaned) {
      result[locale] = cleaned;
    }
  }
  return result;
}

function sanitizeProfileConfig(raw: unknown): ProfileConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return EMPTY_PROFILE_CONFIG;
  }
  const data = raw as Record<string, unknown>;
  const rawSocial =
    data['socialLinks'] && typeof data['socialLinks'] === 'object'
      ? (data['socialLinks'] as Record<string, unknown>)
      : {};

  const socialLinks: SocialLinks = {};
  const linkedin = sanitizeHttpUrl(rawSocial['linkedin']);
  const github = sanitizeHttpUrl(rawSocial['github']);
  if (linkedin) {
    socialLinks.linkedin = linkedin;
  }
  if (github) {
    socialLinks.github = github;
  }

  const avatarUrl = sanitizeHttpsUrl(data['avatarUrl']);
  const analytics = sanitizeAnalytics(data['analytics']);

  return {
    displayName: sanitizeString(data['displayName']),
    ...(avatarUrl ? { avatarUrl } : {}),
    role: sanitizeLocalizedText(data['role']),
    bio: sanitizeLocalizedText(data['bio']),
    socialLinks,
    ...(analytics ? { analytics } : {}),
  };
}

@Injectable({ providedIn: 'root' })
export class RuntimeConfigService {
  private readonly http = inject(HttpClient);
  private readonly state = signal<ProfileConfig>(EMPTY_PROFILE_CONFIG);

  readonly config = this.state.asReadonly();

  private async fetchProfile(): Promise<ProfileConfig> {
    const raw = await firstValueFrom(this.http.get<unknown>('/api/profile'));
    return sanitizeProfileConfig(raw);
  }

  async load(): Promise<void> {
    try {
      this.state.set(await this.fetchProfile());
    } catch {
      this.state.set(EMPTY_PROFILE_CONFIG);
    }
  }

  async refresh(): Promise<boolean> {
    try {
      this.state.set(await this.fetchProfile());
      return true;
    } catch {
      // Preserve last known profile state on transient refresh failure
      return false;
    }
  }
}
