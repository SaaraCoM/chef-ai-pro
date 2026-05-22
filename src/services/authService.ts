import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
  type User,
} from "firebase/auth";
import { doc, getDoc, serverTimestamp, setDoc } from "firebase/firestore";
import { getFirebase } from "@/core/firebase";
import type { AppUser } from "@/models/appUser";

function toAppUser(u: User): AppUser {
  return { uid: u.uid, email: u.email, displayName: u.displayName };
}

export const authService = {
  current(): AppUser | null {
    const { auth } = getFirebase();
    return auth.currentUser ? toAppUser(auth.currentUser) : null;
  },

  subscribe(cb: (u: AppUser | null) => void) {
    const { auth } = getFirebase();
    return onAuthStateChanged(auth, (u) => cb(u ? toAppUser(u) : null));
  },

  async login(email: string, password: string): Promise<AppUser> {
    const { auth } = getFirebase();
    const cred = await signInWithEmailAndPassword(auth, email, password);
    return toAppUser(cred.user);
  },

  async register(email: string, password: string, displayName: string): Promise<AppUser> {
    const { auth, db } = getFirebase();
    const cred = await createUserWithEmailAndPassword(auth, email, password);
    await updateProfile(cred.user, { displayName });
    const userRef = doc(db, "users", cred.user.uid);
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(userRef, {
        displayName,
        email,
        createdAt: serverTimestamp(),
      });
    }
    return { ...toAppUser(cred.user), displayName };
  },

  async logout() {
    const { auth } = getFirebase();
    await signOut(auth);
  },
};