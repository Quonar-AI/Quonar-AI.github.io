import { auth, db } from './firebase-config.js';
import {
  createUserWithEmailAndPassword, signInWithEmailAndPassword,
  sendEmailVerification, sendPasswordResetEmail, signOut,
  onAuthStateChanged, updateProfile, reload
} from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js';
import { doc, setDoc, serverTimestamp } from 'https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js';

const SITE_URL = 'https://quonar-ai.github.io';

export async function registerUser(displayName, email, password) {
  const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
  if (displayName.trim()) await updateProfile(credential.user, { displayName: displayName.trim() });
  await setDoc(doc(db, 'users', credential.user.uid), {
    displayName: displayName.trim(), email: email.trim(), createdAt: serverTimestamp()
  });
  await sendEmailVerification(credential.user, {
    url: `${SITE_URL}/login.html?verified=1`, handleCodeInApp: false
  });
  await signOut(auth);
  return true;
}

export async function loginUser(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await reload(credential.user);
  if (!credential.user.emailVerified) {
    await signOut(auth);
    throw new Error('Your email is not verified yet. Open the verification email, then sign in again.');
  }
  return credential.user;
}

export async function resendVerification(email, password) {
  const credential = await signInWithEmailAndPassword(auth, email.trim(), password);
  await reload(credential.user);
  if (!credential.user.emailVerified) await sendEmailVerification(credential.user);
  await signOut(auth);
}

export async function resetPassword(email) {
  return sendPasswordResetEmail(auth, email.trim(), { url: `${SITE_URL}/login.html?reset=1` });
}
export const logoutUser = () => signOut(auth);
export const watchAuth = (callback) => onAuthStateChanged(auth, callback);
