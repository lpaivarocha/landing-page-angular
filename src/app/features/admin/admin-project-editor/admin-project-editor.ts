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
import { ProjectUpsertPayload } from '../../../core/services/admin-api.service';
import { I18nService } from '../../../core/services/i18n.service';
import { PostStatus } from '../../../core/models/post.model';
import {
  AdminProjectRecord,
  ProjectHighlight,
  ProjectLifecycleStatus,
} from '../../../core/models/project.model';
import {
  DEFAULT_LOCALE,
  SUPPORTED_LOCALES,
  SupportedLocale,
} from '../../../core/models/locale.model';
import { renderMarkdownToSafeHtml } from '../../../core/utils/markdown.util';

interface EditableProjectTranslation {
  title: string;
  summary: string;
  content: string;
  highlightsText: string;
}

function emptyProjectTranslations(): Record<SupportedLocale, EditableProjectTranslation> {
  return {
    'fr-CA': { title: '', summary: '', content: '', highlightsText: '' },
    'pt-BR': { title: '', summary: '', content: '', highlightsText: '' },
    en: { title: '', summary: '', content: '', highlightsText: '' },
  };
}

function parseHighlightsText(raw: string): ProjectHighlight[] | null {
  const lines = raw
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (lines.length > 4) {
    return null;
  }
  const result: ProjectHighlight[] = [];
  for (const line of lines) {
    const colonIdx = line.indexOf(':');
    if (colonIdx <= 0) {
      return null;
    }
    const label = line.slice(0, colonIdx).trim();
    const value = line.slice(colonIdx + 1).trim();
    if (!label || !value) {
      return null;
    }
    result.push({ label, value });
  }
  return result;
}

function formatHighlightsText(highlights: ProjectHighlight[] | undefined): string {
  if (!Array.isArray(highlights) || highlights.length === 0) {
    return '';
  }
  return highlights.map((h) => `${h.label}: ${h.value}`).join('\n');
}

@Component({
  selector: 'app-admin-project-editor',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './admin-project-editor.html',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminProjectEditorComponent {
  private readonly cdr = inject(ChangeDetectorRef);
  protected readonly i18n = inject(I18nService);

  readonly editingProject = input<AdminProjectRecord | null>(null);
  readonly saving = input(false);
  readonly resetCounter = input(0);

  readonly save = output<ProjectUpsertPayload>();
  readonly validationError = output<void>();
  readonly cancelEdit = output<void>();

  protected readonly locales = SUPPORTED_LOCALES;
  protected readonly editorLocale = signal<SupportedLocale>(DEFAULT_LOCALE);

  protected projectSlug = '';
  protected publishStatus: PostStatus = 'draft';
  protected lifecycleStatus: ProjectLifecycleStatus = 'open-source';
  protected projectYear = new Date().getFullYear();
  protected sortOrder = 0;
  protected repoUrl = '';
  protected demoUrl = '';
  protected coverImageUrl = '';
  protected techStackText = '';
  protected translations = emptyProjectTranslations();
  private readonly previewSource = signal('');

  protected readonly previewHtml = computed(() =>
    renderMarkdownToSafeHtml(this.previewSource()),
  );

  constructor() {
    effect(() => {
      const project = this.editingProject();
      this.resetCounter();
      untracked(() => {
        if (project) {
          this.hydrateFromProject(project);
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
    const translationsPayload: ProjectUpsertPayload['translations'] = {};
    for (const loc of SUPPORTED_LOCALES) {
      const t = this.translations[loc];
      const hasTitle = Boolean(t.title.trim());
      const hasContent = Boolean(t.content.trim());
      if (hasTitle !== hasContent) {
        this.validationError.emit();
        return;
      }
      if (hasTitle && hasContent) {
        const parsedHighlights = parseHighlightsText(t.highlightsText);
        if (parsedHighlights === null) {
          this.validationError.emit();
          return;
        }
        translationsPayload[loc] = {
          title: t.title.trim(),
          summary: t.summary.trim(),
          content: t.content.trim(),
          highlights: parsedHighlights,
        };
      }
    }

    const cleanRepo = this.repoUrl.trim();
    const cleanDemo = this.demoUrl.trim();
    const cleanCover = this.coverImageUrl.trim();

    this.save.emit({
      slug: this.projectSlug.trim(),
      status: this.publishStatus,
      projectStatus: this.lifecycleStatus,
      year: Number(this.projectYear),
      sortOrder: Number(this.sortOrder),
      repoUrl: cleanRepo || undefined,
      demoUrl: cleanDemo || undefined,
      coverImageUrl: cleanCover || undefined,
      techStack: Array.from(
        new Set(
          this.techStackText
            .split(',')
            .map((item) => item.trim())
            .filter(Boolean),
        ),
      ),
      translations: translationsPayload,
    });
  }

  private resetFields(): void {
    this.editorLocale.set(DEFAULT_LOCALE);
    this.projectSlug = '';
    this.publishStatus = 'draft';
    this.lifecycleStatus = 'open-source';
    this.projectYear = new Date().getFullYear();
    this.sortOrder = 0;
    this.repoUrl = '';
    this.demoUrl = '';
    this.coverImageUrl = '';
    this.techStackText = '';
    this.translations = emptyProjectTranslations();
    this.previewSource.set('');
  }

  private hydrateFromProject(project: AdminProjectRecord): void {
    this.editorLocale.set(DEFAULT_LOCALE);
    this.projectSlug = project.slug;
    this.publishStatus = project.status;
    this.lifecycleStatus = project.projectStatus;
    this.projectYear = project.year;
    this.sortOrder = project.sortOrder;
    this.repoUrl = project.repoUrl ?? '';
    this.demoUrl = project.demoUrl ?? '';
    this.coverImageUrl = project.coverImageUrl ?? '';
    this.techStackText = project.techStack.join(', ');
    const next = emptyProjectTranslations();
    for (const loc of SUPPORTED_LOCALES) {
      const t = project.translations[loc];
      if (t) {
        next[loc] = {
          title: t.title ?? '',
          summary: t.summary ?? '',
          content: t.content ?? '',
          highlightsText: formatHighlightsText(t.highlights),
        };
      }
    }
    this.translations = next;
    this.previewSource.set(this.translations[DEFAULT_LOCALE].content);
  }
}
