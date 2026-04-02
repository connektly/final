import admin from "firebase-admin";
import fs from "fs";

const firebaseConfigPath = './firebase-applet-config.json';
const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, 'utf8'));

admin.initializeApp({
  projectId: firebaseConfig.projectId,
});

const db = admin.firestore();
db.settings({ databaseId: firebaseConfig.firestoreDatabaseId });

async function check() {
  const collections = await db.listCollections();
  console.log("Root Collections:", collections.map(c => c.id));
  
  for (const c of collections) {
    const snapshot = await c.limit(1).get();
    if (!snapshot.empty) {
      console.log(`Sample from ${c.id}:`, JSON.stringify(snapshot.docs[0].data(), null, 2));
    }
  }
}

check().catch(console.error);
