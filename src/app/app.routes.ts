import { Routes } from '@angular/router';
import { PostListComponent } from './features/posts/post-list/post-list';
import { PostDetailComponent } from './features/posts/post-detail/post-detail';
import { AboutComponent } from './features/about/about';
import { NotFoundComponent } from './features/not-found/not-found';

export const routes: Routes = [
  { path: '', component: PostListComponent },
  { path: 'posts/:slug', component: PostDetailComponent },
  { path: 'about', component: AboutComponent },
  { path: '**', component: NotFoundComponent },
];
