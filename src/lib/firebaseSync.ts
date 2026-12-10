export { onAuthStateChanged, onIdTokenChanged } from 'firebase/auth';
export {
  collection,
  doc,
  limit,
  onSnapshot,
  query,
  where,
} from 'firebase/firestore';
export {
  auth,
  db,
  handleFirestoreError,
  isVerifiedHostFirebaseUser,
  OperationType,
} from './firebase';
export {
  fetchAllGuestbookNotesAsAdmin,
  fetchHostDraftsFromFirestore,
  fetchPublicGuestbookNotesFromFirestore,
  fetchPublicSiteFromFirestore,
  mapGuestbookNoteDocs,
  mapPublicUnlockDocs,
  parsePublicConfigDoc,
  recordCheckpointActivityToFirestore,
  recordGuestbookActivityToFirestore,
  savePublicUnlockToFirestore,
  subscribeInsideMediaPublic,
} from './firestoreStore';
