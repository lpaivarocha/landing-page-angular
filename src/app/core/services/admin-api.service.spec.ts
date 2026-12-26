import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminApiService, PostUpsertPayload, ProjectUpsertPayload } from './admin-api.service';
import { ProfileConfig } from '../models/profile-config.model';

describe('AdminApiService', () => {
  let service: AdminApiService;
  let httpMock: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    service = TestBed.inject(AdminApiService);
    httpMock = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('calls GET, POST, PUT, DELETE endpoints for posts', async () => {
    const payload: PostUpsertPayload = {
      slug: 'hello-world',
      status: 'published',
      publishedAt: '2026-12-26',
      tags: ['ai'],
      translations: { en: { title: 'Hello', summary: 'Summary', content: 'Body' } },
    };

    const listP = service.listPosts();
    const listReq = httpMock.expectOne('/api/admin/posts');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);
    expect(await listP).toEqual([]);

    const createP = service.createPost(payload);
    const createReq = httpMock.expectOne('/api/admin/posts');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(payload);
    createReq.flush({ id: 1, ...payload, createdAt: '', updatedAt: '' });
    expect((await createP).id).toBe(1);

    const updateP = service.updatePost(1, payload);
    const updateReq = httpMock.expectOne('/api/admin/posts/1');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual(payload);
    updateReq.flush({ id: 1, ...payload, createdAt: '', updatedAt: '' });
    expect((await updateP).id).toBe(1);

    const deleteP = service.deletePost(1);
    const deleteReq = httpMock.expectOne('/api/admin/posts/1');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    await deleteP;
  });

  it('calls GET, POST, PUT, DELETE endpoints for projects and PUT for profile', async () => {
    const projectPayload: ProjectUpsertPayload = {
      slug: 'demo-project',
      status: 'published',
      projectStatus: 'production',
      year: 2026,
      sortOrder: 1,
      techStack: ['Angular'],
      translations: {
        en: { title: 'Demo', summary: 'Summary', content: 'Body', highlights: [] },
      },
    };
    const profilePayload: ProfileConfig = {
      displayName: 'Dev',
      role: { en: 'Engineer' },
      bio: { en: 'Bio' },
      socialLinks: {},
    };

    const listP = service.listProjects();
    const listReq = httpMock.expectOne('/api/admin/projects');
    expect(listReq.request.method).toBe('GET');
    listReq.flush([]);
    expect(await listP).toEqual([]);

    const createP = service.createProject(projectPayload);
    const createReq = httpMock.expectOne('/api/admin/projects');
    expect(createReq.request.method).toBe('POST');
    expect(createReq.request.body).toEqual(projectPayload);
    createReq.flush({ id: 10, ...projectPayload, createdAt: '', updatedAt: '' });
    expect((await createP).id).toBe(10);

    const updateP = service.updateProject(10, projectPayload);
    const updateReq = httpMock.expectOne('/api/admin/projects/10');
    expect(updateReq.request.method).toBe('PUT');
    expect(updateReq.request.body).toEqual(projectPayload);
    updateReq.flush({ id: 10, ...projectPayload, createdAt: '', updatedAt: '' });
    expect((await updateP).id).toBe(10);

    const deleteP = service.deleteProject(10);
    const deleteReq = httpMock.expectOne('/api/admin/projects/10');
    expect(deleteReq.request.method).toBe('DELETE');
    deleteReq.flush(null);
    await deleteP;

    const profileP = service.updateProfile(profilePayload);
    const profileReq = httpMock.expectOne('/api/admin/profile');
    expect(profileReq.request.method).toBe('PUT');
    expect(profileReq.request.body).toEqual(profilePayload);
    profileReq.flush(profilePayload);
    expect(await profileP).toEqual(profilePayload);
  });
});
