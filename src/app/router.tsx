import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AppShell } from "@/components/AppShell";
import { ProtectedRoute } from "@/features/auth/ProtectedRoute";
import { LoadingView } from "@/components/LoadingView";
import NotFound from "@/pages/NotFound";

const HomePage = lazy(() => import("@/pages/HomePage"));
const LandingPage = lazy(() => import("@/pages/LandingPage"));
const SeoRecipePage = lazy(() => import("@/pages/SeoRecipePage"));
const LoginPage = lazy(() => import("@/features/auth/LoginPage"));
const RegisterPage = lazy(() => import("@/features/auth/RegisterPage"));
const ConfirmEmailPage = lazy(() => import("@/features/auth/ConfirmEmailPage"));
const ForgotPasswordPage = lazy(() => import("@/features/auth/ForgotPasswordPage"));
const ResetPasswordPage = lazy(() => import("@/features/auth/ResetPasswordPage"));
const RecipeGeneratorPage = lazy(() => import("@/features/recipe-generator/RecipeGeneratorPage"));
const RecipeViewPage = lazy(() => import("@/features/recipe-view/RecipeViewPage"));
const CookModePage = lazy(() => import("@/features/cook-mode/CookModePage"));
const SavedRecipesPage = lazy(() => import("@/features/saved-recipes/SavedRecipesPage"));
const PricingPage = lazy(() => import("@/features/pricing/PricingPage"));
const FridgePage = lazy(() => import("@/features/fridge/FridgePage"));
const ProfilePage = lazy(() => import("@/features/profile/ProfilePage"));
const MealPlannerPage = lazy(() => import("@/features/meal-planner/MealPlannerPage"));
const BatchCookingPage = lazy(() => import("@/features/batch-cooking/BatchCookingPage"));
const ShoppingListPage = lazy(() => import("@/features/shopping-list/ShoppingListPage"));
const ImportRecipePage = lazy(() => import("@/features/import-recipes/ImportRecipePage"));
import { PremiumGate } from "@/components/PremiumGate";

export function AppRouter() {
  return (
    <Suspense fallback={<LoadingView />}>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/confirm-email" element={<ConfirmEmailPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />
        <Route path="/" element={<LandingPage />} />
        <Route path="/pricing" element={<PricingPage />} />
        <Route path="/guias/:slug" element={<SeoRecipePage />} />
        <Route element={<ProtectedRoute><AppShell /></ProtectedRoute>}>
          <Route path="/app" element={<HomePage />} />
          <Route path="/generate" element={<RecipeGeneratorPage />} />
          <Route path="/recipe" element={<RecipeViewPage />} />
          <Route path="/recipe/:id" element={<RecipeViewPage />} />
          <Route path="/cook" element={<CookModePage />} />
          <Route path="/saved" element={<SavedRecipesPage />} />
          <Route path="/fridge" element={<FridgePage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/shopping-list" element={<ShoppingListPage />} />
          <Route path="/import" element={<ImportRecipePage />} />
          <Route path="/share-target" element={<ImportRecipePage />} />
          <Route
            path="/planner"
            element={
              <PremiumGate
                title="Meal planner Premium"
                description="Planifica tu semana con tus recetas guardadas. Disponible para usuarios Premium."
              >
                <MealPlannerPage />
              </PremiumGate>
            }
          />
          <Route
            path="/batch-cooking"
            element={
              <PremiumGate
                title="Batch cooking Premium"
                description="Cocina toda la semana en una jornada con un plan optimizado por IA."
              >
                <BatchCookingPage />
              </PremiumGate>
            }
          />
        </Route>
        <Route path="/404" element={<NotFound />} />
        <Route path="*" element={<Navigate to="/404" replace />} />
      </Routes>
    </Suspense>
  );
}
