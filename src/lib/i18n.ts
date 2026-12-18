import type { IngredientCategory } from '../types/recipe';

export type Locale = 'en' | 'it';

export const LOCALE_STORAGE_KEY = 'ricette_locale_v1';

export function detectInitialLocale(
  stored?: string | null,
  navigatorLanguage?: string | null,
): Locale {
  if (stored === 'en' || stored === 'it') {
    return stored;
  }
  const nav =
    navigatorLanguage !== undefined
      ? navigatorLanguage
      : typeof navigator !== 'undefined'
        ? navigator.language
        : '';
  if (typeof nav === 'string' && nav.trim().toLowerCase().startsWith('it')) {
    return 'it';
  }
  return 'en';
}

export interface TranslationDictionary {
  common: {
    cancel: string;
    save: string;
    saving: string;
    delete: string;
    confirm: string;
    close: string;
    retry: string;
    back: string;
    yes: string;
    no: string;
    clear: string;
    add: string;
    edit: string;
    reset: string;
    onlineOnlyTooltip: string;
    switchToLight: string;
    switchToDark: string;
    languageToggleAria: string;
  };
  categories: Record<IngredientCategory, string>;
  app: {
    openingBook: string;
    openingShared: string;
    loadingEditor: string;
    startingCookMode: string;
    loadingBulkReview: string;
    offlineBannerBefore: string;
    offlineBannerAfter: string;
    syncNow: string;
    offlineNoCache: string;
    loadErrorFallback: string;
    backOnlineSynced: string;
    savedRecipe: (title: string) => string;
    updatedRecipe: (title: string) => string;
    deletedRecipe: (title: string) => string;
    deleteError: string;
    groupCreated: (name: string) => string;
    groupUpdated: (name: string) => string;
    groupDeleted: string;
    restoredToast: (
      importedRecipes: number,
      createdGroups: number,
      skippedRecipes: number,
      failedRecipes: number,
    ) => string;
    shareResetToast: string;
    shareRevokedToast: string;
    exportedToast: (count: number) => string;
    demoRestoredToast: string;
    emptyBookTitle: string;
    emptyBookSubtitle: string;
    importAiJson: string;
    newRecipe: string;
    restoreBackup: string;
    restoreDemo: string;
    noMatchesTitle: string;
    noMatchesSubtitle: string;
    clearAllFilters: string;
    dismissNotification: string;
    localDemo: string;
    signedIn: string;
    favoriteAdded: (title: string) => string;
    favoriteRemoved: (title: string) => string;
    favoriteError: string;
    saveSharedRequireAuth: string;
    saveCollectionRequireAuth: string;
    bulkImportedToast: (count: number) => string;
  };
  header: {
    offline: string;
    importAi: string;
    newRecipe: string;
    newRecipeShort: string;
    menuAria: string;
    closeMenuAria: string;
    restore: string;
    exportJson: string;
    exitDemo: string;
    signOut: string;
    importAiTitle: string;
    newRecipeTitle: string;
    restoreTitle: string;
    restoreAria: string;
    exportTitle: (count: number) => string;
    offlineTooltip: string;
  };
  auth: {
    headline: string;
    subhead: string;
    features: [
      { title: string; description: string },
      { title: string; description: string },
      { title: string; description: string },
    ];
    signInTab: string;
    createAccountTab: string;
    emailLabel: string;
    emailPlaceholder: string;
    passwordLabel: string;
    passwordPlaceholder: string;
    emailRequired: string;
    passwordMinLength: string;
    authFailed: string;
    accountCreatedNotice: string;
    pleaseWait: string;
    signInCta: string;
    createAccountCta: string;
    continueWithGoogle: string;
    redirectingGoogle: string;
    orContinueWithEmail: string;
    oauthCancelled: string;
    oauthProviderDisabled: string;
    oauthOffline: string;
    oauthFailed: string;
    authHint: string;
    exploreDemoLink: string;
    envNotConfigured: string;
    connectOrTryTitle: string;
    tryDemoBefore: string;
    tryDemoStrong: string;
    tryDemoAfter: string;
    tryDemoCta: string;
    setupTitle: string;
    setupStep1: string;
    setupStep2: string;
    setupStep3: string;
  };
  search: {
    ariaLabel: string;
    searchPlaceholder: string;
    clearQuery: string;
    manageGroups: string;
    allPill: string;
    favoritesPill: string;
    fridgePlaceholder: string;
    addBtn: string;
    fromPantry: string;
    recipeCount: (count: number) => string;
    matchAll: string;
    matchAny: string;
    removeIngredientAria: (name: string) => string;
    showingOf: (filtered: number, total: number) => string;
    clearFilters: string;
  };
  card: {
    ingredientCount: (count: number) => string;
    addFavoriteAria: (title: string) => string;
    removeFavoriteAria: (title: string) => string;
  };
  detail: {
    backToRecipes: string;
    cookMode: string;
    cookModeShort: string;
    viewFullPhoto: string;
    share: string;
    shared: string;
    edit: string;
    delete: string;
    deleteConfirmPrompt: string;
    deleting: string;
    favorite: string;
    favorited: string;
    addFavoriteAria: string;
    removeFavoriteAria: string;
    prepTime: (minutes: number) => string;
    cookTime: (minutes: number) => string;
    totalTime: (minutes: number) => string;
    servingsLabel: (formatted: string) => string;
    decreaseServings: string;
    increaseServings: string;
    resetServingsTitle: string;
    reset: string;
    scaleLabel: string;
    ingredientsTitle: string;
    clearChecks: (count: number) => string;
    clickToSearch: string;
    markReadyAria: (name: string) => string;
    preparationTitle: string;
    noSteps: string;
    kitchenNotes: string;
    externalLinks: string;
    onlineOnlyShare: string;
    onlineOnlyEdit: string;
    onlineOnlyDelete: string;
    onlineOnlyFavorite: string;
  };
  cook: {
    exitCookMode: string;
    ingredientsProgress: (checked: number, total: number) => string;
    stepsDone: (done: number, total: number) => string;
    totalTime: (minutes: number) => string;
    servingsScalerAria: string;
    servingsLabel: (formatted: string) => string;
    decreaseServings: string;
    increaseServings: string;
    resetServings: string;
    screenAwakeOn: string;
    screenAwakeOff: string;
    wakeLockActiveTitle: string;
    wakeLockInactiveTitle: string;
    wakeLockUnavailable: string;
    wakeLockUnavailableTitle: string;
    resetChecks: string;
    stepsTab: (done: number, total: number) => string;
    ingredientsTab: (checked: number, total: number) => string;
    scaledBadge: (scale: string) => string;
    ingredientsHeading: string;
    noIngredients: string;
    preparationHeading: string;
    focusStep: string;
    allSteps: string;
    stepOf: (current: number, total: number) => string;
    doneBadge: string;
    previous: string;
    doneAndNext: string;
    markStepDone: string;
    next: string;
    noSteps: string;
    kitchenNotes: string;
    timersTitle: string;
    addTimer: string;
    addTimerTitle: string;
    detectedTimersLabel: string;
    presetChipHint: string;
    timerReady: string;
    timerRunning: string;
    timerPaused: string;
    timerDone: string;
    timerDoneBanner: string;
    timerMinutesShort: string;
    timerSecondsShort: string;
    timerMinutesAria: string;
    timerSecondsAria: string;
    timerStart: string;
    timerPause: string;
    timerResume: string;
    timerReset: string;
    timerDismiss: string;
    stepTimerLabel: (stepNum: number) => string;
    manualTimerLabel: (num: number) => string;
    timerRangeHint: (minSummary: string, maxSummary: string) => string;
    activeTimersCount: (count: number) => string;
  };
  form: {
    back: string;
    newRecipe: string;
    editRecipe: string;
    importFromAi: string;
    importedWarningsHeading: string;
    unmatchedGroupsHeading: string;
    createAndAssign: (name: string) => string;
    titleLabel: string;
    titlePlaceholder: string;
    descriptionLabel: string;
    descriptionPlaceholder: string;
    servingsLabel: string;
    prepLabel: string;
    cookLabel: string;
    languageLabel: string;
    languagePlaceholder: string;
    photoHeading: string;
    photoHint: string;
    removePhoto: string;
    choosePhoto: string;
    compressingPhoto: string;
    photoFormats: string;
    privateStorage: string;
    replacePhoto: string;
    compressing: string;
    groupsHeading: string;
    groupsHint: string;
    quickGroupPlaceholder: string;
    addGroup: string;
    addingGroup: string;
    ingredientsHeading: string;
    ingredientsHint: string;
    addIngredient: string;
    qtyLabel: string;
    qtyPlaceholder: string;
    unitLabel: string;
    unitPlaceholder: string;
    baseNameLabel: string;
    baseNamePlaceholder: string;
    detailLabel: string;
    detailPlaceholder: string;
    categoryAria: string;
    moveUpAria: string;
    moveDownAria: string;
    removeIngredientAria: string;
    stepsHeading: string;
    addStep: string;
    stepPlaceholder: (n: number) => string;
    moveStepUpAria: string;
    moveStepDownAria: string;
    removeStepAria: string;
    kitchenNotesLabel: string;
    kitchenNotesPlaceholder: string;
    externalLinksHeading: string;
    addLink: string;
    noLinksHint: string;
    linkLabelPlaceholder: string;
    removeLinkAria: string;
    saveChanges: string;
    saveRecipe: string;
    titleRequired: string;
    servingsInvalid: string;
    prepInvalid: string;
    cookInvalid: string;
    languageInvalid: string;
    ingredientNeedBase: (index: number) => string;
    ingredientQtyInvalid: (base: string) => string;
    ingredientAtLeastOne: string;
    externalLinkInvalid: (index: number, error: string) => string;
    saveFailed: string;
  };
  aiImport: {
    title: string;
    subtitle: string;
    closeAria: string;
    singleRecipe: string;
    bulkImport: string;
    step1Prefix: string;
    multiImportMode: string;
    singleRecipeMode: string;
    collectMultipleTitle: string;
    copyStandardPromptTitle: string;
    copyAiPrompt: string;
    copied: string;
    view: string;
    hide: string;
    bulkStep1Strong: string;
    bulkStep1Rest: string;
    bulkStep2Strong: string;
    bulkStep2Rest: string;
    bulkStep3Strong: string;
    bulkStep3Rest: string;
    copyFallbackBefore: string;
    copyFallbackAfter: string;
    selectAll: string;
    promptAria: string;
    step2Label: string;
    tryBulkSample: string;
    tryItalianSample: string;
    tryEnglishSample: string;
    clear: string;
    bulkPlaceholder: string;
    singlePlaceholder: string;
    validSingleReady: (title: string) => string;
    validSingleMeta: (ingCount: number, stepCount: number) => string;
    validMultiReady: (validCount: number, invalidCount: number) => string;
    validMultiHint: string;
    reviewBatch: (count: number) => string;
    reviewBatchImport: string;
    importAndFill: string;
    cancel: string;
  };
  bulkReview: {
    discardBatch: string;
    title: string;
    subtitle: string;
    saveSelected: (count: number) => string;
    savingProgress: (done: number, total: number) => string;
    reviewDraftTitle: (title: string) => string;
    applyToBatch: string;
    selectAll: string;
    deselectAll: string;
    selectedOf: (selected: number, total: number) => string;
    groupSelectAria: string;
    applyGroupToSelected: string;
    unmatchedGroupsHeading: string;
    createAndAssign: (name: string, count: number) => string;
    noValidTitle: string;
    noValidSubtitle: string;
    readyBadge: string;
    editedBadge: string;
    normalizedBadge: string;
    duplicateBadge: string;
    servingsMeta: (servings: number) => string;
    ingredientsStepsMeta: (ingredients: number, steps: number) => string;
    linksMeta: (count: number) => string;
    moreCount: (count: number) => string;
    reviewAndEdit: string;
    remove: string;
    needsFixingTitle: (count: number) => string;
    needsFixingHint: string;
    dismiss: string;
    revalidateAndAdd: string;
    partialSaveError: (saved: number, total: number) => string;
    selectAria: (title: string) => string;
  };
  groupsModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    offlineNotice: string;
    createHeading: string;
    namePlaceholder: string;
    descPlaceholder: string;
    colorLabel: string;
    selectColorAria: (color: string) => string;
    createGroup: string;
    creating: string;
    yourGroups: (count: number) => string;
    emptyGroups: string;
    recipeCount: (count: number) => string;
    sharedBadge: string;
    deleteConfirmPrompt: string;
    shareGroupAria: (name: string) => string;
    shareOnlineOnly: string;
    shareCollectionTitle: (name: string) => string;
    editGroupAria: (name: string) => string;
    deleteGroupAria: (name: string) => string;
    nameRequired: string;
    nameEmpty: string;
  };
  backupModal: {
    title: string;
    subtitle: string;
    closeAria: string;
    chooseFileDefault: string;
    schemaHint: string;
    selectFile: string;
    chooseAnother: string;
    orPasteJson: string;
    hideJsonBox: string;
    pasteLabel: string;
    validBackup: string;
    exportedOn: (date: string) => string;
    toImport: string;
    newGroups: string;
    skipped: string;
    duplicateHandling: string;
    skipMatchingTitle: string;
    skipMatchingDesc: string;
    importAllTitle: string;
    importAllDesc: string;
    photosNotice: (count: number) => string;
    readyToRestore: string;
    ingCount: (count: number) => string;
    moreRecipes: (count: number) => string;
    allExistNotice: string;
    restoring: string;
    restoringRecipeProgress: (current: number, total: number) => string;
    creatingGroupsProgress: (count: number) => string;
    restoreBackup: string;
    readFileError: string;
  };
  shareModal: {
    shareRecipe: string;
    shareCollection: string;
    closeAria: string;
    readOnlyHeading: string;
    readOnlyDesc: string;
    demoNotice: string;
    noActiveLink: string;
    noActiveLinkHint: string;
    createShareLink: string;
    creatingLink: string;
    shareUrlLabel: string;
    copy: string;
    copied: string;
    copyFallbackError: string;
    previewSharedView: string;
    resetLink: string;
    revoke: string;
    revoking: string;
    recipeCountSuffix: (count: number) => string;
  };
  sharedView: {
    sharedWithYou: string;
    subtitle: string;
    myRecipeBook: string;
    openRicetteSignIn: string;
    loadingShared: string;
    errorTitle: string;
    goToRicette: string;
    unavailableTitle: string;
    unavailableDesc: string;
    openRicette: string;
    savePromptSignedIn: string;
    savePromptSignedOut: string;
    savedToBook: string;
    saving: string;
    saveToMyBook: string;
    signInToSave: string;
    backToCollection: (name: string) => string;
    sharedCollection: string;
    recipeCount: (count: number) => string;
    saveCollectionCta: string;
    savingCollection: string;
    signInToSaveCollection: string;
    collectionSaved: (name: string, imported: number) => string;
    collectionSavedWithSkipped: (
      name: string,
      imported: number,
      skipped: number,
    ) => string;
    emptyCollection: string;
    servShort: (servings: number) => string;
    minShort: (minutes: number) => string;
    ingredientsCount: (count: number) => string;
  };
}

export const en: TranslationDictionary = {
  common: {
    cancel: 'Cancel',
    save: 'Save',
    saving: 'Saving...',
    delete: 'Delete',
    confirm: 'Confirm',
    close: 'Close',
    retry: 'Retry',
    back: 'Back',
    yes: 'Yes',
    no: 'No',
    clear: 'Clear',
    add: 'Add',
    edit: 'Edit',
    reset: 'Reset',
    onlineOnlyTooltip: 'Available when back online',
    switchToLight: 'Switch to light theme',
    switchToDark: 'Switch to warm dark theme',
    languageToggleAria: 'Switch interface language',
  },
  categories: {
    produce: 'Produce',
    dairy: 'Dairy & Eggs',
    meat_seafood: 'Meat & Seafood',
    pantry: 'Pantry',
    bakery: 'Bakery',
    spices_herbs: 'Spices & Herbs',
    frozen: 'Frozen',
    beverages: 'Beverages',
    other: 'Other',
  },
  app: {
    openingBook: 'Opening your recipe book...',
    openingShared: 'Opening shared recipe...',
    loadingEditor: 'Loading editor...',
    startingCookMode: 'Starting Cook Mode...',
    loadingBulkReview: 'Loading Bulk Review...',
    offlineBannerBefore: 'Offline mode — viewing your cached library synced',
    offlineBannerAfter:
      '. Search, favorites filter, servings scaling, Cook Mode, and Export JSON work offline; editing resumes once reconnected.',
    syncNow: 'Sync now',
    offlineNoCache:
      'You are offline and no cached recipe library is available on this device yet.',
    loadErrorFallback: 'Could not load your recipes.',
    backOnlineSynced: 'Back online — recipe library synced.',
    savedRecipe: (title) => `Saved "${title}".`,
    updatedRecipe: (title) => `Updated "${title}".`,
    deletedRecipe: (title) => `Deleted "${title}".`,
    deleteError: 'Could not delete recipe.',
    groupCreated: (name) => `Group "${name}" created.`,
    groupUpdated: (name) => `Updated group "${name}".`,
    groupDeleted: 'Group deleted (recipes kept safely).',
    restoredToast: (importedRecipes, createdGroups, skippedRecipes, failedRecipes) => {
      const parts = [
        `Restored ${importedRecipes} ${importedRecipes === 1 ? 'recipe' : 'recipes'}`,
      ];
      if (createdGroups > 0) {
        parts.push(
          `and ${createdGroups} ${createdGroups === 1 ? 'group' : 'groups'}`,
        );
      }
      const extra: string[] = [];
      if (skippedRecipes > 0) extra.push(`${skippedRecipes} skipped`);
      if (failedRecipes > 0) extra.push(`${failedRecipes} failed`);
      const suffix = extra.length > 0 ? ` (${extra.join(', ')})` : '.';
      return `${parts.join(' ')}${suffix}`;
    },
    shareResetToast: 'Share link reset — previous link revoked.',
    shareRevokedToast: 'Share link revoked.',
    exportedToast: (count) =>
      `Exported ${count} ${count === 1 ? 'recipe' : 'recipes'} to JSON.`,
    demoRestoredToast: 'Demo cookbook restored.',
    emptyBookTitle: 'Your recipe book is empty',
    emptyBookSubtitle:
      'Add your first recipe manually, import via AI JSON, or restore from an exported Ricette backup.',
    importAiJson: 'Import from AI JSON',
    newRecipe: 'New Recipe',
    restoreBackup: 'Restore Backup',
    restoreDemo: 'Restore Demo Recipes',
    noMatchesTitle: 'No recipes match these filters',
    noMatchesSubtitle:
      'Try removing an ingredient chip, switching from Match ALL to Match ANY, or clearing your search query.',
    clearAllFilters: 'Clear all filters',
    dismissNotification: 'Dismiss notification',
    localDemo: 'Local Demo',
    signedIn: 'Signed in',
    favoriteAdded: (title) => `Added "${title}" to favorites.`,
    favoriteRemoved: (title) => `Removed "${title}" from favorites.`,
    favoriteError: 'Could not update favorite status.',
    saveSharedRequireAuth: 'Sign in or open Demo Mode to save recipes.',
    saveCollectionRequireAuth: 'Sign in or open Demo Mode to save collections.',
    bulkImportedToast: (count) =>
      `Imported ${count} ${count === 1 ? 'recipe' : 'recipes'} into your library.`,
  },
  header: {
    offline: 'Offline',
    importAi: 'Import AI',
    newRecipe: 'New Recipe',
    newRecipeShort: 'New',
    menuAria: 'Open menu',
    closeMenuAria: 'Close menu',
    restore: 'Restore',
    exportJson: 'Export JSON',
    exitDemo: 'Exit Demo',
    signOut: 'Sign out',
    importAiTitle: 'Import from AI',
    newRecipeTitle: 'Create new recipe',
    restoreTitle: 'Restore recipes & groups from backup JSON',
    restoreAria: 'Restore backup JSON',
    exportTitle: (count) => `Export all ${count} recipes to JSON`,
    offlineTooltip: 'Available when back online',
  },
  auth: {
    headline:
      'Your kitchen notebook — synced everywhere, searchable by what is in your fridge.',
    subhead:
      'Collect family recipes, cookbook scans, and saved social clips in one calm, ad-free PWA backed by your own Supabase database.',
    features: [
      {
        title: 'Structured ingredients & fridge search',
        description:
          'Filter by one or more ingredients, collections, favorites, or recipe keywords.',
      },
      {
        title: 'Zero-cost BYO-LLM import',
        description:
          'Copy our bilingual IT/EN prompt into ChatGPT, Gemini, or Claude and paste back JSON.',
      },
      {
        title: 'Private cloud sync & compressed WebP photos',
        description:
          'Strict Row Level Security per account plus client-side ~150 KB photo compression.',
      },
    ],
    signInTab: 'Sign in',
    createAccountTab: 'Create account',
    emailLabel: 'Email',
    emailPlaceholder: 'you@example.com',
    passwordLabel: 'Password',
    passwordPlaceholder: 'At least 6 characters',
    emailRequired: 'Please enter your email address.',
    passwordMinLength: 'Password must be at least 6 characters.',
    authFailed: 'Authentication failed.',
    accountCreatedNotice:
      'Account created! Check your inbox for the confirmation link before signing in.',
    pleaseWait: 'Please wait...',
    signInCta: 'Sign in to my recipes',
    createAccountCta: 'Create account',
    continueWithGoogle: 'Continue with Google',
    redirectingGoogle: 'Redirecting to Google...',
    orContinueWithEmail: 'or with email',
    oauthCancelled:
      'Google sign-in was cancelled. You can try again or sign in with email and password.',
    oauthProviderDisabled:
      'Google sign-in is not enabled in Supabase yet. Enable the Google provider in Supabase Dashboard -> Authentication -> Providers.',
    oauthOffline: 'You are offline. Reconnect to sign in with Google.',
    oauthFailed: 'Could not complete Google sign-in. Please try again.',
    authHint:
      'Sign in with Google or email and password. Using the same verified email automatically accesses the same recipe book.',
    exploreDemoLink: 'Or explore Local Demo Mode without signing in',
    envNotConfigured: 'Supabase env vars not configured yet',
    connectOrTryTitle: 'Connect Supabase or try locally',
    tryDemoBefore: 'You can test every Ricette feature right now in',
    tryDemoStrong: 'Local Demo Mode',
    tryDemoAfter:
      '(stored in your browser with sample IT/EN recipes, fridge search, AI import, WebP photo compression, and JSON export).',
    tryDemoCta: 'Try Local Demo Mode',
    setupTitle: 'Ready to enable multi-device cloud sync?',
    setupStep1: 'Run supabase/schema.sql in your Supabase SQL Editor.',
    setupStep2:
      'Copy .env.example to .env.local and add VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.',
    setupStep3: 'Restart the dev server to sign in with your account.',
  },
  search: {
    ariaLabel: 'Search and filter recipes',
    searchPlaceholder: 'Search recipes by title, notes, or ingredients...',
    clearQuery: 'Clear search query',
    manageGroups: 'Manage Groups',
    allPill: 'All',
    favoritesPill: 'Favorites',
    fridgePlaceholder:
      "What's in your fridge? Type an ingredient (e.g. pomodoro, aglio) and press Enter...",
    addBtn: 'Add',
    fromPantry: 'From your pantry',
    recipeCount: (count) => `${count} ${count === 1 ? 'recipe' : 'recipes'}`,
    matchAll: 'Match ALL',
    matchAny: 'Match ANY',
    removeIngredientAria: (name) => `Remove ${name}`,
    showingOf: (filtered, total) =>
      `Showing ${filtered} of ${total} ${total === 1 ? 'recipe' : 'recipes'}`,
    clearFilters: 'Clear filters',
  },
  card: {
    ingredientCount: (count) =>
      `${count} ${count === 1 ? 'ingredient' : 'ingredients'}`,
    addFavoriteAria: (title) => `Add "${title}" to favorites`,
    removeFavoriteAria: (title) => `Remove "${title}" from favorites`,
  },
  detail: {
    backToRecipes: 'Back to recipes',
    cookMode: 'Cook Mode',
    cookModeShort: 'Cook',
    viewFullPhoto: 'View full photo',
    share: 'Share',
    shared: 'Shared',
    edit: 'Edit',
    delete: 'Delete',
    deleteConfirmPrompt: 'Delete permanently?',
    deleting: 'Deleting...',
    favorite: 'Favorite',
    favorited: 'Favorited',
    addFavoriteAria: 'Add to favorites',
    removeFavoriteAria: 'Remove from favorites',
    prepTime: (minutes) => `Prep ${minutes}m`,
    cookTime: (minutes) => `Cook ${minutes}m`,
    totalTime: (minutes) => `Total ${minutes}m`,
    servingsLabel: (formatted) => `${formatted} servings`,
    decreaseServings: 'Decrease servings',
    increaseServings: 'Increase servings',
    resetServingsTitle: 'Reset to original servings',
    reset: 'Reset',
    scaleLabel: 'Scale:',
    ingredientsTitle: 'Ingredients',
    clearChecks: (count) => `Clear checks (${count})`,
    clickToSearch: 'Click ingredient to search',
    markReadyAria: (name) => `Mark ${name} as ready`,
    preparationTitle: 'Preparation',
    noSteps: 'No preparation steps recorded yet.',
    kitchenNotes: 'Kitchen Notes',
    externalLinks: 'External Links',
    onlineOnlyShare: 'Sharing is available when back online',
    onlineOnlyEdit: 'Editing resumes when back online',
    onlineOnlyDelete: 'Deleting resumes when back online',
    onlineOnlyFavorite: 'Updating favorites resumes when back online',
  },
  cook: {
    exitCookMode: 'Exit Cook Mode',
    ingredientsProgress: (checked, total) =>
      `${checked}/${total} ingredients`,
    stepsDone: (done, total) => `${done}/${total} steps done`,
    totalTime: (minutes) => `${minutes}m total`,
    servingsScalerAria: 'Cook mode servings scaler',
    servingsLabel: (formatted) => `${formatted} servings`,
    decreaseServings: 'Decrease servings',
    increaseServings: 'Increase servings',
    resetServings: 'Reset servings',
    screenAwakeOn: 'Screen Awake ON',
    screenAwakeOff: 'Screen Awake OFF',
    wakeLockActiveTitle: 'Screen Wake Lock active — click to allow screen sleep',
    wakeLockInactiveTitle: 'Keep screen awake while cooking',
    wakeLockUnavailable: 'Wake Lock N/A',
    wakeLockUnavailableTitle: 'Screen Wake Lock is not supported in this browser',
    resetChecks: 'Reset checks',
    stepsTab: (done, total) => `Steps (${done}/${total})`,
    ingredientsTab: (checked, total) => `Ingredients (${checked}/${total})`,
    scaledBadge: (scale) => `${scale}× scaled`,
    ingredientsHeading: 'Ingredients',
    noIngredients: 'No structured ingredients recorded for this recipe.',
    preparationHeading: 'Preparation',
    focusStep: 'Focus Step',
    allSteps: 'All Steps',
    stepOf: (current, total) => `Step ${current} of ${total}`,
    doneBadge: 'Done',
    previous: 'Previous',
    doneAndNext: 'Done & Next Step',
    markStepDone: 'Mark Step Done',
    next: 'Next',
    noSteps: 'No preparation steps recorded for this recipe.',
    kitchenNotes: 'Kitchen Notes',
    timersTitle: 'Kitchen Timers',
    addTimer: 'Add Timer',
    addTimerTitle: 'Stage a custom timer (starts manually)',
    detectedTimersLabel: 'Detected timers:',
    presetChipHint: 'Click to preset timer (starts manually)',
    timerReady: 'Ready',
    timerRunning: 'Running',
    timerPaused: 'Paused',
    timerDone: 'Done!',
    timerDoneBanner: 'Timer finished',
    timerMinutesShort: 'min',
    timerSecondsShort: 'sec',
    timerMinutesAria: 'Timer minutes',
    timerSecondsAria: 'Timer seconds',
    timerStart: 'Start',
    timerPause: 'Pause',
    timerResume: 'Resume',
    timerReset: 'Reset',
    timerDismiss: 'Dismiss timer',
    stepTimerLabel: (stepNum) => `Step ${stepNum}`,
    manualTimerLabel: (num) => `Timer #${num}`,
    timerRangeHint: (minSummary, maxSummary) =>
      `Preset ${minSummary} (range ${minSummary}–${maxSummary})`,
    activeTimersCount: (count) =>
      `${count} ${count === 1 ? 'timer' : 'timers'}`,
  },
  form: {
    back: 'Back',
    newRecipe: 'New Recipe',
    editRecipe: 'Edit Recipe',
    importFromAi: 'Import from AI JSON',
    importedWarningsHeading: 'Imported with minor normalization:',
    unmatchedGroupsHeading:
      'AI suggested new collections not in your groups yet:',
    createAndAssign: (name) => `Create & assign "${name}"`,
    titleLabel: 'Title *',
    titlePlaceholder: 'e.g. Spaghetti alla Carbonara della Nonna',
    descriptionLabel: 'Description',
    descriptionPlaceholder: 'Short summary or story behind this dish...',
    servingsLabel: 'Servings',
    prepLabel: 'Prep (min)',
    cookLabel: 'Cook (min)',
    languageLabel: 'Language',
    languagePlaceholder: 'it / en',
    photoHeading: 'Recipe Photo',
    photoHint: 'Compressed automatically in browser (~150 KB WebP, max 1080px).',
    removePhoto: 'Remove',
    choosePhoto: 'Choose a photo',
    compressingPhoto: 'Compressing photo...',
    photoFormats: 'JPEG, PNG, or WebP',
    privateStorage: 'Private per-user storage',
    replacePhoto: 'Replace photo',
    compressing: 'Compressing...',
    groupsHeading: 'Groups & Collections',
    groupsHint: 'Assign one or more collections to this recipe.',
    quickGroupPlaceholder: 'Quick-create a new group...',
    addGroup: 'Add Group',
    addingGroup: 'Adding...',
    ingredientsHeading: 'Ingredients *',
    ingredientsHint:
      'Use lowercase singular base_name (e.g. pomodoro, garlic) for fridge search. Leave quantity blank for "to taste" / q.b.',
    addIngredient: 'Add ingredient',
    qtyLabel: 'Qty',
    qtyPlaceholder: 'Qty (opt)',
    unitLabel: 'Unit',
    unitPlaceholder: 'g, ml, q.b.',
    baseNameLabel: 'Base name *',
    baseNamePlaceholder: 'base_name *',
    detailLabel: 'Detail',
    detailPlaceholder: 'diced, ripe...',
    categoryAria: 'Ingredient category',
    moveUpAria: 'Move ingredient up',
    moveDownAria: 'Move ingredient down',
    removeIngredientAria: 'Remove ingredient',
    stepsHeading: 'Preparation Steps',
    addStep: 'Add step',
    stepPlaceholder: (n) => `Step ${n}...`,
    moveStepUpAria: 'Move step up',
    moveStepDownAria: 'Move step down',
    removeStepAria: 'Remove step',
    kitchenNotesLabel: 'Kitchen Notes',
    kitchenNotesPlaceholder: 'Substitutions, oven quirks, storage tips...',
    externalLinksHeading: 'External Links',
    addLink: 'Add link',
    noLinksHint: 'Save TikTok, Instagram, YouTube, or food blog references here.',
    linkLabelPlaceholder: 'Label (auto-filled)',
    removeLinkAria: 'Remove external link',
    saveChanges: 'Save Changes',
    saveRecipe: 'Save Recipe',
    titleRequired: 'Please enter a recipe title.',
    servingsInvalid: 'Servings must be a positive number (or leave blank).',
    prepInvalid: 'Prep time must be a whole number of minutes (0 or more).',
    cookInvalid: 'Cook time must be a whole number of minutes (0 or more).',
    languageInvalid: 'Language code should be 2–10 characters (e.g. it, en).',
    ingredientNeedBase: (index) => `Ingredient #${index} needs a base name.`,
    ingredientQtyInvalid: (base) =>
      `Ingredient "${base}": quantity must be a positive number (or leave blank for to taste / q.b.).`,
    ingredientAtLeastOne: 'Please add at least one ingredient.',
    externalLinkInvalid: (index, error) => `External link #${index}: ${error}`,
    saveFailed: 'Could not save recipe.',
  },
  aiImport: {
    title: 'Zero-Cost AI Recipe Import',
    subtitle: 'Copy prompt into ChatGPT, Gemini, or Claude · Paste back JSON',
    closeAria: 'Close AI import modal',
    singleRecipe: 'Single Recipe',
    bulkImport: 'Bulk Import (Multi)',
    step1Prefix: 'Step 1 ·',
    multiImportMode: 'Multi-Import Mode',
    singleRecipeMode: 'Single Recipe Mode',
    collectMultipleTitle: 'Collect multiple recipes in one chat, then export',
    copyStandardPromptTitle: 'Copy standardized prompt (Italian & English)',
    copyAiPrompt: 'Copy AI Prompt',
    copied: 'Copied!',
    view: 'View',
    hide: 'Hide',
    bulkStep1Strong: '1. Paste prompt',
    bulkStep1Rest: 'in your AI chat.',
    bulkStep2Strong: '2. Send recipes',
    bulkStep2Rest: 'one by one (photos or text).',
    bulkStep3Strong: '3. Reply DONE / FINITO',
    bulkStep3Rest: '& paste JSON below.',
    copyFallbackBefore: 'Automatic copy was blocked by your browser — press',
    copyFallbackAfter: 'to copy the selected prompt below.',
    selectAll: 'Select all',
    promptAria: 'Standardized AI prompt',
    step2Label: 'Step 2 · Paste AI response (fences & prose stripped automatically)',
    tryBulkSample: 'Try Bulk sample (3 recipes)',
    tryItalianSample: 'Try Italian sample',
    tryEnglishSample: 'Try English sample',
    clear: 'Clear',
    bulkPlaceholder:
      'Paste the Multi-Import JSON ({ "mode": "multi", "recipes": [...] }) here...',
    singlePlaceholder: 'Paste the AI output here (⌘/Ctrl + Enter to import)...',
    validSingleReady: (title) => `Valid recipe ready: "${title}"`,
    validSingleMeta: (ingCount, stepCount) =>
      `${ingCount} ingredients · ${stepCount} steps`,
    validMultiReady: (validCount, invalidCount) =>
      `${validCount} ${validCount === 1 ? 'recipe' : 'recipes'} ready to review${
        invalidCount > 0 ? ` · ${invalidCount} need fixing` : ''
      }`,
    validMultiHint:
      'Next you can edit details, add photos, bulk-assign groups, and confirm before saving.',
    reviewBatch: (count) => `Review Batch (${count})`,
    reviewBatchImport: 'Review Batch Import',
    importAndFill: 'Import & Fill Recipe Form',
    cancel: 'Cancel',
  },
  bulkReview: {
    discardBatch: 'Discard Batch',
    title: 'Bulk Import Review',
    subtitle:
      'Review, edit, add compressed photos, or tag groups before saving to your library.',
    saveSelected: (count) => `Save Selected (${count})`,
    savingProgress: (done, total) => `Saving ${done} / ${total}...`,
    reviewDraftTitle: (title) => `Review Draft: ${title}`,
    applyToBatch: 'Apply to Batch',
    selectAll: 'Select all',
    deselectAll: 'Deselect all',
    selectedOf: (selected, total) => `${selected} of ${total} recipes selected`,
    groupSelectAria: 'Group to apply to selected recipes',
    applyGroupToSelected: 'Apply group to selected',
    unmatchedGroupsHeading:
      'AI suggested collections not in your groups yet:',
    createAndAssign: (name, count) => `Create & assign "${name}" (${count})`,
    noValidTitle: 'No valid recipes left in queue',
    noValidSubtitle: 'Repair any invalid items below or return to your library.',
    readyBadge: 'Ready',
    editedBadge: 'Edited',
    normalizedBadge: 'Normalized',
    duplicateBadge: 'Similar title in library',
    servingsMeta: (servings) => `${servings} servings`,
    ingredientsStepsMeta: (ingredients, steps) =>
      `${ingredients} ingredients · ${steps} steps`,
    linksMeta: (count) => `${count} links`,
    moreCount: (count) => `+${count} more`,
    reviewAndEdit: 'Review & Edit',
    remove: 'Remove',
    needsFixingTitle: (count) =>
      `${count} ${count === 1 ? 'recipe needs fixing' : 'recipes need fixing'}`,
    needsFixingHint:
      'Edit the JSON directly below and click "Re-validate & Add to Queue" or dismiss.',
    dismiss: 'Dismiss',
    revalidateAndAdd: 'Re-validate & Add to Queue',
    partialSaveError: (saved, total) =>
      `Saved ${saved} of ${total} recipes. Fix the highlighted item(s) below and retry.`,
    selectAria: (title) => `Select ${title}`,
  },
  groupsModal: {
    title: 'Manage Recipe Groups',
    subtitle:
      "Organize recipes across multiple collections (e.g. Grandma's Recipes, TikTok, Mine).",
    closeAria: 'Close groups manager',
    offlineNotice:
      'Offline mode — viewing cached groups. Creating, editing, sharing, or deleting groups resumes when back online.',
    createHeading: 'Create new group',
    namePlaceholder: 'Group name (e.g. Desserts)',
    descPlaceholder: 'Short description (optional)',
    colorLabel: 'Color:',
    selectColorAria: (color) => `Select color ${color}`,
    createGroup: 'Create Group',
    creating: 'Creating...',
    yourGroups: (count) => `Your groups (${count})`,
    emptyGroups: 'No groups yet. Create one above to start organizing recipes.',
    recipeCount: (count) => `${count} ${count === 1 ? 'recipe' : 'recipes'}`,
    sharedBadge: 'Shared',
    deleteConfirmPrompt: 'Keeps all recipes safe. Delete?',
    shareGroupAria: (name) => `Share ${name}`,
    shareOnlineOnly: 'Sharing is available when online',
    shareCollectionTitle: (name) => `Share collection ${name}`,
    editGroupAria: (name) => `Edit ${name}`,
    deleteGroupAria: (name) => `Delete ${name}`,
    nameRequired: 'Group name is required.',
    nameEmpty: 'Group name cannot be empty.',
  },
  backupModal: {
    title: 'Restore from Backup JSON',
    subtitle: 'Import groups and recipes from an exported ricette-backup-*.json file.',
    closeAria: 'Close backup restore',
    chooseFileDefault: 'Choose a Ricette backup JSON file',
    schemaHint: 'Files created by clicking Export JSON use schema_version: 1.',
    selectFile: 'Select .json file',
    chooseAnother: 'Choose another file',
    orPasteJson: 'Or paste JSON',
    hideJsonBox: 'Hide JSON box',
    pasteLabel: 'Paste backup JSON',
    validBackup: 'Valid Ricette v1 backup',
    exportedOn: (date) => `Exported ${date}`,
    toImport: 'To import',
    newGroups: 'New groups',
    skipped: 'Skipped',
    duplicateHandling: 'Duplicate recipe handling',
    skipMatchingTitle: 'Skip matching titles',
    skipMatchingDesc: 'Safest when restoring into an active book',
    importAllTitle: 'Import all recipes',
    importAllDesc: 'Creates new copies even if titles exist',
    photosNotice: (count) =>
      `${count} ${count === 1 ? 'recipe references a stored photo' : 'recipes reference stored photos'}. JSON backups restore recipes, ingredients, steps, links, favorites, and groups — photos can be re-attached afterward if needed.`,
    readyToRestore: 'Ready to restore',
    ingCount: (count) => `${count} ing`,
    moreRecipes: (count) => `+ ${count} more recipes`,
    allExistNotice:
      'Every recipe in this backup already exists in your library. Switch to Import all recipes above to import copies anyway.',
    restoring: 'Restoring...',
    restoringRecipeProgress: (current, total) =>
      `Restoring recipe ${current} of ${total}...`,
    creatingGroupsProgress: (count) =>
      `Creating ${count} missing ${count === 1 ? 'group' : 'groups'}...`,
    restoreBackup: 'Restore Backup',
    readFileError: 'Could not read the selected file.',
  },
  shareModal: {
    shareRecipe: 'Share Recipe',
    shareCollection: 'Share Collection',
    closeAria: 'Close sharing dialog',
    readOnlyHeading:
      'Read-only link — your other recipes stay completely private',
    readOnlyDesc:
      'Friends can open this link without an account, scale servings, and use Cook Mode. Signed-in friends can also save a copy into their own cookbook.',
    demoNotice:
      "Demo links work locally inside this browser. Sign in with Supabase to create links that work across any friend's device.",
    noActiveLink: 'No active share link yet',
    noActiveLinkHint:
      'Generate a private tokenized URL you can revoke anytime.',
    createShareLink: 'Create Share Link',
    creatingLink: 'Creating link...',
    shareUrlLabel: 'Share URL',
    copy: 'Copy',
    copied: 'Copied!',
    copyFallbackError:
      'Could not copy automatically — select the URL and copy it manually.',
    previewSharedView: 'Preview Shared View',
    resetLink: 'Reset Link',
    revoke: 'Revoke',
    revoking: 'Revoking...',
    recipeCountSuffix: (count) =>
      ` (${count} ${count === 1 ? 'recipe' : 'recipes'})`,
  },
  sharedView: {
    sharedWithYou: 'Shared with you',
    subtitle: 'Read-only kitchen view with servings scaling & Cook Mode',
    myRecipeBook: 'My Recipe Book',
    openRicetteSignIn: 'Open Ricette / Sign In',
    loadingShared: 'Loading shared recipe...',
    errorTitle: 'Could not open share link',
    goToRicette: 'Go to Ricette',
    unavailableTitle: 'This share link is unavailable',
    unavailableDesc:
      'It may have been revoked or reset by the owner, or this URL is incomplete.',
    openRicette: 'Open Ricette',
    savePromptSignedIn:
      'Want to keep and customize this recipe in your own collection?',
    savePromptSignedOut:
      'Sign in or try Demo Mode in Ricette to save a copy to your cookbook.',
    savedToBook: 'Saved to your book',
    saving: 'Saving...',
    saveToMyBook: 'Save to My Recipe Book',
    signInToSave: 'Sign in to Save',
    backToCollection: (name) => `Back to "${name}" collection`,
    sharedCollection: 'Shared Collection',
    recipeCount: (count) => `${count} ${count === 1 ? 'recipe' : 'recipes'}`,
    saveCollectionCta: 'Save Collection to My Book',
    savingCollection: 'Saving collection...',
    signInToSaveCollection: 'Sign in to Save Collection',
    collectionSaved: (name, imported) =>
      `Saved collection "${name}" (${imported} recipes) to your book.`,
    collectionSavedWithSkipped: (name, imported, skipped) =>
      `Saved ${imported} new recipes to "${name}" (${skipped} matching titles skipped).`,
    emptyCollection: 'This shared collection does not have any recipes yet.',
    servShort: (servings) => `${servings} serv`,
    minShort: (minutes) => `${minutes} min`,
    ingredientsCount: (count) =>
      `${count} ${count === 1 ? 'ingredient' : 'ingredients'}`,
  },
};

export const it: TranslationDictionary = {
  common: {
    cancel: 'Annulla',
    save: 'Salva',
    saving: 'Salvataggio...',
    delete: 'Elimina',
    confirm: 'Conferma',
    close: 'Chiudi',
    retry: 'Riprova',
    back: 'Indietro',
    yes: 'Sì',
    no: 'No',
    clear: 'Svuota',
    add: 'Aggiungi',
    edit: 'Modifica',
    reset: 'Ripristina',
    onlineOnlyTooltip: 'Disponibile quando torni online',
    switchToLight: 'Passa al tema chiaro',
    switchToDark: 'Passa al tema scuro caldo',
    languageToggleAria: "Cambia lingua dell'interfaccia",
  },
  categories: {
    produce: 'Ortofrutta',
    dairy: 'Latticini e Uova',
    meat_seafood: 'Carne e Pesce',
    pantry: 'Dispensa',
    bakery: 'Panetteria',
    spices_herbs: 'Spezie ed Erbe',
    frozen: 'Surgelati',
    beverages: 'Bevande',
    other: 'Altro',
  },
  app: {
    openingBook: 'Apertura del ricettario...',
    openingShared: 'Apertura della ricetta condivisa...',
    loadingEditor: 'Caricamento editor...',
    startingCookMode: 'Avvio Modalità Cucina...',
    loadingBulkReview: 'Caricamento revisione multipla...',
    offlineBannerBefore: 'Modalità offline — stai vedendo la libreria salvata',
    offlineBannerAfter:
      '. Ricerca, filtro preferiti, dosi, Modalità Cucina ed Esporta JSON funzionano offline; le modifiche riprenderanno online.',
    syncNow: 'Sincronizza ora',
    offlineNoCache:
      'Sei offline e non ci sono ancora ricette salvate localmente su questo dispositivo.',
    loadErrorFallback: 'Impossibile caricare le tue ricette.',
    backOnlineSynced: 'Di nuovo online — ricettario sincronizzato.',
    savedRecipe: (title) => `Ricetta "${title}" salvata.`,
    updatedRecipe: (title) => `Ricetta "${title}" aggiornata.`,
    deletedRecipe: (title) => `Ricetta "${title}" eliminata.`,
    deleteError: 'Impossibile eliminare la ricetta.',
    groupCreated: (name) => `Gruppo "${name}" creato.`,
    groupUpdated: (name) => `Gruppo "${name}" aggiornato.`,
    groupDeleted: 'Gruppo eliminato (tutte le ricette sono al sicuro).',
    restoredToast: (importedRecipes, createdGroups, skippedRecipes, failedRecipes) => {
      const parts = [
        `Ripristinate ${importedRecipes} ${importedRecipes === 1 ? 'ricetta' : 'ricette'}`,
      ];
      if (createdGroups > 0) {
        parts.push(
          `e ${createdGroups} ${createdGroups === 1 ? 'gruppo' : 'gruppi'}`,
        );
      }
      const extra: string[] = [];
      if (skippedRecipes > 0) extra.push(`${skippedRecipes} saltate`);
      if (failedRecipes > 0) extra.push(`${failedRecipes} non riuscite`);
      const suffix = extra.length > 0 ? ` (${extra.join(', ')})` : '.';
      return `${parts.join(' ')}${suffix}`;
    },
    shareResetToast: 'Link di condivisione rigenerato — vecchio link revocato.',
    shareRevokedToast: 'Link di condivisione revocato.',
    exportedToast: (count) =>
      `Esportate ${count} ${count === 1 ? 'ricetta' : 'ricette'} in JSON.`,
    demoRestoredToast: 'Ricettario demo ripristinato.',
    emptyBookTitle: 'Il tuo ricettario è vuoto',
    emptyBookSubtitle:
      'Aggiungi la tua prima ricetta manualmente, importa con AI JSON o ripristina da un backup Ricette.',
    importAiJson: 'Importa da AI JSON',
    newRecipe: 'Nuova Ricetta',
    restoreBackup: 'Ripristina Backup',
    restoreDemo: 'Ripristina Ricette Demo',
    noMatchesTitle: 'Nessuna ricetta corrisponde ai filtri',
    noMatchesSubtitle:
      'Prova a rimuovere un ingrediente, passare da Tutte a Qualsiasi, o svuotare la ricerca.',
    clearAllFilters: 'Cancella tutti i filtri',
    dismissNotification: 'Chiudi notifica',
    localDemo: 'Demo Locale',
    signedIn: 'Connesso',
    favoriteAdded: (title) => `"${title}" aggiunta ai preferiti.`,
    favoriteRemoved: (title) => `"${title}" rimossa dai preferiti.`,
    favoriteError: 'Impossibile aggiornare i preferiti.',
    saveSharedRequireAuth: 'Accedi o apri la Modalità Demo per salvare ricette.',
    saveCollectionRequireAuth:
      'Accedi o apri la Modalità Demo per salvare raccolte.',
    bulkImportedToast: (count) =>
      `Importate ${count} ${count === 1 ? 'ricetta' : 'ricette'} nel ricettario.`,
  },
  header: {
    offline: 'Offline',
    importAi: 'Importa AI',
    newRecipe: 'Nuova Ricetta',
    newRecipeShort: 'Nuova',
    menuAria: 'Apri menu',
    closeMenuAria: 'Chiudi menu',
    restore: 'Ripristina',
    exportJson: 'Esporta JSON',
    exitDemo: 'Esci da Demo',
    signOut: 'Esci',
    importAiTitle: 'Importa con AI',
    newRecipeTitle: 'Crea nuova ricetta',
    restoreTitle: 'Ripristina ricette e gruppi da backup JSON',
    restoreAria: 'Ripristina backup JSON',
    exportTitle: (count) => `Esporta tutte le ${count} ricette in JSON`,
    offlineTooltip: 'Disponibile quando torni online',
  },
  auth: {
    headline:
      'Il tuo quaderno di cucina — sincronizzato ovunque, cercabile per ingredienti.',
    subhead:
      'Raccogli ricette di famiglia, scansioni di libri e video salvati in una PWA curata e senza pubblicità, su database Supabase personale.',
    features: [
      {
        title: 'Ingredienti strutturati & ricerca in frigo',
        description:
          'Filtra per uno o più ingredienti, raccolte, preferiti o parole chiave.',
      },
      {
        title: 'Importazione AI gratuita (BYO-LLM)',
        description:
          'Copia il prompt bilingue IT/EN in ChatGPT, Gemini o Claude e incolla il JSON.',
      },
      {
        title: 'Sync cloud privato & foto WebP compresse',
        description:
          'Row Level Security dedicata al tuo account e compressione foto ~150 KB lato client.',
      },
    ],
    signInTab: 'Accedi',
    createAccountTab: 'Crea account',
    emailLabel: 'Email',
    emailPlaceholder: 'tu@esempio.it',
    passwordLabel: 'Password',
    passwordPlaceholder: 'Almeno 6 caratteri',
    emailRequired: 'Inserisci il tuo indirizzo email.',
    passwordMinLength: 'La password deve avere almeno 6 caratteri.',
    authFailed: 'Autenticazione non riuscita.',
    accountCreatedNotice:
      'Account creato! Controlla la tua email per il link di conferma prima di accedere.',
    pleaseWait: 'Attendi...',
    signInCta: 'Accedi alle mie ricette',
    createAccountCta: 'Crea account',
    continueWithGoogle: 'Continua con Google',
    redirectingGoogle: 'Reindirizzamento a Google...',
    orContinueWithEmail: 'oppure con email',
    oauthCancelled:
      'Accesso con Google annullato. Puoi riprovare oppure accedere con email e password.',
    oauthProviderDisabled:
      "L'accesso con Google non è ancora attivo su Supabase. Abilita il provider Google in Supabase Dashboard -> Authentication -> Providers.",
    oauthOffline: 'Sei offline. Riconnettiti per accedere con Google.',
    oauthFailed: "Impossibile completare l'accesso con Google. Riprova.",
    authHint:
      'Accedi con Google oppure con email e password. Usando la stessa email verificata accedi automaticamente allo stesso ricettario.',
    exploreDemoLink: 'Oppure esplora la Modalità Demo Locale senza accedere',
    envNotConfigured: 'Variabili Supabase non ancora configurate',
    connectOrTryTitle: 'Collega Supabase o prova in locale',
    tryDemoBefore: 'Puoi provare subito ogni funzione di Ricette in',
    tryDemoStrong: 'Modalità Demo Locale',
    tryDemoAfter:
      '(salvata nel browser con ricette IT/EN di esempio, ricerca per ingredienti, importazione AI, foto WebP ed export JSON).',
    tryDemoCta: 'Prova Modalità Demo Locale',
    setupTitle: 'Vuoi attivare la sincronizzazione cloud multi-dispositivo?',
    setupStep1: 'Esegui supabase/schema.sql nel SQL Editor di Supabase.',
    setupStep2:
      'Copia .env.example in .env.local e aggiungi VITE_SUPABASE_URL + VITE_SUPABASE_ANON_KEY.',
    setupStep3: 'Riavvia il server dev per accedere con il tuo account.',
  },
  search: {
    ariaLabel: 'Cerca e filtra ricette',
    searchPlaceholder: 'Cerca ricette per titolo, note o ingredienti...',
    clearQuery: 'Svuota ricerca',
    manageGroups: 'Gestisci Gruppi',
    allPill: 'Tutte',
    favoritesPill: 'Preferite',
    fridgePlaceholder:
      'Cosa hai in frigo? Scrivi un ingrediente (es. pomodoro, aglio) e premi Invio...',
    addBtn: 'Aggiungi',
    fromPantry: 'Dalla tua dispensa',
    recipeCount: (count) => `${count} ${count === 1 ? 'ricetta' : 'ricette'}`,
    matchAll: 'Contiene TUTTI',
    matchAny: 'Contiene ALMENO UNO',
    removeIngredientAria: (name) => `Rimuovi ${name}`,
    showingOf: (filtered, total) =>
      `${filtered} di ${total} ${total === 1 ? 'ricetta' : 'ricette'}`,
    clearFilters: 'Cancella filtri',
  },
  card: {
    ingredientCount: (count) =>
      `${count} ${count === 1 ? 'ingrediente' : 'ingredienti'}`,
    addFavoriteAria: (title) => `Aggiungi "${title}" ai preferiti`,
    removeFavoriteAria: (title) => `Rimuovi "${title}" dai preferiti`,
  },
  detail: {
    backToRecipes: 'Torna alle ricette',
    cookMode: 'Modalità Cucina',
    cookModeShort: 'Cucina',
    viewFullPhoto: 'Vedi foto intera',
    share: 'Condividi',
    shared: 'Condivisa',
    edit: 'Modifica',
    delete: 'Elimina',
    deleteConfirmPrompt: 'Eliminare definitivamente?',
    deleting: 'Eliminazione...',
    favorite: 'Preferita',
    favorited: 'Tra i preferiti',
    addFavoriteAria: 'Aggiungi ai preferiti',
    removeFavoriteAria: 'Rimuovi dai preferiti',
    prepTime: (minutes) => `Prep ${minutes}m`,
    cookTime: (minutes) => `Cottura ${minutes}m`,
    totalTime: (minutes) => `Totale ${minutes}m`,
    servingsLabel: (formatted) => `${formatted} porzioni`,
    decreaseServings: 'Riduci porzioni',
    increaseServings: 'Aumenta porzioni',
    resetServingsTitle: 'Ripristina porzioni originali',
    reset: 'Ripristina',
    scaleLabel: 'Scala:',
    ingredientsTitle: 'Ingredienti',
    clearChecks: (count) => `Deseleziona (${count})`,
    clickToSearch: 'Clicca un ingrediente per cercare',
    markReadyAria: (name) => `Segna ${name} come pronto`,
    preparationTitle: 'Preparazione',
    noSteps: 'Nessun passaggio di preparazione registrato.',
    kitchenNotes: 'Note di Cucina',
    externalLinks: 'Link Esterni',
    onlineOnlyShare: 'La condivisione è disponibile quando torni online',
    onlineOnlyEdit: 'La modifica riprende quando torni online',
    onlineOnlyDelete: "L'eliminazione riprende quando torni online",
    onlineOnlyFavorite: "L'aggiornamento dei preferiti riprende quando torni online",
  },
  cook: {
    exitCookMode: 'Esci da Cucina',
    ingredientsProgress: (checked, total) =>
      `${checked}/${total} ingredienti`,
    stepsDone: (done, total) => `${done}/${total} passaggi fatti`,
    totalTime: (minutes) => `${minutes}m totali`,
    servingsScalerAria: 'Scala porzioni in Modalità Cucina',
    servingsLabel: (formatted) => `${formatted} porzioni`,
    decreaseServings: 'Riduci porzioni',
    increaseServings: 'Aumenta porzioni',
    resetServings: 'Ripristina porzioni',
    screenAwakeOn: 'Schermo Attivo ON',
    screenAwakeOff: 'Schermo Attivo OFF',
    wakeLockActiveTitle:
      'Schermo sempre attivo — clicca per consentire lo spegnimento',
    wakeLockInactiveTitle: 'Mantieni lo schermo acceso mentre cucini',
    wakeLockUnavailable: 'Wake Lock N/D',
    wakeLockUnavailableTitle:
      'Blocco schermo attivo non supportato su questo browser',
    resetChecks: 'Azzera spunte',
    stepsTab: (done, total) => `Passaggi (${done}/${total})`,
    ingredientsTab: (checked, total) => `Ingredienti (${checked}/${total})`,
    scaledBadge: (scale) => `${scale}× scalato`,
    ingredientsHeading: 'Ingredienti',
    noIngredients: 'Nessun ingrediente strutturato per questa ricetta.',
    preparationHeading: 'Preparazione',
    focusStep: 'Passo Singolo',
    allSteps: 'Tutti i Passi',
    stepOf: (current, total) => `Passo ${current} di ${total}`,
    doneBadge: 'Fatto',
    previous: 'Precedente',
    doneAndNext: 'Fatto e Avanti',
    markStepDone: 'Segna come Fatto',
    next: 'Successivo',
    noSteps: 'Nessun passaggio di preparazione registrato.',
    kitchenNotes: 'Note di Cucina',
    timersTitle: 'Timer di Cucina',
    addTimer: 'Aggiungi Timer',
    addTimerTitle: 'Prepara un timer personalizzato (avvio manuale)',
    detectedTimersLabel: 'Timer rilevati:',
    presetChipHint: 'Clicca per preparare il timer (non parte da solo)',
    timerReady: 'Pronto',
    timerRunning: 'In corso',
    timerPaused: 'In pausa',
    timerDone: 'Scaduto!',
    timerDoneBanner: 'Timer terminato',
    timerMinutesShort: 'min',
    timerSecondsShort: 'sec',
    timerMinutesAria: 'Minuti del timer',
    timerSecondsAria: 'Secondi del timer',
    timerStart: 'Avvia',
    timerPause: 'Pausa',
    timerResume: 'Riprendi',
    timerReset: 'Azzera',
    timerDismiss: 'Rimuovi timer',
    stepTimerLabel: (stepNum) => `Passo ${stepNum}`,
    manualTimerLabel: (num) => `Timer #${num}`,
    timerRangeHint: (minSummary, maxSummary) =>
      `Impostato ${minSummary} (intervallo ${minSummary}–${maxSummary})`,
    activeTimersCount: (count) =>
      `${count} ${count === 1 ? 'timer' : 'timer'}`,
  },
  form: {
    back: 'Indietro',
    newRecipe: 'Nuova Ricetta',
    editRecipe: 'Modifica Ricetta',
    importFromAi: 'Importa da AI JSON',
    importedWarningsHeading: 'Importata con lievi normalizzazioni:',
    unmatchedGroupsHeading:
      'L’AI ha suggerito raccolte non ancora presenti nei tuoi gruppi:',
    createAndAssign: (name) => `Crea e assegna "${name}"`,
    titleLabel: 'Titolo *',
    titlePlaceholder: 'es. Spaghetti alla Carbonara della Nonna',
    descriptionLabel: 'Descrizione',
    descriptionPlaceholder: 'Breve descrizione o storia del piatto...',
    servingsLabel: 'Porzioni',
    prepLabel: 'Prep (min)',
    cookLabel: 'Cottura (min)',
    languageLabel: 'Lingua',
    languagePlaceholder: 'it / en',
    photoHeading: 'Foto Ricetta',
    photoHint:
      'Compressa automaticamente nel browser (~150 KB WebP, max 1080px).',
    removePhoto: 'Rimuovi',
    choosePhoto: 'Scegli una foto',
    compressingPhoto: 'Compressione foto...',
    photoFormats: 'JPEG, PNG o WebP',
    privateStorage: 'Archiviazione privata per utente',
    replacePhoto: 'Sostituisci foto',
    compressing: 'Compressione...',
    groupsHeading: 'Gruppi e Raccolte',
    groupsHint: 'Assegna uno o più gruppi a questa ricetta.',
    quickGroupPlaceholder: 'Crea rapidamente un nuovo gruppo...',
    addGroup: 'Aggiungi Gruppo',
    addingGroup: 'Creazione...',
    ingredientsHeading: 'Ingredienti *',
    ingredientsHint:
      'Usa base_name al singolare minuscolo (es. pomodoro, garlic) per la ricerca in frigo. Lascia vuota la quantità per "q.b." / "to taste".',
    addIngredient: 'Aggiungi ingrediente',
    qtyLabel: 'Qtà',
    qtyPlaceholder: 'Qtà (opz)',
    unitLabel: 'Unità',
    unitPlaceholder: 'g, ml, q.b.',
    baseNameLabel: 'Ingrediente *',
    baseNamePlaceholder: 'base_name *',
    detailLabel: 'Dettaglio',
    detailPlaceholder: 'a cubetti, maturi...',
    categoryAria: 'Categoria ingrediente',
    moveUpAria: 'Sposta ingrediente su',
    moveDownAria: 'Sposta ingrediente giù',
    removeIngredientAria: 'Rimuovi ingrediente',
    stepsHeading: 'Passaggi di Preparazione',
    addStep: 'Aggiungi passaggio',
    stepPlaceholder: (n) => `Passaggio ${n}...`,
    moveStepUpAria: 'Sposta passaggio su',
    moveStepDownAria: 'Sposta passaggio giù',
    removeStepAria: 'Rimuovi passaggio',
    kitchenNotesLabel: 'Note di Cucina',
    kitchenNotesPlaceholder: 'Varianti, consigli sul forno, conservazione...',
    externalLinksHeading: 'Link Esterni',
    addLink: 'Aggiungi link',
    noLinksHint: 'Salva qui riferimenti da TikTok, Instagram, YouTube o blog.',
    linkLabelPlaceholder: 'Etichetta (auto)',
    removeLinkAria: 'Rimuovi link esterno',
    saveChanges: 'Salva Modifiche',
    saveRecipe: 'Salva Ricetta',
    titleRequired: 'Inserisci il titolo della ricetta.',
    servingsInvalid:
      'Le porzioni devono essere un numero positivo (oppure lascia vuoto).',
    prepInvalid:
      'Il tempo di preparazione deve essere un numero intero di minuti (0 o più).',
    cookInvalid:
      'Il tempo di cottura deve essere un numero intero di minuti (0 o più).',
    languageInvalid:
      'Il codice lingua deve avere 2–10 caratteri (es. it, en).',
    ingredientNeedBase: (index) =>
      `L'ingrediente #${index} richiede un nome base.`,
    ingredientQtyInvalid: (base) =>
      `Ingrediente "${base}": la quantità deve essere positiva (o vuota per q.b.).`,
    ingredientAtLeastOne: 'Aggiungi almeno un ingrediente.',
    externalLinkInvalid: (index, error) => `Link esterno #${index}: ${error}`,
    saveFailed: 'Impossibile salvare la ricetta.',
  },
  aiImport: {
    title: 'Importazione AI Gratuita',
    subtitle: 'Copia il prompt in ChatGPT, Gemini o Claude · Incolla il JSON',
    closeAria: 'Chiudi finestra importazione AI',
    singleRecipe: 'Ricetta Singola',
    bulkImport: 'Importazione Multipla',
    step1Prefix: 'Passo 1 ·',
    multiImportMode: 'Modalità Multipla',
    singleRecipeMode: 'Modalità Ricetta Singola',
    collectMultipleTitle: 'Raccogli più ricette in una chat, poi esporta',
    copyStandardPromptTitle: 'Copia il prompt standard (Italiano & Inglese)',
    copyAiPrompt: 'Copia Prompt AI',
    copied: 'Copiato!',
    view: 'Mostra',
    hide: 'Nascondi',
    bulkStep1Strong: '1. Incolla il prompt',
    bulkStep1Rest: 'nella chat AI.',
    bulkStep2Strong: '2. Invia le ricette',
    bulkStep2Rest: 'una alla volta (foto o testo).',
    bulkStep3Strong: '3. Rispondi FINITO / DONE',
    bulkStep3Rest: 'e incolla il JSON qui sotto.',
    copyFallbackBefore: 'La copia automatica è stata bloccata — premi',
    copyFallbackAfter: 'per copiare il prompt selezionato qui sotto.',
    selectAll: 'Seleziona tutto',
    promptAria: 'Prompt AI standardizzato',
    step2Label:
      'Passo 2 · Incolla la risposta AI (blocchi di codice e testo ripuliti in automatico)',
    tryBulkSample: 'Prova esempio multiplo (3 ricette)',
    tryItalianSample: 'Prova esempio italiano',
    tryEnglishSample: 'Prova esempio inglese',
    clear: 'Svuota',
    bulkPlaceholder:
      'Incolla il JSON multiplo ({ "mode": "multi", "recipes": [...] }) qui...',
    singlePlaceholder: 'Incolla qui la risposta AI (⌘/Ctrl + Invio per importare)...',
    validSingleReady: (title) => `Ricetta valida pronta: "${title}"`,
    validSingleMeta: (ingCount, stepCount) =>
      `${ingCount} ingredienti · ${stepCount} passaggi`,
    validMultiReady: (validCount, invalidCount) =>
      `${validCount} ${validCount === 1 ? 'ricetta pronta' : 'ricette pronte'} per la revisione${
        invalidCount > 0 ? ` · ${invalidCount} da correggere` : ''
      }`,
    validMultiHint:
      'Nel prossimo passaggio potrai modificare dettagli, aggiungere foto, assegnare gruppi e confermare.',
    reviewBatch: (count) => `Revisiona Lotto (${count})`,
    reviewBatchImport: 'Revisiona Importazione',
    importAndFill: 'Importa e Compila Modulo',
    cancel: 'Annulla',
  },
  bulkReview: {
    discardBatch: 'Annulla Lotto',
    title: 'Revisione Importazione Multipla',
    subtitle:
      'Controlla, modifica, aggiungi foto compresse o assegna gruppi prima di salvare.',
    saveSelected: (count) => `Salva Selezionate (${count})`,
    savingProgress: (done, total) => `Salvataggio ${done} / ${total}...`,
    reviewDraftTitle: (title) => `Modifica Bozza: ${title}`,
    applyToBatch: 'Applica al Lotto',
    selectAll: 'Seleziona tutte',
    deselectAll: 'Deseleziona tutte',
    selectedOf: (selected, total) =>
      `${selected} di ${total} ricette selezionate`,
    groupSelectAria: 'Gruppo da applicare alle ricette selezionate',
    applyGroupToSelected: 'Applica gruppo alle selezionate',
    unmatchedGroupsHeading:
      'Raccolte suggerite dall’AI non ancora presenti nei tuoi gruppi:',
    createAndAssign: (name, count) => `Crea e assegna "${name}" (${count})`,
    noValidTitle: 'Nessuna ricetta valida rimasta in coda',
    noValidSubtitle:
      'Correggi eventuali elementi non validi qui sotto o torna al ricettario.',
    readyBadge: 'Pronta',
    editedBadge: 'Modificata',
    normalizedBadge: 'Normalizzata',
    duplicateBadge: 'Titolo simile nel ricettario',
    servingsMeta: (servings) => `${servings} porzioni`,
    ingredientsStepsMeta: (ingredients, steps) =>
      `${ingredients} ingredienti · ${steps} passaggi`,
    linksMeta: (count) => `${count} link`,
    moreCount: (count) => `+${count} altri`,
    reviewAndEdit: 'Revisiona e Modifica',
    remove: 'Rimuovi',
    needsFixingTitle: (count) =>
      `${count} ${count === 1 ? 'ricetta da correggere' : 'ricette da correggere'}`,
    needsFixingHint:
      'Modifica il JSON direttamente qui sotto e clicca "Rivalida e Aggiungi alla Coda" o rimuovi.',
    dismiss: 'Ignora',
    revalidateAndAdd: 'Rivalida e Aggiungi alla Coda',
    partialSaveError: (saved, total) =>
      `Salvate ${saved} di ${total} ricette. Correggi gli elementi evidenziati sotto e riprova.`,
    selectAria: (title) => `Seleziona ${title}`,
  },
  groupsModal: {
    title: 'Gestisci Gruppi di Ricette',
    subtitle:
      'Organizza le ricette in più raccolte (es. Ricette della Nonna, TikTok, Mie).',
    closeAria: 'Chiudi gestione gruppi',
    offlineNotice:
      'Modalità offline — visualizzazione dei gruppi in cache. Creazione, modifica, condivisione ed eliminazione riprenderanno online.',
    createHeading: 'Crea nuovo gruppo',
    namePlaceholder: 'Nome gruppo (es. Dolci)',
    descPlaceholder: 'Breve descrizione (opzionale)',
    colorLabel: 'Colore:',
    selectColorAria: (color) => `Seleziona colore ${color}`,
    createGroup: 'Crea Gruppo',
    creating: 'Creazione...',
    yourGroups: (count) => `I tuoi gruppi (${count})`,
    emptyGroups:
      'Nessun gruppo ancora. Creane uno sopra per iniziare a organizzare le ricette.',
    recipeCount: (count) => `${count} ${count === 1 ? 'ricetta' : 'ricette'}`,
    sharedBadge: 'Condiviso',
    deleteConfirmPrompt: 'Le ricette restano al sicuro. Eliminare?',
    shareGroupAria: (name) => `Condividi ${name}`,
    shareOnlineOnly: 'La condivisione è disponibile quando sei online',
    shareCollectionTitle: (name) => `Condividi raccolta ${name}`,
    editGroupAria: (name) => `Modifica ${name}`,
    deleteGroupAria: (name) => `Elimina ${name}`,
    nameRequired: 'Il nome del gruppo è obbligatorio.',
    nameEmpty: 'Il nome del gruppo non può essere vuoto.',
  },
  backupModal: {
    title: 'Ripristina da Backup JSON',
    subtitle:
      'Importa gruppi e ricette da un file ricette-backup-*.json esportato.',
    closeAria: 'Chiudi ripristino backup',
    chooseFileDefault: 'Scegli un file JSON di backup Ricette',
    schemaHint: 'I file creati con Esporta JSON usano schema_version: 1.',
    selectFile: 'Seleziona file .json',
    chooseAnother: 'Scegli un altro file',
    orPasteJson: 'Oppure incolla JSON',
    hideJsonBox: 'Nascondi area JSON',
    pasteLabel: 'Incolla JSON di backup',
    validBackup: 'Backup Ricette v1 valido',
    exportedOn: (date) => `Esportato il ${date}`,
    toImport: 'Da importare',
    newGroups: 'Nuovi gruppi',
    skipped: 'Saltate',
    duplicateHandling: 'Gestione ricette duplicate',
    skipMatchingTitle: 'Salta titoli già presenti',
    skipMatchingDesc: 'Scelta più sicura per ripristinare in un ricettario attivo',
    importAllTitle: 'Importa tutte le ricette',
    importAllDesc: 'Crea nuove copie anche se i titoli esistono già',
    photosNotice: (count) =>
      `${count} ${count === 1 ? 'ricetta fa riferimento a una foto salvata' : 'ricette fanno riferimento a foto salvate'}. I backup JSON ripristinano ricette, ingredienti, passaggi, link, preferiti e gruppi — le foto possono essere riallegate dopo.`,
    readyToRestore: 'Pronte per il ripristino',
    ingCount: (count) => `${count} ing`,
    moreRecipes: (count) => `+ altre ${count} ricette`,
    allExistNotice:
      'Tutte le ricette in questo backup esistono già nel tuo ricettario. Passa a Importa tutte le ricette sopra per importarle comunque.',
    restoring: 'Ripristino...',
    restoringRecipeProgress: (current, total) =>
      `Ripristino ricetta ${current} di ${total}...`,
    creatingGroupsProgress: (count) =>
      `Creazione di ${count} ${count === 1 ? 'gruppo mancante' : 'gruppi mancanti'}...`,
    restoreBackup: 'Ripristina Backup',
    readFileError: 'Impossibile leggere il file selezionato.',
  },
  shareModal: {
    shareRecipe: 'Condividi Ricetta',
    shareCollection: 'Condividi Raccolta',
    closeAria: 'Chiudi finestra condivisione',
    readOnlyHeading:
      'Link di sola lettura — le tue altre ricette restano completamente private',
    readOnlyDesc:
      'Chi riceve il link può consultare la ricetta senza account, scalare le porzioni e usare la Modalità Cucina. Gli utenti connessi possono anche salvarne una copia.',
    demoNotice:
      'I link demo funzionano localmente su questo browser. Accedi con Supabase per creare link condivisibili su qualsiasi dispositivo.',
    noActiveLink: 'Nessun link di condivisione attivo',
    noActiveLinkHint:
      'Genera un URL privato con token che puoi revocare in qualsiasi momento.',
    createShareLink: 'Crea Link di Condivisione',
    creatingLink: 'Creazione link...',
    shareUrlLabel: 'URL di condivisione',
    copy: 'Copia',
    copied: 'Copiato!',
    copyFallbackError:
      'Impossibile copiare automaticamente — seleziona l’URL e copialo manualmente.',
    previewSharedView: 'Anteprima Vista Condivisa',
    resetLink: 'Rigenera Link',
    revoke: 'Revoca',
    revoking: 'Revoca...',
    recipeCountSuffix: (count) =>
      ` (${count} ${count === 1 ? 'ricetta' : 'ricette'})`,
  },
  sharedView: {
    sharedWithYou: 'Condivisa con te',
    subtitle: 'Vista cucina di sola lettura con scala porzioni e Modalità Cucina',
    myRecipeBook: 'Il Mio Ricettario',
    openRicetteSignIn: 'Apri Ricette / Accedi',
    loadingShared: 'Caricamento ricetta condivisa...',
    errorTitle: 'Impossibile aprire il link condiviso',
    goToRicette: 'Vai a Ricette',
    unavailableTitle: 'Questo link condiviso non è disponibile',
    unavailableDesc:
      'Potrebbe essere stato revocato o rigenerato dal proprietario, oppure l’URL è incompleto.',
    openRicette: 'Apri Ricette',
    savePromptSignedIn:
      'Vuoi salvare e personalizzare questa ricetta nella tua raccolta?',
    savePromptSignedOut:
      'Accedi o prova la Modalità Demo su Ricette per salvarne una copia.',
    savedToBook: 'Salvata nel tuo ricettario',
    saving: 'Salvataggio...',
    saveToMyBook: 'Salva nel Mio Ricettario',
    signInToSave: 'Accedi per Salvare',
    backToCollection: (name) => `Torna alla raccolta "${name}"`,
    sharedCollection: 'Raccolta Condivisa',
    recipeCount: (count) => `${count} ${count === 1 ? 'ricetta' : 'ricette'}`,
    saveCollectionCta: 'Salva Raccolta nel Mio Ricettario',
    savingCollection: 'Salvataggio raccolta...',
    signInToSaveCollection: 'Accedi per Salvare la Raccolta',
    collectionSaved: (name, imported) =>
      `Raccolta "${name}" (${imported} ricette) salvata nel tuo ricettario.`,
    collectionSavedWithSkipped: (name, imported, skipped) =>
      `Salvate ${imported} nuove ricette in "${name}" (${skipped} titoli uguali saltati).`,
    emptyCollection: 'Questa raccolta condivisa non contiene ancora ricette.',
    servShort: (servings) => `${servings} porz`,
    minShort: (minutes) => `${minutes} min`,
    ingredientsCount: (count) =>
      `${count} ${count === 1 ? 'ingrediente' : 'ingredienti'}`,
  },
};

export const translations: Record<Locale, TranslationDictionary> = {
  en,
  it,
};
