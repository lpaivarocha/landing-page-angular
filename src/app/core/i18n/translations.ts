import { SupportedLocale } from '../models/locale.model';

export interface UiTranslations {
  navAriaLabel: string;
  navPosts: string;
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
  postsEmptyTitle: string;
  postsEmptyDescription: string;
  postsReadMore: string;
  postBackToList: string;
  postNotFoundTitle: string;
  postNotFoundDescription: string;
  postFallbackNotice: string;
  aboutEyebrow: string;
  aboutHeading: string;
  aboutDefaultBio: string;
  aboutLinksHeading: string;
  aboutNoLinks: string;
  notFoundTitle: string;
  notFoundDescription: string;
  notFoundBackHome: string;
  footerTagline: string;
  adminLoginTitle: string;
  adminUsername: string;
  adminPassword: string;
  adminLoginButton: string;
  adminInvalidCredentials: string;
  adminRateLimited: string;
  adminDashboardTitle: string;
  adminLogout: string;
  adminTabPosts: string;
  adminTabProfile: string;
  adminNewPost: string;
  adminEditPost: string;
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
    navAbout: 'À propos',
    navAdmin: 'Admin',
    languageLabel: 'Langue',
    themeLabel: 'Thème',
    themeSystem: 'Thème du système',
    themeDark: 'Thème sombre',
    themeLight: 'Thème clair',
    postsEyebrow: 'Journal de développement IA',
    postsHeading: 'Notes et découvertes',
    postsSubtitle:
      'Expérimentations pratiques, architecture et flux de travail en développement logiciel assisté par l’IA.',
    postsEmptyTitle: 'Aucun article publié pour le moment',
    postsEmptyDescription: 'De nouvelles notes sur le développement avec l’IA arrivent bientôt.',
    postsReadMore: 'Lire l’article',
    postBackToList: 'Retour aux articles',
    postNotFoundTitle: 'Article introuvable',
    postNotFoundDescription: 'Cet article n’existe pas ou a été déplacé.',
    postFallbackNotice: 'Affiché dans la langue disponible par défaut.',
    aboutEyebrow: 'À propos',
    aboutHeading: 'Développeur logiciel & IA',
    aboutDefaultBio:
      'Développeur passionné par l’ingénierie logicielle, les systèmes fiables et les nouvelles pratiques de développement avec l’intelligence artificielle.',
    aboutLinksHeading: 'Liens',
    aboutNoLinks: 'Aucun lien externe configuré pour le moment.',
    notFoundTitle: 'Page introuvable',
    notFoundDescription: 'La page demandée n’existe pas.',
    notFoundBackHome: 'Retour à l’accueil',
    footerTagline: 'Construit avec Angular · Minimal Dark',
    adminLoginTitle: 'Connexion administration',
    adminUsername: 'Utilisateur',
    adminPassword: 'Mot de passe',
    adminLoginButton: 'Se connecter',
    adminInvalidCredentials: 'Identifiants invalides.',
    adminRateLimited: 'Trop de tentatives. Réessayez plus tard.',
    adminDashboardTitle: 'Gestion du contenu',
    adminLogout: 'Déconnexion',
    adminTabPosts: 'Articles',
    adminTabProfile: 'Profil',
    adminNewPost: 'Nouvel article',
    adminEditPost: 'Modifier l’article',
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
    navAbout: 'Sobre mim',
    navAdmin: 'Admin',
    languageLabel: 'Idioma',
    themeLabel: 'Tema',
    themeSystem: 'Tema do sistema',
    themeDark: 'Tema escuro',
    themeLight: 'Tema claro',
    postsEyebrow: 'Diário de desenvolvimento com IA',
    postsHeading: 'Notas e descobertas',
    postsSubtitle:
      'Experimentos práticos, arquitetura e fluxos de trabalho em desenvolvimento de software assistido por IA.',
    postsEmptyTitle: 'Nenhum post publicado ainda',
    postsEmptyDescription: 'Novas notas sobre desenvolvimento com IA serão publicadas em breve.',
    postsReadMore: 'Ler post',
    postBackToList: 'Voltar para posts',
    postNotFoundTitle: 'Post não encontrado',
    postNotFoundDescription: 'Este post não existe ou foi removido.',
    postFallbackNotice: 'Exibido no idioma padrão disponível.',
    aboutEyebrow: 'Sobre mim',
    aboutHeading: 'Desenvolvedor de Software & IA',
    aboutDefaultBio:
      'Desenvolvedor focado em engenharia de software, sistemas confiáveis e descobertas práticas no desenvolvimento assistido por inteligência artificial.',
    aboutLinksHeading: 'Links',
    aboutNoLinks: 'Nenhum link externo configurado no momento.',
    notFoundTitle: 'Página não encontrada',
    notFoundDescription: 'A página solicitada não existe.',
    notFoundBackHome: 'Voltar para o início',
    footerTagline: 'Construído com Angular · Minimal Dark',
    adminLoginTitle: 'Login administrativo',
    adminUsername: 'Usuário',
    adminPassword: 'Senha',
    adminLoginButton: 'Entrar',
    adminInvalidCredentials: 'Credenciais inválidas.',
    adminRateLimited: 'Muitas tentativas. Tente novamente em instantes.',
    adminDashboardTitle: 'Gestão de conteúdo',
    adminLogout: 'Sair',
    adminTabPosts: 'Posts',
    adminTabProfile: 'Perfil',
    adminNewPost: 'Novo post',
    adminEditPost: 'Editar post',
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
    navAbout: 'About',
    navAdmin: 'Admin',
    languageLabel: 'Language',
    themeLabel: 'Theme',
    themeSystem: 'System theme',
    themeDark: 'Dark theme',
    themeLight: 'Light theme',
    postsEyebrow: 'AI Development Log',
    postsHeading: 'Notes & Discoveries',
    postsSubtitle:
      'Practical experiments, software architecture, and workflows in AI-assisted software engineering.',
    postsEmptyTitle: 'No posts published yet',
    postsEmptyDescription: 'New notes on AI-assisted development will be published soon.',
    postsReadMore: 'Read post',
    postBackToList: 'Back to posts',
    postNotFoundTitle: 'Post not found',
    postNotFoundDescription: 'This post does not exist or may have been moved.',
    postFallbackNotice: 'Displayed in the default available language.',
    aboutEyebrow: 'About',
    aboutHeading: 'Software & AI Developer',
    aboutDefaultBio:
      'Software developer focused on clean engineering, reliable systems, and practical discoveries in AI-assisted development.',
    aboutLinksHeading: 'Links',
    aboutNoLinks: 'No external links configured yet.',
    notFoundTitle: 'Page not found',
    notFoundDescription: 'The requested page does not exist.',
    notFoundBackHome: 'Back to home',
    footerTagline: 'Built with Angular · Minimal Dark',
    adminLoginTitle: 'Admin sign in',
    adminUsername: 'Username',
    adminPassword: 'Password',
    adminLoginButton: 'Sign in',
    adminInvalidCredentials: 'Invalid credentials.',
    adminRateLimited: 'Too many attempts. Please try again later.',
    adminDashboardTitle: 'Content management',
    adminLogout: 'Sign out',
    adminTabPosts: 'Posts',
    adminTabProfile: 'Profile',
    adminNewPost: 'New post',
    adminEditPost: 'Edit post',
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
