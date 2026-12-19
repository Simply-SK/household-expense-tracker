// scripts/backfill-family.mjs
import { initializeApp, cert } from 'firebase-admin/app';
import { getFirestore, FieldValue } from 'firebase-admin/firestore';
import fs from 'fs';
import crypto from 'crypto';

const serviceAccount = JSON.parse(fs.readFileSync('./serviceAccountKey.json', 'utf8'));

initializeApp({
    credential: cert(serviceAccount),
});

const db = getFirestore();
const OWNER_UID = 'fkRo1LIKvWWWwxiQOCKs3C5ePVe2'; // Simply@sk.com
const FAMILY_NAME = 'My Family';

async function main() {
    // 1. Idempotent guard
    let familyId;
    const existingFamilies = await db.collection('families').limit(1).get();
    if (!existingFamilies.empty) {
        familyId = existingFamilies.docs[0].id;
        console.log('Family already exists, reusing:', familyId);
    } else {
        const inviteCode = crypto.randomBytes(4).toString('hex').toUpperCase();
        const ref = await db.collection('families').add({
            name: FAMILY_NAME,
            inviteCode,
            createdBy: OWNER_UID,
            createdAt: FieldValue.serverTimestamp(),
            status: 'active',
        });
        familyId = ref.id;
        console.log('Created family:', familyId, 'inviteCode:', inviteCode);
    }

    // 2. Users -> members + activeFamilyId
    const usersSnap = await db.collection('users').get();
    console.log(`Found ${usersSnap.size} users`);

    for (const userDoc of usersSnap.docs) {
        const uid = userDoc.id;
        const data = userDoc.data();
        const role = uid === OWNER_UID ? 'owner' : 'member';

        await db.doc(`families/${familyId}/members/${uid}`).set({
            uid,
            familyId,
            role,
            status: 'active',
            displayName: data.displayName || '',
            email: data.email || '',
            joinedAt: FieldValue.serverTimestamp(),
            updatedAt: FieldValue.serverTimestamp(),
        }, { merge: true });

        await userDoc.ref.set({ activeFamilyId: familyId }, { merge: true });
        console.log(`Linked user ${uid} (${data.email}) as ${role}`);
    }

    // 3. Backfill helper
    async function backfillCollection(name) {
        const snap = await db.collection(name).get();
        let count = 0;
        let batch = db.batch();
        for (const doc of snap.docs) {
            if (!doc.data().familyId) {
                batch.update(doc.ref, { familyId });
                count++;
                if (count % 400 === 0) {
                    await batch.commit();
                    batch = db.batch();
                }
            }
        }
        if (count % 400 !== 0) await batch.commit();
        console.log(`Backfilled ${count} ${name}`);
    }

    await backfillCollection('expenses');
    await backfillCollection('shops');
    await backfillCollection('custom_items');

    console.log('\nDone. Family ID:', familyId);
    console.log('Invite code is stored on families/' + familyId);
}

main().catch((err) => {
    console.error('Error:', err);
    process.exit(1);
});