import { SupportedLocale } from '../models/locale.model';

export interface UiTranslations {
  navAriaLabel: string;
  navPosts: string;
  navProjects: string;
  navAbout: string;
  navAdmin: string;
  languageLabel: string;
  themeLabel: string;
  themeSystem: string;
  themeDark: string;
  themeLight: string;
  postsEyebrow: string;
  postsHeading: string;
  postsSubtitle: string;
  postsLoading: string;
  postsEmptyTitle: string;
  postsEmptyDescription: string;
  postsErrorTitle: string;
  postsErrorDescription: string;
  postsReadMore: string;
  postBackToList: string;
  postLoading: string;
  postNotFoundTitle: string;
  postNotFoundDescription: string;
  postErrorTitle: string;
  postErrorDescription: string;
  postFallbackNotice: string;
  projectsEyebrow: string;
  projectsHeading: string;
  projectsSubtitle: string;
  projectsLoading: string;
  projectsEmptyTitle: string;
  projectsEmptyDescription: string;
  projectsErrorTitle: string;
  projectsErrorDescription: string;
  projectReadCase: string;
  projectBackToList: string;
  projectGitHub: string;
  projectViewGitHub: string;
  projectLiveDemo: string;
  projectLoading: string;
  projectNotFoundTitle: string;
  projectNotFoundDescription: string;
  projectErrorTitle: string;
  projectErrorDescription: string;
  projectStatusProduction: string;
  projectStatusOpenSource: string;
  projectStatusInProgress: string;
  projectStatusArchived: string;
  aboutEyebrow: string;
  aboutHeading: string;
  aboutDefaultBio: string;
  aboutLinksHeading: string;
  aboutNoLinks: string;
  notFoundTitle: string;
  notFoundDescription: string;
  notFoundBackHome: string;
  adminLoginTitle: string;
  adminUsername: string;
  adminPassword: string;
  adminLoginButton: string;
  adminInvalidCredentials: string;
  adminRateLimited: string;
  adminDashboardTitle: string;
  adminLogout: string;
  adminTabPosts: string;
  adminTabProjects: string;
  adminTabProfile: string;
  adminNewPost: string;
  adminEditPost: string;
  adminNewProject: string;
  adminEditProject: string;
  adminSave: string;
  adminEdit: string;
  adminDelete: string;
  adminSaved: string;
  adminSaveError: string;
  adminSlugConflict: string;
  adminValidationError: string;
  adminAvatarUrlLabel: string;
  adminTwoFactorTitle: string;
  adminTwoFactorHint: string;
  adminTwoFactorCode: string;
  adminTwoFactorVerify: string;
  adminTwoFactorBack: string;
  adminInvalidTwoFactorCode: string;
}

export const UI_TRANSLATIONS: Record<SupportedLocale, UiTranslations> = {
  'fr-CA': {
    navAriaLabel: 'Navigation principale',
    navPosts: 'Articles',
    navProjects: 'Projets',
    navAbout: 'À propos',
    navAdmin: 'Admin',
    languageLabel: 'Langue',
    themeLabel: 'Thème',
    themeSystem: 'Thème du système',
    themeDark: 'Thème sombre',
    themeLight: 'Thème clair',
    postsEyebrow: 'Journal de développement',
    postsHeading: 'Notes et découvertes',
    postsSubtitle:
      'Expérimentations pratiques, architecture et flux de travail en développement logiciel assisté par l’IA.',
    postsLoading: 'Chargement des articles...',
    postsEmptyTitle: 'Aucun article publié pour le moment',
    postsEmptyDescription: 'De nouvelles notes sur le développement avec l’IA arrivent bientôt.',
    postsErrorTitle: 'Impossible de charger les articles',
    postsErrorDescription: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    postsReadMore: 'Lire l’article',
    postBackToList: 'Retour aux articles',
    postLoading: 'Chargement de l’article...',
    postNotFoundTitle: 'Article introuvable',
    postNotFoundDescription: 'Cet article n’existe pas ou a été déplacé.',
    postErrorTitle: 'Impossible de charger l’article',
    postErrorDescription: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    postFallbackNotice: 'Affiché dans la langue disponible par défaut.',
    projectsEyebrow: 'Projets',
    projectsHeading: 'Systèmes, outils et expérimentations',
    projectsSubtitle:
      'Projets sélectionnés axés sur l’architecture propre, la sécurité, l’automatisation et l’ingénierie avec l’IA.',
    projectsLoading: 'Chargement des projets...',
    projectsEmptyTitle: 'Aucun projet publié pour le moment',
    projectsEmptyDescription: 'De nouvelles études de cas techniques seront publiées bientôt.',
    projectsErrorTitle: 'Impossible de charger les projets',
    projectsErrorDescription: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    projectReadCase: 'Lire l’étude de cas',
    projectBackToList: 'Retour aux projets',
    projectGitHub: 'GitHub',
    projectViewGitHub: 'Voir sur GitHub',
    projectLiveDemo: 'Démo',
    projectLoading: 'Chargement du projet...',
    projectNotFoundTitle: 'Projet introuvable',
    projectNotFoundDescription: 'Ce projet n’existe pas ou n’est pas encore publié.',
    projectErrorTitle: 'Impossible de charger le projet',
    projectErrorDescription: 'Une erreur est survenue. Veuillez réessayer plus tard.',
    projectStatusProduction: 'Production',
    projectStatusOpenSource: 'Open Source',
    projectStatusInProgress: 'En cours',
    projectStatusArchived: 'Archivé',
    aboutEyebrow: 'À propos',
    aboutHeading: 'Développeur logiciel & IA',
    aboutDefaultBio:
      'Développeur passionné par l’ingénierie logicielle, les systèmes fiables et les nouvelles pratiques de développement avec l’intelligence artificielle.',
    aboutLinksHeading: 'Liens',
    aboutNoLinks: 'Aucun lien externe configuré pour le moment.',
    notFoundTitle: 'Page introuvable',
    notFoundDescription: 'La page demandée n’existe pas.',
    notFoundBackHome: 'Retour à l’accueil',
    adminLoginTitle: 'Connexion administration',
    adminUsername: 'Utilisateur',
    adminPassword: 'Mot de passe',
    adminLoginButton: 'Se connecter',
    adminInvalidCredentials: 'Identifiants invalides.',
    adminRateLimited: 'Trop de tentatives. Réessayez plus tard.',
    adminDashboardTitle: 'Gestion du contenu',
    adminLogout: 'Déconnexion',
    adminTabPosts: 'Articles',
    adminTabProjects: 'Projets',
    adminTabProfile: 'Profil',
    adminNewPost: 'Nouvel article',
    adminEditPost: 'Modifier l’article',
    adminNewProject: 'Nouveau projet',
    adminEditProject: 'Modifier le projet',
    adminSave: 'Enregistrer',
    adminEdit: 'Modifier',
    adminDelete: 'Supprimer',
    adminSaved: 'Enregistré avec succès.',
    adminSaveError: 'Erreur lors de l’enregistrement. Vérifiez les champs.',
    adminSlugConflict: 'Ce slug existe déjà. Choisissez un autre slug.',
    adminValidationError: 'Données invalides.',
    adminAvatarUrlLabel: 'URL de la photo de profil',
    adminTwoFactorTitle: 'Vérification en deux étapes',
    adminTwoFactorHint: 'Entrez le code à 6 chiffres généré par votre application d’authentification.',
    adminTwoFactorCode: 'Code d’authentification (6 chiffres)',
    adminTwoFactorVerify: 'Vérifier',
    adminTwoFactorBack: 'Retour',
    adminInvalidTwoFactorCode: 'Code invalide ou expiré. Réessayez.',
  },
  'pt-BR': {
    navAriaLabel: 'Navegação principal',
    navPosts: 'Posts',
    navProjects: 'Projetos',
    navAbout: 'Sobre mim',
    navAdmin: 'Admin',
    languageLabel: 'Idioma',
    themeLabel: 'Tema',
    themeSystem: 'Tema do sistema',
    themeDark: 'Tema escuro',
    themeLight: 'Tema claro',
    postsEyebrow: 'Diário de desenvolvimento',
    postsHeading: 'Notas e descobertas',
    postsSubtitle:
      'Experimentos práticos, arquitetura e fluxos de trabalho em desenvolvimento de software assistido por IA.',
    postsLoading: 'Carregando posts...',
    postsEmptyTitle: 'Nenhum post publicado ainda',
    postsEmptyDescription: 'Novas notas sobre desenvolvimento com IA serão publicadas em breve.',
    postsErrorTitle: 'Não foi possível carregar os posts',
    postsErrorDescription: 'Ocorreu um erro ao buscar os posts. Tente novamente em instantes.',
    postsReadMore: 'Ler post',
    postBackToList: 'Voltar para posts',
    postLoading: 'Carregando post...',
    postNotFoundTitle: 'Post não encontrado',
    postNotFoundDescription: 'Este post não existe ou foi removido.',
    postErrorTitle: 'Não foi possível carregar o post',
    postErrorDescription: 'Ocorreu um erro ao buscar o post. Tente novamente em instantes.',
    postFallbackNotice: 'Exibido no idioma padrão disponível.',
    projectsEyebrow: 'Projetos',
    projectsHeading: 'Sistemas, ferramentas e experimentos',
    projectsSubtitle:
      'Projetos selecionados com foco em arquitetura limpa, segurança, automação e engenharia com IA.',
    projectsLoading: 'Carregando projetos...',
    projectsEmptyTitle: 'Nenhum projeto publicado ainda',
    projectsEmptyDescription: 'Novos estudos de caso técnicos serão publicados em breve.',
    projectsErrorTitle: 'Não foi possível carregar os projetos',
    projectsErrorDescription: 'Ocorreu um erro ao buscar os projetos. Tente novamente em instantes.',
    projectReadCase: 'Ler case study',
    projectBackToList: 'Voltar para projetos',
    projectGitHub: 'GitHub',
    projectViewGitHub: 'Ver código no GitHub',
    projectLiveDemo: 'Live Demo',
    projectLoading: 'Carregando projeto...',
    projectNotFoundTitle: 'Projeto não encontrado',
    projectNotFoundDescription: 'Este projeto não existe ou ainda não foi publicado.',
    projectErrorTitle: 'Não foi possível carregar o projeto',
    projectErrorDescription: 'Ocorreu um erro ao buscar o projeto. Tente novamente em instantes.',
    projectStatusProduction: 'Production',
    projectStatusOpenSource: 'Open Source',
    projectStatusInProgress: 'Em andamento',
    projectStatusArchived: 'Arquivado',
    aboutEyebrow: 'Sobre mim',
    aboutHeading: 'Desenvolvedor de Software & IA',
    aboutDefaultBio:
      'Desenvolvedor focado em engenharia de software, sistemas confiáveis e descobertas práticas no desenvolvimento assistido por inteligência artificial.',
    aboutLinksHeading: 'Links',
    aboutNoLinks: 'Nenhum link externo configurado no momento.',
    notFoundTitle: 'Página não encontrada',
    notFoundDescription: 'A página solicitada não existe.',
    notFoundBackHome: 'Voltar para o início',
    adminLoginTitle: 'Login administrativo',
    adminUsername: 'Usuário',
    adminPassword: 'Senha',
    adminLoginButton: 'Entrar',
    adminInvalidCredentials: 'Credenciais inválidas.',
    adminRateLimited: 'Muitas tentativas. Tente novamente em instantes.',
    adminDashboardTitle: 'Gestão de conteúdo',
    adminLogout: 'Sair',
    adminTabPosts: 'Posts',
    adminTabProjects: 'Projetos',
    adminTabProfile: 'Perfil',
    adminNewPost: 'Novo post',
    adminEditPost: 'Editar post',
    adminNewProject: 'Novo projeto',
    adminEditProject: 'Editar projeto',
    adminSave: 'Salvar',
    adminEdit: 'Editar',
    adminDelete: 'Excluir',
    adminSaved: 'Salvo com sucesso.',
    adminSaveError: 'Erro ao salvar. Verifique os campos preenchidos.',
    adminSlugConflict: 'Este slug já existe. Escolha outro slug.',
    adminValidationError: 'Dados inválidos.',
    adminAvatarUrlLabel: 'URL da foto de perfil',
    adminTwoFactorTitle: 'Verificação em duas etapas',
    adminTwoFactorHint: 'Digite o código de 6 dígitos gerado pelo seu aplicativo autenticador.',
    adminTwoFactorCode: 'Código de autenticação (6 dígitos)',
    adminTwoFactorVerify: 'Verificar',
    adminTwoFactorBack: 'Voltar',
    adminInvalidTwoFactorCode: 'Código inválido ou expirado. Tente novamente.',
  },
  en: {
    navAriaLabel: 'Main navigation',
    navPosts: 'Posts',
    navProjects: 'Projects',
    navAbout: 'About',
    navAdmin: 'Admin',
    languageLabel: 'Language',
    themeLabel: 'Theme',
    themeSystem: 'System theme',
    themeDark: 'Dark theme',
    themeLight: 'Light theme',
    postsEyebrow: 'Development Log',
    postsHeading: 'Notes & Discoveries',
    postsSubtitle:
      'Practical experiments, software architecture, and workflows in AI-assisted software engineering.',
    postsLoading: 'Loading posts...',
    postsEmptyTitle: 'No posts published yet',
    postsEmptyDescription: 'New notes on AI-assisted development will be published soon.',
    postsErrorTitle: 'Could not load posts',
    postsErrorDescription: 'An error occurred while loading posts. Please try again later.',
    postsReadMore: 'Read post',
    postBackToList: 'Back to posts',
    postLoading: 'Loading post...',
    postNotFoundTitle: 'Post not found',
    postNotFoundDescription: 'This post does not exist or may have been moved.',
    postErrorTitle: 'Could not load post',
    postErrorDescription: 'An error occurred while loading this post. Please try again later.',
    postFallbackNotice: 'Displayed in the default available language.',
    projectsEyebrow: 'Projects',
    projectsHeading: 'Systems, tools & experiments',
    projectsSubtitle:
      'Selected projects focused on clean architecture, security, automation, and AI-assisted engineering.',
    projectsLoading: 'Loading projects...',
    projectsEmptyTitle: 'No projects published yet',
    projectsEmptyDescription: 'New technical case studies will be published soon.',
    projectsErrorTitle: 'Could not load projects',
    projectsErrorDescription: 'An error occurred while loading projects. Please try again later.',
    projectReadCase: 'Read case study',
    projectBackToList: 'Back to projects',
    projectGitHub: 'GitHub',
    projectViewGitHub: 'View on GitHub',
    projectLiveDemo: 'Live Demo',
    projectLoading: 'Loading project...',
    projectNotFoundTitle: 'Project not found',
    projectNotFoundDescription: 'This project does not exist or is not published yet.',
    projectErrorTitle: 'Could not load project',
    projectErrorDescription: 'An error occurred while loading this project. Please try again later.',
    projectStatusProduction: 'Production',
    projectStatusOpenSource: 'Open Source',
    projectStatusInProgress: 'In Progress',
    projectStatusArchived: 'Archived',
    aboutEyebrow: 'About',
    aboutHeading: 'Software & AI Developer',
    aboutDefaultBio:
      'Software developer focused on clean engineering, reliable systems, and practical discoveries in AI-assisted development.',
    aboutLinksHeading: 'Links',
    aboutNoLinks: 'No external links configured yet.',
    notFoundTitle: 'Page not found',
    notFoundDescription: 'The requested page does not exist.',
    notFoundBackHome: 'Back to home',
    adminLoginTitle: 'Admin sign in',
    adminUsername: 'Username',
    adminPassword: 'Password',
    adminLoginButton: 'Sign in',
    adminInvalidCredentials: 'Invalid credentials.',
    adminRateLimited: 'Too many attempts. Please try again later.',
    adminDashboardTitle: 'Content management',
    adminLogout: 'Sign out',
    adminTabPosts: 'Posts',
    adminTabProjects: 'Projects',
    adminTabProfile: 'Profile',
    adminNewPost: 'New post',
    adminEditPost: 'Edit post',
    adminNewProject: 'New project',
    adminEditProject: 'Edit project',
    adminSave: 'Save',
    adminEdit: 'Edit',
    adminDelete: 'Delete',
    adminSaved: 'Saved successfully.',
    adminSaveError: 'Failed to save. Check the form fields.',
    adminSlugConflict: 'This slug already exists. Choose a different slug.',
    adminValidationError: 'Invalid input.',
    adminAvatarUrlLabel: 'Profile photo URL',
    adminTwoFactorTitle: 'Two-factor verification',
    adminTwoFactorHint: 'Enter the 6-digit code from your authenticator app.',
    adminTwoFactorCode: 'Authentication code (6 digits)',
    adminTwoFactorVerify: 'Verify',
    adminTwoFactorBack: 'Back',
    adminInvalidTwoFactorCode: 'Invalid or expired code. Please try again.',
  },
};
