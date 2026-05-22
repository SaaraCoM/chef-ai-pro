import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
} from "firebase/firestore";
import { getFirebase } from "@/core/firebase";
import type { Recipe } from "@/models/recipe";

function userRecipesCol(uid: string) {
  const { db } = getFirebase();
  return collection(db, "users", uid, "recipes");
}

function toTs(v: unknown): number | undefined {
  if (!v) return undefined;
  if (v instanceof Timestamp) return v.toMillis();
  if (typeof v === "number") return v;
  return undefined;
}

export const firestoreService = {
  async saveRecipe(uid: string, recipe: Recipe): Promise<string> {
    const payload = {
      ...recipe,
      titleLower: recipe.title.toLowerCase(),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      estimatedTimeMinutes: recipe.summary.estimatedTimeMinutes,
    };
    if (recipe.id) {
      const ref = doc(getFirebase().db, "users", uid, "recipes", recipe.id);
      await setDoc(ref, payload, { merge: true });
      return recipe.id;
    }
    const ref = await addDoc(userRecipesCol(uid), payload);
    return ref.id;
  },

  async listRecipes(uid: string): Promise<Recipe[]> {
    const q = query(userRecipesCol(uid), orderBy("createdAt", "desc"));
    const snap = await getDocs(q);
    return snap.docs.map((d) => {
      const data = d.data() as Record<string, unknown>;
      return {
        ...(data as unknown as Recipe),
        id: d.id,
        createdAt: toTs(data.createdAt),
        updatedAt: toTs(data.updatedAt),
      } as Recipe;
    });
  },

  async getRecipe(uid: string, recipeId: string): Promise<Recipe | null> {
    const { db } = getFirebase();
    const ref = doc(db, "users", uid, "recipes", recipeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) return null;
    const data = snap.data() as Record<string, unknown>;
    return {
      ...(data as unknown as Recipe),
      id: snap.id,
      createdAt: toTs(data.createdAt),
      updatedAt: toTs(data.updatedAt),
    } as Recipe;
  },

  async deleteRecipe(uid: string, recipeId: string): Promise<void> {
    const { db } = getFirebase();
    await deleteDoc(doc(db, "users", uid, "recipes", recipeId));
  },
};