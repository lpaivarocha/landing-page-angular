import {
  ChangeDetectionStrategy,
  ChangeDetectorRef,
  Component,
  computed,
  effect,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PostUpsertPayload } from '../../../core/services/admin-api.service';
import { I18nService } from '../../../core/services/i18n.service';
import { AdminPostRecord, PostStatus } from '../../../core/models/post.model';
import { DEFAULT_LOCALE, SUPPORTED_LOCALES, SupportedLocale } from '../../../core/models/locale.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

interface EditableTranslation {
  title: string;
  summary: string;
  content: string;
}

function emptyTranslations(): Record<SupportedLocale, EditableTranslation> {
  return {
    'fr-CA': { title: '', summary: '', content: '' },
    'pt-BR': { title: '', summary: '', content: '' },
    en: { title: '', summary: '', content: '' },
  };
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10);
}

@Component({
  selector: 'app-admin-post-editor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-post-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminPostEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly i18n = inject(I18nService);

  readonly editingPost = input<AdminPostRecord | null>(null);
  readonly saving = input(false);
  readonly resetCounter = input(0);

  readonly save = output<PostUpsertPayload>();
  readonly validationError = output<void>();
  readonly cancelEdit = output<void>();

  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly editorLocale = signal<SupportedLocale>('fr-CA');

  protected postSlug = '';
  protected postStatus: PostStatus = 'draft';
  protected postPublishedAt = todayIsoDate();
  protected postTagsText = '';
  protected translations = emptyTranslations();
  private readonly previewSource = signal('');

  protected readonly previewHtml = computed(() =>
    renderMarkdownToSafeHtml(this.previewSource()),
  );

  constructor() {
    effect(() => {
      const post = this.editingPost();
      this.resetCounter();
      untracked(() => {
        if (post) {
          this.hydrateFromPost(post);
        } else {
          this.resetFields();
        }
        this.cdr.markForCheck();
      });
    });
  }

  protected selectEditorLocale(loc: SupportedLocale): void {
    this.editorLocale.set(loc);
    this.previewSource.set(this.translations[loc].content);
  }

  protected updateCurrentContent(value: string): void {
    this.translations[this.editorLocale()].content = value;
    this.previewSource.set(value);
  }

  protected submit(): void {
    const translationsPayload: PostUpsertPayload['translations'] = {};
    for (const loc of SUPPORTED_LOCALES) {
      const t = this.translations[loc];
      const hasTitle = Boolean(t.title.trim());
      const hasContent = Boolean(t.content.trim());
      if (hasTitle !== hasContent) {
        this.validationError.emit();
        return;
      }
      if (hasTitle && hasContent) {
        translationsPayload[loc] = {
          title: t.title.trim(),
          summary: t.summary.trim(),
          content: t.content.trim(),
        };
      }
    }

    this.save.emit({
      slug: this.postSlug.trim(),
      status: this.postStatus,
      publishedAt: this.postPublishedAt.trim(),
      tags: Array.from(
        new Set(
          this.postTagsText
            .split(',')
            .map((tag) => tag.trim())
            .filter(Boolean),
        ),
      ),
      translations: translationsPayload,
    });
  }

  private resetFields(): void {
    this.editorLocale.set(DEFAULT_LOCALE);
    this.postSlug = '';
    this.postStatus = 'draft';
    this.postPublishedAt = todayIsoDate();
    this.postTagsText = '';
    this.translations = emptyTranslations();
    this.previewSource.set('');
  }

  private hydrateFromPost(post: AdminPostRecord): void {
    this.editorLocale.set(DEFAULT_LOCALE);
    this.postSlug = post.slug;
    this.postStatus = post.status;
    this.postPublishedAt = post.publishedAt;
    this.postTagsText = post.tags.join(', ');
    const next = emptyTranslations();
    for (const loc of SUPPORTED_LOCALES) {
      const t = post.translations[loc];
      if (t) {
        next[loc] = {
          title: t.title ?? '',
          summary: t.summary ?? '',
          content: t.content ?? (t.paragraphs ? t.paragraphs.join('\n\n') : ''),
        };
      }
    }
    this.translations = next;
    this.previewSource.set(this.translations[DEFAULT_LOCALE].content);
  }
}
