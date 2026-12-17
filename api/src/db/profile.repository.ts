import type { DatabaseSync } from 'node:sqlite';
import type { ProfileUpdateInput, SupportedLocale } from '../schemas/cms.schemas.js';

export interface ProfileDto {
  displayName: string;
  avatarUrl?: string;
  role: Partial<Record<SupportedLocale, string>>;
  bio: Partial<Record<SupportedLocale, string>>;
  socialLinks: {
    linkedin?: string;
    github?: string;
  };
}

interface ProfileRow {
  display_name: string;
  avatar_url: string;
  role_json: string;
  bio_json: string;
  social_links_json: string;
}

const EMPTY_PROFILE: ProfileDto = {
  displayName: '',
  role: {},
  bio: {},
  socialLinks: {},
};

function cleanLocalized(
  raw: Partial<Record<SupportedLocale, string | undefined>>,
): Partial<Record<SupportedLocale, string>> {
  const result: Partial<Record<SupportedLocale, string>> = {};
  for (const key of ['fr-CA', 'pt-BR', 'en'] as const) {
    const value = raw[key]?.trim();
    if (value) {
      result[key] = value;
    }
  }
  return result;
}

export class ProfileRepository {
  constructor(private readonly db: DatabaseSync) {}

  get(): ProfileDto {
    const stmt = this.db.prepare(
      'SELECT display_name, avatar_url, role_json, bio_json, social_links_json FROM profile WHERE id = 1',
    );
    const row = stmt.get() as unknown as ProfileRow | undefined;
    if (!row) {
      return {
        displayName: EMPTY_PROFILE.displayName,
        role: {},
        bio: {},
        socialLinks: {},
      };
    }

    const dto: ProfileDto = {
      displayName: row.display_name,
      role: JSON.parse(row.role_json) as Partial<Record<SupportedLocale, string>>,
      bio: JSON.parse(row.bio_json) as Partial<Record<SupportedLocale, string>>,
      socialLinks: JSON.parse(row.social_links_json) as ProfileDto['socialLinks'],
    };
    const avatarUrl = row.avatar_url?.trim();
    if (avatarUrl) {
      dto.avatarUrl = avatarUrl;
    }
    return dto;
  }

  upsert(input: ProfileUpdateInput): ProfileDto {
    const role = cleanLocalized(input.role);
    const bio = cleanLocalized(input.bio);
    const socialLinks: ProfileDto['socialLinks'] = {};
    if (input.socialLinks.linkedin) {
      socialLinks.linkedin = input.socialLinks.linkedin;
    }
    if (input.socialLinks.github) {
      socialLinks.github = input.socialLinks.github;
    }

    const now = new Date().toISOString();
    const stmt = this.db.prepare(`
      INSERT INTO profile (id, display_name, avatar_url, role_json, bio_json, social_links_json, updated_at)
      VALUES (1, ?, ?, ?, ?, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        display_name = excluded.display_name,
        avatar_url = excluded.avatar_url,
        role_json = excluded.role_json,
        bio_json = excluded.bio_json,
        social_links_json = excluded.social_links_json,
        updated_at = excluded.updated_at
    `);
    stmt.run(
      input.displayName,
      input.avatarUrl ?? '',
      JSON.stringify(role),
      JSON.stringify(bio),
      JSON.stringify(socialLinks),
      now,
    );

    return this.get();
  }
}
