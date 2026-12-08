import {
  Suspense,
  lazy,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Loader2,
  Plus,
  RefreshCw,
  Sparkles,
  Upload,
  WifiOff,
  X,
} from 'lucide-react';
import AuthView from './components/AuthView';
import Header from './components/Header';
import RecipeCard from './components/RecipeCard';
import RecipeDetail from './components/RecipeDetail';
import SearchFilterBar from './components/SearchFilterBar';
import type { ShareModalTarget } from './components/ShareModal';
import { useAuth } from './hooks/useAuth';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import type {
  BulkInvalidRecipeItem,
  BulkValidRecipeItem,
} from './lib/aiImport';
import { downloadBackupJson } from './lib/backupExport';
import type { DataStore } from './lib/dataStore';
import { createLocalDemoStore, resetDemoData } from './lib/localDemoStore';
import {
  cacheOfflinePhotos,
  formatCachedTimestamp,
  pruneUnusedOfflinePhotos,
  readOfflinePhotoUrls,
  readOfflineSnapshot,
  writeOfflineSnapshot,
} from './lib/offlineCache';
import {
  extractIngredientSuggestions,
  filterRecipes,
} from './lib/recipeFilters';
import {
  clearShareParamFromUrl,
  createDemoShareStore,
  createSupabaseShareStore,
  parseShareTokenFromSearch,
  type ShareStore,
  type ShareTarget,
} from './lib/sharing';
import { createSupabaseStore } from './lib/supabaseStore';
import type {
  Group,
  GroupInput,
  RecipeFilterCriteria,
  RecipeInput,
  RecipeSaveInput,
  RecipeWithRelations,
  ShareLink,
  SharedGroupSummary,
  SharedRecipe,
} from './types/recipe';

const AiImportModal = lazy(() => import('./components/AiImportModal'));
const BackupRestoreModal = lazy(
  () => import('./components/BackupRestoreModal'),
);
const BulkImportReview = lazy(() => import('./components/BulkImportReview'));
const CookModeView = lazy(() => import('./components/CookModeView'));
const GroupsManagerModal = lazy(
  () => import('./components/GroupsManagerModal'),
);
const RecipeForm = lazy(() => import('./components/RecipeForm'));
const ShareModal = lazy(() => import('./components/ShareModal'));
const SharedView = lazy(() => import('./components/SharedView'));

type AppView =
  | 'library'
  | 'detail'
  | 'create'
  | 'edit'
  | 'bulk-review'
  | 'cook';

const INITIAL_FILTERS: RecipeFilterCriteria = {
  query: '',
  groupId: null,
  ingredients: [],
  ingredientMatchMode: 'all',
};

function LazyLoadingFallback({ label }: { label: string }) {
  return (
    <div className="flex items-center justify-center py-16">
      <div className="flex items-center gap-2.5 rounded-2xl border border-border-warm bg-surface px-5 py-3 text-sm font-medium text-ink shadow-xs">
        <Loader2 className="h-4 w-4 animate-spin text-terracotta" />
        <span>{label}</span>
      </div>
    </div>
  );
}

async function fetchPhotoAsFile(
  photoUrl: string | undefined,
  recipeTitle: string,
): Promise<File | null> {
  if (!photoUrl) return null;
  try {
    const response = await fetch(photoUrl);
    if (!response.ok) return null;
    const blob = await response.blob();
    if (!blob.type.startsWith('image/') || blob.size === 0) return null;
    const ext =
      blob.type === 'image/jpeg'
        ? 'jpg'
        : blob.type === 'image/png'
          ? 'png'
          : 'webp';
    const stem =
      recipeTitle
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || 'shared-recipe';
    return new File([blob], `${stem}.${ext}`, { type: blob.type });
  } catch {
    return null;
  }
}

export default function App() {
  const { mode, user, offlineSession, signOut, exitDemoMode } = useAuth();
  const [activeShareToken, setActiveShareToken] = useState<string | null>(() =>
    typeof window !== 'undefined'
      ? parseShareTokenFromSearch(window.location.search)
      : null,
  );

  const shareUserId = user?.id ?? null;
  const canSaveSharedToLibrary =
    mode === 'demo' || (mode === 'supabase' && Boolean(shareUserId));

  const saveStoreForShare: DataStore | null = useMemo(() => {
    if (mode === 'demo') return createLocalDemoStore();
    if (mode === 'supabase' && shareUserId) return createSupabaseStore(shareUserId);
    return null;
  }, [mode, shareUserId]);

  async function handleSaveSharedRecipe(
    shared: SharedRecipe,
    photoUrl?: string,
  ) {
    if (!saveStoreForShare) {
      throw new Error('Sign in or open Demo Mode to save recipes.');
    }
    const existing = await saveStoreForShare.fetchAll();
    const existingGroupsByName = new Map<string, Group>(
      existing.groups.map((g) => [g.name.trim().toLowerCase(), g]),
    );

    const groupIds: string[] = [];
    for (const sharedGroup of shared.groups) {
      const key = sharedGroup.name.trim().toLowerCase();
      let matched = existingGroupsByName.get(key);
      if (!matched) {
        matched = await saveStoreForShare.createGroup({
          name: sharedGroup.name,
          description: sharedGroup.description,
          color: sharedGroup.color,
        });
        existingGroupsByName.set(key, matched);
      }
      if (!groupIds.includes(matched.id)) {
        groupIds.push(matched.id);
      }
    }

    const photoFile = await fetchPhotoAsFile(photoUrl, shared.title);

    await saveStoreForShare.createRecipe({
      title: shared.title,
      description: shared.description,
      servings: shared.servings,
      prep_time_minutes: shared.prep_time_minutes,
      cook_time_minutes: shared.cook_time_minutes,
      source_language: shared.source_language,
      ingredients: shared.ingredients.map((ing) => ({
        base_name: ing.base_name,
        detail: ing.detail,
        quantity: ing.quantity,
        unit: ing.unit,
        category: ing.category,
      })),
      instructions: shared.instructions,
      notes: shared.notes,
      external_links: shared.external_links,
      group_ids: groupIds,
      photo_file: photoFile,
    });
  }

  async function handleSaveSharedCollection(
    group: SharedGroupSummary,
    sharedRecipes: SharedRecipe[],
    photoUrls: Record<string, string>,
  ): Promise<{ imported: number; skipped: number }> {
    if (!saveStoreForShare) {
      throw new Error('Sign in or open Demo Mode to save collections.');
    }
    const existing = await saveStoreForShare.fetchAll();
    const existingGroup = existing.groups.find(
      (g) => g.name.trim().toLowerCase() === group.name.trim().toLowerCase(),
    );
    const targetGroup =
      existingGroup ??
      (await saveStoreForShare.createGroup({
        name: group.name,
        description: group.description,
        color: group.color,
      }));

    const existingTitles = new Set(
      existing.recipes.map((r) => r.title.trim().toLowerCase()),
    );

    let imported = 0;
    let skipped = 0;

    for (const recipe of sharedRecipes) {
      if (existingTitles.has(recipe.title.trim().toLowerCase())) {
        skipped += 1;
        continue;
      }
      const photoFile = await fetchPhotoAsFile(
        recipe.photo_path ? photoUrls[recipe.photo_path] : undefined,
        recipe.title,
      );
      await saveStoreForShare.createRecipe({
        title: recipe.title,
        description: recipe.description,
        servings: recipe.servings,
        prep_time_minutes: recipe.prep_time_minutes,
        cook_time_minutes: recipe.cook_time_minutes,
        source_language: recipe.source_language,
        ingredients: recipe.ingredients.map((ing) => ({
          base_name: ing.base_name,
          detail: ing.detail,
          quantity: ing.quantity,
          unit: ing.unit,
          category: ing.category,
        })),
        instructions: recipe.instructions,
        notes: recipe.notes,
        external_links: recipe.external_links,
        group_ids: [targetGroup.id],
        photo_file: photoFile,
      });
      existingTitles.add(recipe.title.trim().toLowerCase());
      imported += 1;
    }

    return { imported, skipped };
  }

  if (activeShareToken) {
    return (
      <Suspense fallback={<LazyLoadingFallback label="Opening shared recipe..." />}>
        <SharedView
          key={activeShareToken}
          token={activeShareToken}
          canSaveToLibrary={canSaveSharedToLibrary}
          onSaveRecipeToLibrary={handleSaveSharedRecipe}
          onSaveCollectionToLibrary={handleSaveSharedCollection}
          onExitShare={() => {
            clearShareParamFromUrl();
            setActiveShareToken(null);
          }}
        />
      </Suspense>
    );
  }

  if (mode === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-paper text-ink">
        <div className="flex items-center gap-3 rounded-2xl border border-border-warm bg-surface px-6 py-4 shadow-xs">
          <BookOpen className="h-5 w-5 animate-pulse text-terracotta" />
          <span className="font-serif text-base font-medium">
            Opening your recipe book...
          </span>
        </div>
      </div>
    );
  }

  if (mode === 'unauthenticated') {
    return <AuthView />;
  }

  const isDemo = mode === 'demo';
  const effectiveUserId = user?.id ?? offlineSession?.id ?? null;
  const effectiveEmail = user?.email ?? offlineSession?.email ?? null;
  const modeLabel = isDemo
    ? 'Local Demo'
    : (effectiveEmail ?? 'Signed in');

  return (
    <AuthenticatedWorkspace
      key={isDemo ? 'demo' : (effectiveUserId ?? 'supabase')}
      isDemo={isDemo}
      modeLabel={modeLabel}
      userId={effectiveUserId}
      readOnlyAccount={Boolean(offlineSession)}
      onOpenSharePreview={(token) => setActiveShareToken(token)}
      onSignOut={isDemo ? exitDemoMode : signOut}
    />
  );
}

function AuthenticatedWorkspace({
  isDemo,
  modeLabel,
  userId,
  readOnlyAccount,
  onOpenSharePreview,
  onSignOut,
}: {
  isDemo: boolean;
  modeLabel: string;
  userId: string | null;
  readOnlyAccount: boolean;
  onOpenSharePreview: (token: string) => void;
  onSignOut: () => Promise<void> | void;
}) {
  const isOnline = useOnlineStatus();

  const store: DataStore = useMemo(
    () =>
      !isDemo && userId ? createSupabaseStore(userId) : createLocalDemoStore(),
    [isDemo, userId],
  );

  const shareStore: ShareStore = useMemo(
    () =>
      !isDemo && userId
        ? createSupabaseShareStore(userId)
        : createDemoShareStore(),
    [isDemo, userId],
  );

  const [recipes, setRecipes] = useState<RecipeWithRelations[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [photoUrls, setPhotoUrls] = useState<Record<string, string>>({});
  const [shareLinks, setShareLinks] = useState<ShareLink[]>([]);

  const [loadingData, setLoadingData] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [usingOfflineCache, setUsingOfflineCache] = useState(false);
  const [lastCachedAt, setLastCachedAt] = useState<string | null>(null);

  const [view, setView] = useState<AppView>('library');
  const [selectedRecipeId, setSelectedRecipeId] = useState<string | null>(null);
  const [cookSession, setCookSession] = useState<{
    targetServings: number | null;
    multiplier: number;
  } | null>(null);
  const [formKey, setFormKey] = useState(0);
  const [bulkReviewKey, setBulkReviewKey] = useState(0);
  const [pendingAiImport, setPendingAiImport] = useState<{
    data: RecipeInput;
    warnings: string[];
  } | null>(null);
  const [pendingBulkImport, setPendingBulkImport] = useState<{
    valid: BulkValidRecipeItem[];
    invalid: BulkInvalidRecipeItem[];
  } | null>(null);

  const [filters, setFilters] = useState<RecipeFilterCriteria>(INITIAL_FILTERS);
  const [headerAiModalOpen, setHeaderAiModalOpen] = useState(false);
  const [restoreModalOpen, setRestoreModalOpen] = useState(false);
  const [groupsModalOpen, setGroupsModalOpen] = useState(false);
  const [shareTarget, setShareTarget] = useState<ShareModalTarget | null>(null);
  const [deletingRecipe, setDeletingRecipe] = useState(false);

  const offlinePhotoRevokeRef = useRef<(() => void) | null>(null);

  const [toast, setToast] = useState<{
    message: string;
    tone: 'success' | 'error';
  } | null>(null);

  const showToast = useCallback(
    (message: string, tone: 'success' | 'error' = 'success') => {
      setToast({ message, tone });
    },
    [],
  );

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 3200);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    return () => {
      offlinePhotoRevokeRef.current?.();
      offlinePhotoRevokeRef.current = null;
    };
  }, []);

  const readOnlyOffline =
    !isDemo && (!isOnline || usingOfflineCache || readOnlyAccount);

  const persistSnapshotIfCloud = useCallback(
    (nextRecipes: RecipeWithRelations[], nextGroups: Group[]) => {
      if (isDemo || !userId) return;
      void writeOfflineSnapshot(userId, nextRecipes, nextGroups).then(
        (cachedAt) => {
          if (cachedAt) {
            setLastCachedAt(cachedAt);
          }
        },
      );
    },
    [isDemo, userId],
  );

  const hydrateLibrary = useCallback(async () => {
    setLoadingData(true);
    setLoadError(null);

    if (isDemo || !userId) {
      try {
        const data = await store.fetchAll();
        setRecipes(data.recipes);
        setGroups(data.groups);
        const paths = data.recipes
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p));
        const resolved =
          paths.length > 0 ? await store.resolvePhotoUrls(paths) : {};
        setPhotoUrls(resolved);
        setUsingOfflineCache(false);
      } catch (err) {
        setLoadError(
          err instanceof Error ? err.message : 'Could not load your recipes.',
        );
      } finally {
        setLoadingData(false);
      }
      return;
    }

    const cachedSnapshot = await readOfflineSnapshot(userId);
    if (cachedSnapshot) {
      setRecipes(cachedSnapshot.recipes);
      setGroups(cachedSnapshot.groups);
      setLastCachedAt(cachedSnapshot.cachedAt);
      const cachedPaths = cachedSnapshot.recipes
        .map((r) => r.photo_path)
        .filter((p): p is string => Boolean(p));
      if (cachedPaths.length > 0) {
        const offlinePhotos = await readOfflinePhotoUrls(userId, cachedPaths);
        offlinePhotoRevokeRef.current?.();
        offlinePhotoRevokeRef.current = offlinePhotos.revokeAll;
        setPhotoUrls(offlinePhotos.urls);
      }
      setLoadingData(false);
    }

    const browserOffline =
      typeof navigator !== 'undefined' && navigator.onLine === false;
    if (readOnlyAccount || browserOffline) {
      if (cachedSnapshot) {
        setUsingOfflineCache(true);
        setLoadError(null);
      } else {
        setLoadError(
          'You are offline and no cached recipe library is available on this device yet.',
        );
      }
      setLoadingData(false);
      return;
    }

    try {
      const data = await store.fetchAll();
      setRecipes(data.recipes);
      setGroups(data.groups);

      const paths = data.recipes
        .map((r) => r.photo_path)
        .filter((p): p is string => Boolean(p));
      const resolved =
        paths.length > 0 ? await store.resolvePhotoUrls(paths) : {};

      offlinePhotoRevokeRef.current?.();
      offlinePhotoRevokeRef.current = null;
      setPhotoUrls(resolved);
      setUsingOfflineCache(false);
      setLoadError(null);

      const savedAt = await writeOfflineSnapshot(
        userId,
        data.recipes,
        data.groups,
      );
      if (savedAt) {
        setLastCachedAt(savedAt);
      }
      void pruneUnusedOfflinePhotos(userId, paths);
      if (paths.length > 0) {
        void cacheOfflinePhotos(userId, resolved);
      }
    } catch (err) {
      if (cachedSnapshot) {
        setUsingOfflineCache(true);
        setLoadError(null);
      } else {
        setLoadError(
          err instanceof Error ? err.message : 'Could not load your recipes.',
        );
      }
    } finally {
      setLoadingData(false);
    }
  }, [isDemo, userId, store, readOnlyAccount]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitialLibrary() {
      if (isDemo || !userId) {
        try {
          const data = await store.fetchAll();
          if (cancelled) return;
          setRecipes(data.recipes);
          setGroups(data.groups);
          const paths = data.recipes
            .map((r) => r.photo_path)
            .filter((p): p is string => Boolean(p));
          const resolved =
            paths.length > 0 ? await store.resolvePhotoUrls(paths) : {};
          if (cancelled) return;
          setPhotoUrls(resolved);
          setUsingOfflineCache(false);
          setLoadError(null);
        } catch (err) {
          if (cancelled) return;
          setLoadError(
            err instanceof Error ? err.message : 'Could not load your recipes.',
          );
        } finally {
          if (!cancelled) {
            setLoadingData(false);
          }
        }
        return;
      }

      const cachedSnapshot = await readOfflineSnapshot(userId);
      if (cancelled) return;
      if (cachedSnapshot) {
        setRecipes(cachedSnapshot.recipes);
        setGroups(cachedSnapshot.groups);
        setLastCachedAt(cachedSnapshot.cachedAt);
        const cachedPaths = cachedSnapshot.recipes
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p));
        if (cachedPaths.length > 0) {
          const offlinePhotos = await readOfflinePhotoUrls(userId, cachedPaths);
          if (cancelled) {
            offlinePhotos.revokeAll();
            return;
          }
          offlinePhotoRevokeRef.current?.();
          offlinePhotoRevokeRef.current = offlinePhotos.revokeAll;
          setPhotoUrls(offlinePhotos.urls);
        }
        setLoadingData(false);
      }

      const browserOffline =
        typeof navigator !== 'undefined' && navigator.onLine === false;
      if (readOnlyAccount || browserOffline) {
        if (cachedSnapshot) {
          setUsingOfflineCache(true);
          setLoadError(null);
        } else {
          setLoadError(
            'You are offline and no cached recipe library is available on this device yet.',
          );
        }
        setLoadingData(false);
        return;
      }

      try {
        const data = await store.fetchAll();
        if (cancelled) return;
        setRecipes(data.recipes);
        setGroups(data.groups);

        const paths = data.recipes
          .map((r) => r.photo_path)
          .filter((p): p is string => Boolean(p));
        const resolved =
          paths.length > 0 ? await store.resolvePhotoUrls(paths) : {};
        if (cancelled) return;

        offlinePhotoRevokeRef.current?.();
        offlinePhotoRevokeRef.current = null;
        setPhotoUrls(resolved);
        setUsingOfflineCache(false);
        setLoadError(null);

        const savedAt = await writeOfflineSnapshot(
          userId,
          data.recipes,
          data.groups,
        );
        if (!cancelled && savedAt) {
          setLastCachedAt(savedAt);
        }
        void pruneUnusedOfflinePhotos(userId, paths);
        if (paths.length > 0) {
          void cacheOfflinePhotos(userId, resolved);
        }
      } catch (err) {
        if (cancelled) return;
        if (cachedSnapshot) {
          setUsingOfflineCache(true);
          setLoadError(null);
        } else {
          setLoadError(
            err instanceof Error ? err.message : 'Could not load your recipes.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingData(false);
        }
      }
    }

    void loadInitialLibrary();
    return () => {
      cancelled = true;
    };
  }, [isDemo, userId, store, readOnlyAccount]);

  useEffect(() => {
    if (!isOnline && !isDemo) return;
    let cancelled = false;
    shareStore
      .listShareLinks()
      .then((links) => {
        if (!cancelled) setShareLinks(links);
      })
      .catch(() => {
        // Ignore on initial mount if sharing SQL migration has not been applied yet
      });
    return () => {
      cancelled = true;
    };
  }, [shareStore, isOnline, isDemo]);

  const wasOfflineRef = useRef(!isOnline);
  useEffect(() => {
    const wasOffline = wasOfflineRef.current;
    wasOfflineRef.current = !isOnline;

    if (
      wasOffline &&
      isOnline &&
      !isDemo &&
      !readOnlyAccount &&
      usingOfflineCache
    ) {
      void hydrateLibrary().then(() => {
        showToast('Back online — recipe library synced.');
      });
    }
  }, [
    isOnline,
    isDemo,
    readOnlyAccount,
    usingOfflineCache,
    hydrateLibrary,
    showToast,
  ]);

  const selectedRecipe = useMemo(
    () => recipes.find((r) => r.id === selectedRecipeId) ?? null,
    [recipes, selectedRecipeId],
  );

  const groupCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const recipe of recipes) {
      for (const group of recipe.groups) {
        counts[group.id] = (counts[group.id] ?? 0) + 1;
      }
    }
    return counts;
  }, [recipes]);

  const sharedRecipeIds = useMemo(() => {
    const ids = new Set<string>();
    for (const link of shareLinks) {
      if (link.resource_type === 'recipe' && link.recipe_id) {
        ids.add(link.recipe_id);
      }
    }
    return ids;
  }, [shareLinks]);

  const sharedGroupIds = useMemo(() => {
    const ids = new Set<string>();
    for (const link of shareLinks) {
      if (link.resource_type === 'group' && link.group_id) {
        ids.add(link.group_id);
      }
    }
    return ids;
  }, [shareLinks]);

  const activeShareLinkForModal = useMemo(() => {
    if (!shareTarget) return null;
    return (
      shareLinks.find((link) =>
        shareTarget.resourceType === 'recipe'
          ? link.resource_type === 'recipe' && link.recipe_id === shareTarget.id
          : link.resource_type === 'group' && link.group_id === shareTarget.id,
      ) ?? null
    );
  }, [shareLinks, shareTarget]);

  const ingredientSuggestions = useMemo(
    () => extractIngredientSuggestions(recipes),
    [recipes],
  );

  const filteredMatches = useMemo(
    () => filterRecipes(recipes, filters),
    [recipes, filters],
  );

  async function resolveSinglePhoto(photoPath: string | null) {
    if (!photoPath) return;
    const resolved = await store.resolvePhotoUrls([photoPath]);
    if (resolved[photoPath]) {
      setPhotoUrls((prev) => ({ ...prev, ...resolved }));
      if (!isDemo && userId) {
        void cacheOfflinePhotos(userId, resolved);
      }
    }
  }

  function openNewRecipe(
    aiImport: { data: RecipeInput; warnings: string[] } | null = null,
  ) {
    setPendingAiImport(aiImport);
    setFormKey((k) => k + 1);
    setView('create');
  }

  async function handleSaveNewRecipe(input: RecipeSaveInput) {
    const created = await store.createRecipe(input);
    const nextRecipes = [created, ...recipes];
    setRecipes(nextRecipes);
    persistSnapshotIfCloud(nextRecipes, groups);
    await resolveSinglePhoto(created.photo_path);
    setPendingAiImport(null);
    setSelectedRecipeId(created.id);
    setView('detail');
    showToast(`Saved "${created.title}".`);
  }

  async function handleSaveBulkRecipeItem(input: RecipeSaveInput) {
    const created = await store.createRecipe(input);
    setRecipes((prev) => {
      const next = [created, ...prev];
      persistSnapshotIfCloud(next, groups);
      return next;
    });
    await resolveSinglePhoto(created.photo_path);
  }

  async function handleSaveEditedRecipe(input: RecipeSaveInput) {
    if (!selectedRecipe) return;
    const updated = await store.updateRecipe(
      selectedRecipe.id,
      selectedRecipe.photo_path,
      input,
    );
    const nextRecipes = recipes.map((item) =>
      item.id === updated.id ? updated : item,
    );
    setRecipes(nextRecipes);
    persistSnapshotIfCloud(nextRecipes, groups);
    await resolveSinglePhoto(updated.photo_path);
    setSelectedRecipeId(updated.id);
    setView('detail');
    showToast(`Updated "${updated.title}".`);
  }

  async function handleDeleteSelectedRecipe() {
    if (!selectedRecipe) return;
    setDeletingRecipe(true);
    try {
      await store.deleteRecipe(selectedRecipe.id, selectedRecipe.photo_path);
      const removedTitle = selectedRecipe.title;
      const nextRecipes = recipes.filter(
        (item) => item.id !== selectedRecipe.id,
      );
      setRecipes(nextRecipes);
      persistSnapshotIfCloud(nextRecipes, groups);
      setShareLinks((prev) =>
        prev.filter(
          (l) =>
            !(
              l.resource_type === 'recipe' &&
              l.recipe_id === selectedRecipe.id
            ),
        ),
      );
      setSelectedRecipeId(null);
      setView('library');
      showToast(`Deleted "${removedTitle}".`);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : 'Could not delete recipe.',
        'error',
      );
    } finally {
      setDeletingRecipe(false);
    }
  }

  async function handleCreateGroup(input: GroupInput): Promise<Group> {
    const created = await store.createGroup(input);
    setGroups((prev) => {
      const next = [...prev, created].sort((a, b) =>
        a.name.localeCompare(b.name),
      );
      persistSnapshotIfCloud(recipes, next);
      return next;
    });
    showToast(`Group "${created.name}" created.`);
    return created;
  }

  async function handleUpdateGroup(
    groupId: string,
    input: GroupInput,
  ): Promise<Group> {
    const updated = await store.updateGroup(groupId, input);
    const nextGroups = groups
      .map((g) => (g.id === groupId ? updated : g))
      .sort((a, b) => a.name.localeCompare(b.name));
    const nextRecipes = recipes.map((recipe) => ({
      ...recipe,
      groups: recipe.groups
        .map((g) => (g.id === groupId ? updated : g))
        .sort((a, b) => a.name.localeCompare(b.name)),
    }));
    setGroups(nextGroups);
    setRecipes(nextRecipes);
    persistSnapshotIfCloud(nextRecipes, nextGroups);
    showToast(`Updated group "${updated.name}".`);
    return updated;
  }

  async function handleDeleteGroup(groupId: string): Promise<void> {
    await store.deleteGroup(groupId);
    const nextGroups = groups.filter((g) => g.id !== groupId);
    const nextRecipes = recipes.map((recipe) => ({
      ...recipe,
      groups: recipe.groups.filter((g) => g.id !== groupId),
    }));
    setGroups(nextGroups);
    setRecipes(nextRecipes);
    persistSnapshotIfCloud(nextRecipes, nextGroups);
    setShareLinks((prev) =>
      prev.filter(
        (l) => !(l.resource_type === 'group' && l.group_id === groupId),
      ),
    );
    setFilters((prev) =>
      prev.groupId === groupId ? { ...prev, groupId: null } : prev,
    );
    showToast('Group deleted (recipes kept safely).');
  }

  async function handleCreateBackupGroupSilent(
    input: GroupInput,
  ): Promise<Group> {
    const created = await store.createGroup(input);
    setGroups((prev) =>
      [...prev, created].sort((a, b) => a.name.localeCompare(b.name)),
    );
    return created;
  }

  async function handleCreateBackupRecipeSilent(
    input: RecipeSaveInput,
  ): Promise<RecipeWithRelations> {
    const created = await store.createRecipe(input);
    setRecipes((prev) => [created, ...prev]);
    return created;
  }

  function handleRestoreComplete(summary: {
    createdGroups: number;
    importedRecipes: number;
    skippedRecipes: number;
    failedRecipes: number;
  }) {
    setRestoreModalOpen(false);
    setView('library');
    void hydrateLibrary();

    const parts: string[] = [
      `Restored ${summary.importedRecipes} ${summary.importedRecipes === 1 ? 'recipe' : 'recipes'}`,
    ];
    if (summary.createdGroups > 0) {
      parts.push(
        `and ${summary.createdGroups} ${summary.createdGroups === 1 ? 'group' : 'groups'}`,
      );
    }
    const extra: string[] = [];
    if (summary.skippedRecipes > 0) {
      extra.push(`${summary.skippedRecipes} skipped`);
    }
    if (summary.failedRecipes > 0) {
      extra.push(`${summary.failedRecipes} failed`);
    }
    const suffix = extra.length > 0 ? ` (${extra.join(', ')})` : '.';
    showToast(
      `${parts.join(' ')}${suffix}`,
      summary.failedRecipes > 0 ? 'error' : 'success',
    );
  }

  async function handleCreateShareLink(target: ShareModalTarget) {
    const shareTargetInput: ShareTarget =
      target.resourceType === 'recipe'
        ? { resourceType: 'recipe', recipeId: target.id }
        : { resourceType: 'group', groupId: target.id };
    const created = await shareStore.getOrCreateShareLink(shareTargetInput);
    setShareLinks((prev) => {
      const exists = prev.some((l) => l.id === created.id);
      return exists
        ? prev.map((l) => (l.id === created.id ? created : l))
        : [created, ...prev];
    });
    return created;
  }

  async function handleRegenerateShareLink(
    shareId: string,
    target: ShareModalTarget,
  ) {
    const shareTargetInput: ShareTarget =
      target.resourceType === 'recipe'
        ? { resourceType: 'recipe', recipeId: target.id }
        : { resourceType: 'group', groupId: target.id };
    const next = await shareStore.regenerateShareLink(shareId, shareTargetInput);
    setShareLinks((prev) => [next, ...prev.filter((l) => l.id !== shareId)]);
    showToast('Share link reset — previous link revoked.');
    return next;
  }

  async function handleRevokeShareLink(shareId: string) {
    await shareStore.revokeShareLink(shareId);
    setShareLinks((prev) => prev.filter((l) => l.id !== shareId));
    showToast('Share link revoked.');
  }

  function handleExportJson() {
    downloadBackupJson(groups, recipes);
    showToast(
      `Exported ${recipes.length} ${recipes.length === 1 ? 'recipe' : 'recipes'} to JSON.`,
    );
  }

  async function handleResetDemo() {
    resetDemoData();
    setFilters(INITIAL_FILTERS);
    setSelectedRecipeId(null);
    setView('library');
    await hydrateLibrary();
    showToast('Demo cookbook restored.');
  }

  function handleFilterByIngredientFromDetail(baseName: string) {
    setFilters((prev) => ({
      ...prev,
      ingredients: prev.ingredients.includes(baseName)
        ? prev.ingredients
        : [...prev.ingredients, baseName],
    }));
    setView('library');
  }

  function handleSelectGroupFromDetail(groupId: string) {
    setFilters((prev) => ({ ...prev, groupId }));
    setView('library');
  }

  return (
    <div className="min-h-screen bg-paper text-ink">
      <Header
        modeLabel={modeLabel}
        isDemo={isDemo}
        recipeCount={recipes.length}
        isOnline={isOnline}
        usingOfflineCache={usingOfflineCache}
        readOnlyOffline={readOnlyOffline}
        onGoHome={() => {
          setPendingAiImport(null);
          setPendingBulkImport(null);
          setCookSession(null);
          setView('library');
        }}
        onOpenAiImport={() => setHeaderAiModalOpen(true)}
        onNewRecipe={() => openNewRecipe(null)}
        onExportJson={handleExportJson}
        onRestoreJson={() => setRestoreModalOpen(true)}
        onSignOut={onSignOut}
      />

      <main className="mx-auto max-w-6xl px-4 py-7 sm:px-6 lg:py-9">
        {usingOfflineCache && !loadingData && (
          <div
            id="offline-cache-banner"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-300 bg-amber-50/90 px-4 py-3 text-xs text-amber-950 shadow-xs sm:text-sm"
          >
            <div className="flex items-center gap-2.5">
              <WifiOff className="h-4 w-4 shrink-0 text-amber-800" />
              <span>
                Offline mode — viewing your cached library synced{' '}
                <strong>{formatCachedTimestamp(lastCachedAt)}</strong>. Search,
                servings scaling, Cook Mode, and Export JSON work offline;
                editing resumes once reconnected.
              </span>
            </div>
            {isOnline && !readOnlyAccount && (
              <button
                type="button"
                onClick={() => {
                  void hydrateLibrary();
                }}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-amber-950"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Sync now</span>
              </button>
            )}
          </div>
        )}

        {loadError && (
          <div
            role="alert"
            className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900"
          >
            <div className="flex items-center gap-2.5">
              <AlertCircle className="h-4 w-4 shrink-0 text-red-700" />
              <span>{loadError}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                void hydrateLibrary();
              }}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-red-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-800"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Retry</span>
            </button>
          </div>
        )}

        {view === 'create' && (
          <Suspense fallback={<LazyLoadingFallback label="Loading editor..." />}>
            <RecipeForm
              key={`create-${formKey}`}
              initialAiImport={pendingAiImport}
              groups={groups}
              onQuickCreateGroup={handleCreateGroup}
              onSave={handleSaveNewRecipe}
              onCancel={() => {
                setPendingAiImport(null);
                setView('library');
              }}
            />
          </Suspense>
        )}

        {view === 'edit' && selectedRecipe && (
          <Suspense fallback={<LazyLoadingFallback label="Loading editor..." />}>
            <RecipeForm
              key={`edit-${selectedRecipe.id}`}
              initialRecipe={selectedRecipe}
              initialPhotoUrl={
                selectedRecipe.photo_path
                  ? photoUrls[selectedRecipe.photo_path]
                  : undefined
              }
              groups={groups}
              onQuickCreateGroup={handleCreateGroup}
              onSave={handleSaveEditedRecipe}
              onCancel={() => setView('detail')}
            />
          </Suspense>
        )}

        {view === 'detail' && selectedRecipe && (
          <RecipeDetail
            key={selectedRecipe.id}
            recipe={selectedRecipe}
            photoUrl={
              selectedRecipe.photo_path
                ? photoUrls[selectedRecipe.photo_path]
                : undefined
            }
            onBack={() => setView('library')}
            onEdit={() => setView('edit')}
            onDelete={handleDeleteSelectedRecipe}
            deleting={deletingRecipe}
            onFilterByIngredient={handleFilterByIngredientFromDetail}
            onSelectGroup={handleSelectGroupFromDetail}
            onStartCookMode={(scaleState) => {
              setCookSession(scaleState);
              setView('cook');
            }}
            onOpenShare={() =>
              setShareTarget({
                resourceType: 'recipe',
                id: selectedRecipe.id,
                title: selectedRecipe.title,
              })
            }
            isShared={sharedRecipeIds.has(selectedRecipe.id)}
            readOnly={readOnlyOffline}
          />
        )}

        {view === 'cook' && selectedRecipe && cookSession && (
          <Suspense
            fallback={<LazyLoadingFallback label="Starting Cook Mode..." />}
          >
            <CookModeView
              recipe={selectedRecipe}
              photoUrl={
                selectedRecipe.photo_path
                  ? photoUrls[selectedRecipe.photo_path]
                  : undefined
              }
              initialServings={cookSession.targetServings}
              initialMultiplier={cookSession.multiplier}
              onExit={() => setView('detail')}
            />
          </Suspense>
        )}

        {view === 'bulk-review' && pendingBulkImport && (
          <Suspense
            fallback={<LazyLoadingFallback label="Loading Bulk Review..." />}
          >
            <BulkImportReview
              key={`bulk-${bulkReviewKey}`}
              initialValid={pendingBulkImport.valid}
              initialInvalid={pendingBulkImport.invalid}
              groups={groups}
              existingRecipeTitles={recipes.map((r) => r.title)}
              onQuickCreateGroup={handleCreateGroup}
              onSaveRecipe={handleSaveBulkRecipeItem}
              onCancel={() => {
                setPendingBulkImport(null);
                setView('library');
              }}
              onComplete={(savedCount) => {
                setPendingBulkImport(null);
                setView('library');
                showToast(
                  `Imported ${savedCount} ${savedCount === 1 ? 'recipe' : 'recipes'} into your library.`,
                );
              }}
            />
          </Suspense>
        )}

        {(view === 'library' ||
          ((view === 'detail' || view === 'edit' || view === 'cook') &&
            !selectedRecipe) ||
          (view === 'bulk-review' && !pendingBulkImport)) && (
          <div className="space-y-6">
            <SearchFilterBar
              criteria={filters}
              onChange={setFilters}
              groups={groups}
              groupCounts={groupCounts}
              totalRecipesCount={recipes.length}
              filteredCount={filteredMatches.length}
              ingredientSuggestions={ingredientSuggestions}
              onOpenGroupsManager={() => setGroupsModalOpen(true)}
            />

            {loadingData ? (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {[0, 1, 2].map((skeleton) => (
                  <div
                    key={skeleton}
                    className="h-72 animate-pulse rounded-2xl border border-border-warm bg-surface/60"
                  />
                ))}
              </div>
            ) : recipes.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-surface/75 p-10 text-center">
                <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-sand text-terracotta">
                  <BookOpen className="h-6 w-6" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-semibold text-ink">
                  Your recipe book is empty
                </h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted">
                  Add your first recipe manually, import via AI JSON, or restore
                  from an exported Ricette backup.
                </p>
                <div className="mt-6 flex flex-wrap justify-center gap-3">
                  <button
                    type="button"
                    disabled={readOnlyOffline}
                    onClick={() => setHeaderAiModalOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-paper px-4 py-2.5 text-sm font-semibold text-ink hover:bg-sand disabled:opacity-50"
                  >
                    <Sparkles className="h-4 w-4 text-terracotta" />
                    <span>Import from AI JSON</span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnlyOffline}
                    onClick={() => openNewRecipe(null)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-terracotta px-4 py-2.5 text-sm font-semibold text-white hover:bg-terracotta-dark disabled:opacity-50"
                  >
                    <Plus className="h-4 w-4" />
                    <span>New Recipe</span>
                  </button>
                  <button
                    type="button"
                    disabled={readOnlyOffline}
                    onClick={() => setRestoreModalOpen(true)}
                    className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-2.5 text-sm font-medium text-ink hover:bg-sand disabled:opacity-50"
                  >
                    <Upload className="h-4 w-4 text-muted" />
                    <span>Restore Backup</span>
                  </button>
                  {isDemo && (
                    <button
                      type="button"
                      onClick={() => {
                        void handleResetDemo();
                      }}
                      className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border-warm bg-surface px-4 py-2.5 text-sm font-medium text-muted hover:bg-sand hover:text-ink"
                    >
                      <RefreshCw className="h-4 w-4" />
                      <span>Restore Demo Recipes</span>
                    </button>
                  )}
                </div>
              </div>
            ) : filteredMatches.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-border-warm bg-surface/75 p-10 text-center">
                <h2 className="font-serif text-xl font-semibold text-ink">
                  No recipes match these filters
                </h2>
                <p className="mt-2 text-sm text-muted">
                  Try removing an ingredient chip, switching from Match ALL to
                  Match ANY, or clearing your search query.
                </p>
                <button
                  type="button"
                  onClick={() => setFilters(INITIAL_FILTERS)}
                  className="mt-4 cursor-pointer rounded-xl bg-ink px-4 py-2 text-sm font-semibold text-paper hover:bg-ink/90"
                >
                  Clear all filters
                </button>
              </div>
            ) : (
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {filteredMatches.map(({ recipe, matchedIngredients }) => (
                  <RecipeCard
                    key={recipe.id}
                    recipe={recipe}
                    photoUrl={
                      recipe.photo_path
                        ? photoUrls[recipe.photo_path]
                        : undefined
                    }
                    matchedIngredients={matchedIngredients}
                    onSelect={(chosen) => {
                      setSelectedRecipeId(chosen.id);
                      setView('detail');
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {headerAiModalOpen && (
        <Suspense fallback={null}>
          <AiImportModal
            isOpen={headerAiModalOpen}
            onClose={() => setHeaderAiModalOpen(false)}
            onImportSuccess={(data, warnings) => {
              setHeaderAiModalOpen(false);
              openNewRecipe({ data, warnings });
            }}
            onBulkImportSuccess={(valid, invalid) => {
              setHeaderAiModalOpen(false);
              setPendingAiImport(null);
              setPendingBulkImport({ valid, invalid });
              setBulkReviewKey((k) => k + 1);
              setView('bulk-review');
            }}
          />
        </Suspense>
      )}

      {restoreModalOpen && (
        <Suspense fallback={null}>
          <BackupRestoreModal
            isOpen={restoreModalOpen}
            existingGroups={groups}
            existingRecipes={recipes}
            onClose={() => setRestoreModalOpen(false)}
            onCreateGroup={handleCreateBackupGroupSilent}
            onCreateRecipe={handleCreateBackupRecipeSilent}
            onComplete={handleRestoreComplete}
          />
        </Suspense>
      )}

      {groupsModalOpen && (
        <Suspense fallback={null}>
          <GroupsManagerModal
            isOpen={groupsModalOpen}
            groups={groups}
            groupCounts={groupCounts}
            sharedGroupIds={sharedGroupIds}
            readOnly={readOnlyOffline}
            onClose={() => setGroupsModalOpen(false)}
            onShareGroup={(group) =>
              setShareTarget({
                resourceType: 'group',
                id: group.id,
                title: group.name,
                recipeCount: groupCounts[group.id] ?? 0,
              })
            }
            onCreateGroup={handleCreateGroup}
            onUpdateGroup={handleUpdateGroup}
            onDeleteGroup={handleDeleteGroup}
          />
        </Suspense>
      )}

      {shareTarget && (
        <Suspense fallback={null}>
          <ShareModal
            isOpen={Boolean(shareTarget)}
            target={shareTarget}
            existingLink={activeShareLinkForModal}
            isDemo={isDemo}
            onClose={() => setShareTarget(null)}
            onCreateLink={() => handleCreateShareLink(shareTarget)}
            onRegenerateLink={(shareId) =>
              handleRegenerateShareLink(shareId, shareTarget)
            }
            onRevokeLink={handleRevokeShareLink}
            onPreviewLink={(token) => {
              setShareTarget(null);
              setGroupsModalOpen(false);
              onOpenSharePreview(token);
            }}
          />
        </Suspense>
      )}

      {toast && (
        <div
          role="status"
          className={`fixed right-5 bottom-5 z-50 flex items-center gap-2.5 rounded-xl border px-4 py-3 text-sm font-medium shadow-lg ${
            toast.tone === 'error'
              ? 'border-red-200 bg-red-50 text-red-900'
              : 'border-olive/30 bg-surface text-ink'
          }`}
        >
          {toast.tone === 'error' ? (
            <AlertCircle className="h-4 w-4 text-red-700" />
          ) : (
            <CheckCircle2 className="h-4 w-4 text-olive" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Dismiss notification"
            className="ml-1 cursor-pointer rounded p-0.5 text-muted hover:text-ink"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
