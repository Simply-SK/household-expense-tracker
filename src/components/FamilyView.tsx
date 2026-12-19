import { useEffect, useState } from 'react';
import { ArrowLeft, Copy, Users } from 'lucide-react';
import { User } from 'firebase/auth';
import {
  addDoc,
  collection,
  doc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  where,
} from 'firebase/firestore';
import { db } from '../firebase.ts';
import { Card } from './ui/index.ts';

interface FamilyIndexEntry {
  familyId: string;
  name: string;
  role: 'owner' | 'admin' | 'member';
  joinedAt?: any;
}

interface FamilyViewProps {
  currentUser: User | null;
  activeFamilyId: string | null;
  families: FamilyIndexEntry[];
  onboarding?: boolean;
  onBack?: () => void;
  onSwitchFamily: (familyId: string) => Promise<void> | void;
  onToast: (message: string, type?: 'success' | 'info' | 'error') => void;
  onLogout?: () => void;
}

interface FamilyRecord {
  name: string;
  inviteCode: string;
  createdBy: string;
  status?: 'active' | 'archived';
}

interface MemberRecord {
  uid: string;
  role: 'owner' | 'admin' | 'member';
  status: 'active' | 'removed';
  displayName?: string;
  email?: string;
}

const randomInviteCode = () =>
  Array.from({ length: 8 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('');

export function FamilyView({
  currentUser,
  activeFamilyId,
  families,
  onboarding = false,
  onBack,
  onSwitchFamily,
  onToast,
  onLogout,
}: FamilyViewProps) {
  const [family, setFamily] = useState<FamilyRecord | null>(null);
  const [members, setMembers] = useState<MemberRecord[]>([]);
  const [createName, setCreateName] = useState('');
  const [joinCode, setJoinCode] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState('');

  useEffect(() => {
    if (!activeFamilyId) {
      setFamily(null);
      setMembers([]);
      return;
    }
    const unsubscribeFamily = onSnapshot(doc(db, 'families', activeFamilyId), (snapshot) => {
      setFamily(snapshot.exists() ? snapshot.data() as FamilyRecord : null);
    });
    const unsubscribeMembers = onSnapshot(collection(db, 'families', activeFamilyId, 'members'), (snapshot) => {
      setMembers(snapshot.docs.map((memberDoc) => ({
        uid: memberDoc.id,
        role: memberDoc.data().role,
        status: memberDoc.data().status,
        displayName: memberDoc.data().displayName,
        email: memberDoc.data().email,
      })));
    });
    return () => {
      unsubscribeFamily();
      unsubscribeMembers();
    };
  }, [activeFamilyId]);

  const displayName = currentUser?.displayName || currentUser?.email?.split('@')[0] || 'Family Member';
  const email = currentUser?.email || '';
  const currentEntry = families.find((entry) => entry.familyId === activeFamilyId);

  const createFamily = async () => {
    if (!currentUser) {
      setFormError('Not signed in');
      onToast('Not signed in', 'error');
      return;
    }
    const name = createName.trim();
    if (!name) {
      setFormError('Enter a family name.');
      return;
    }
    setFormError('');
    setIsSubmitting(true);
    try {
      const inviteCode = randomInviteCode();
      const familyRef = await addDoc(collection(db, 'families'), {
        name,
        inviteCode,
        createdBy: currentUser.uid,
        createdAt: serverTimestamp(),
        status: 'active',
      });
      const joinedAt = serverTimestamp();
      await setDoc(doc(db, 'families', familyRef.id, 'members', currentUser.uid), {
        uid: currentUser.uid,
        familyId: familyRef.id,
        role: 'owner',
        status: 'active',
        displayName,
        email,
        joinedAt,
      });
      await setDoc(doc(db, 'userFamilies', currentUser.uid, 'families', familyRef.id), {
        familyId: familyRef.id,
        name,
        role: 'owner',
        joinedAt,
      });
      await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: familyRef.id }, { merge: true });
      await onSwitchFamily(familyRef.id);
      setCreateName('');
      onToast('Family created.', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not create family.';
      setFormError(message);
      onToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const joinFamily = async () => {
    if (!currentUser) {
      setFormError('Not signed in');
      onToast('Not signed in', 'error');
      return;
    }
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setFormError('Enter an invite code.');
      return;
    }
    setFormError('');
    setIsSubmitting(true);
    try {
      const matches = await getDocs(query(collection(db, 'families'), where('inviteCode', '==', code), limit(1)));
      if (matches.empty) {
        setFormError('Invalid invite code');
        onToast('Invalid invite code', 'error');
        return;
      }
      const familyDoc = matches.docs[0];
      const familyData = familyDoc.data();
      const joinedAt = serverTimestamp();
      await setDoc(doc(db, 'families', familyDoc.id, 'members', currentUser.uid), {
        uid: currentUser.uid,
        familyId: familyDoc.id,
        role: 'member',
        status: 'active',
        displayName,
        email,
        joinedAt,
      });
      await setDoc(doc(db, 'userFamilies', currentUser.uid, 'families', familyDoc.id), {
        familyId: familyDoc.id,
        name: String(familyData.name || 'Family'),
        role: 'member',
        joinedAt,
      });
      await setDoc(doc(db, 'users', currentUser.uid), { activeFamilyId: familyDoc.id }, { merge: true });
      await onSwitchFamily(familyDoc.id);
      setJoinCode('');
      onToast('Joined family.', 'success');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not join family.';
      setFormError(message);
      onToast(message, 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const copyInviteCode = async () => {
    if (!family?.inviteCode) return;
    await navigator.clipboard.writeText(family.inviteCode);
    onToast('Invite code copied.', 'success');
  };

  if (onboarding || families.length === 0) {
    return (
      <main className="min-h-screen bg-slate-50">
        <header className="sticky top-0 z-30 border-b bg-white p-3">
          <h1 className="text-center text-lg font-bold">Family & Household</h1>
          <p className="text-center text-xs text-slate-500">{currentUser?.email || 'Signed in'}</p>
          {onLogout && (
            <button type="button" onClick={onLogout} className="mx-auto mt-1 flex min-h-[44px] items-center text-sm font-semibold text-rose-700">
              Log out
            </button>
          )}
        </header>
        <div className="mx-auto max-w-md space-y-4 p-4">
          <Card className="space-y-3 p-5">
            <h2 className="text-lg font-bold">Create a Family</h2>
            <input className="w-full rounded-xl border p-3" placeholder="Family name" value={createName} onChange={(event) => setCreateName(event.target.value)} />
            {formError && <p className="text-sm text-rose-700" role="alert">{formError}</p>}
            <button disabled={isSubmitting} className="min-h-[44px] w-full rounded-xl bg-slate-900 text-white disabled:opacity-60" onClick={createFamily}>{isSubmitting ? 'Working...' : 'Create Family'}</button>
          </Card>
          <Card className="space-y-3 p-5">
            <h2 className="text-lg font-bold">Join with Invite Code</h2>
            <input className="w-full rounded-xl border p-3 uppercase" placeholder="Invite code" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} />
            <button disabled={isSubmitting} className="min-h-[44px] w-full rounded-xl border disabled:opacity-60" onClick={joinFamily}>{isSubmitting ? 'Working...' : 'Join Family'}</button>
          </Card>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-50 pb-28">
      <header className="sticky top-0 z-30 flex items-center border-b bg-white p-3">
        {onBack && <button type="button" onClick={onBack} className="flex min-h-[44px] min-w-[44px] items-center justify-center"><ArrowLeft /></button>}
        <h1 className="flex-1 text-center text-lg font-bold">Family & Household</h1>
        <div className="w-[44px]" />
      </header>
      <div className="mx-auto max-w-md space-y-4 p-4">
        <Card className="space-y-2 p-4">
          <div className="flex items-center gap-2"><Users className="h-5 w-5" /><h2 className="font-bold">{family?.name || currentEntry?.name || 'Family'}</h2></div>
          <p className="break-all text-xs text-slate-500">Family ID: {activeFamilyId}</p>
          <div className="flex items-center gap-2">
            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs">{family?.inviteCode || '—'}</span>
            <button type="button" onClick={copyInviteCode} className="flex min-h-[44px] items-center gap-1 text-xs font-semibold"><Copy className="h-4 w-4" />Copy</button>
            <span className="ml-auto rounded-full bg-slate-900 px-2 py-1 text-xs text-white">{currentEntry?.role === 'owner' ? 'Owner' : currentEntry?.role === 'admin' ? 'Admin' : 'Member'}</span>
          </div>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-bold">Families</h2>
          {families.map((entry) => (
            <button key={entry.familyId} type="button" onClick={() => onSwitchFamily(entry.familyId)} className="flex min-h-[48px] w-full items-center border-t px-1 text-left">
              <span className="flex-1"><strong>{entry.name}</strong><span className="ml-2 text-xs text-slate-500">{entry.role}</span></span>
              {entry.familyId === activeFamilyId && <span className="rounded-full bg-emerald-100 px-2 py-1 text-xs text-emerald-800">Current</span>}
            </button>
          ))}
        </Card>

        <Card className="space-y-3 p-4">
          <h2 className="font-bold">Create New Family</h2>
          <input className="w-full rounded-xl border p-3" placeholder="Family name" value={createName} onChange={(event) => setCreateName(event.target.value)} />
          {formError && <p className="text-sm text-rose-700" role="alert">{formError}</p>}
          <button disabled={isSubmitting} className="min-h-[44px] w-full rounded-xl border disabled:opacity-60" onClick={createFamily}>{isSubmitting ? 'Working...' : 'Create Family'}</button>
        </Card>

        <Card className="space-y-3 p-4">
          <h2 className="font-bold">Join a Family</h2>
          <input className="w-full rounded-xl border p-3 uppercase" placeholder="Invite code" value={joinCode} onChange={(event) => setJoinCode(event.target.value.toUpperCase())} />
          <button disabled={isSubmitting} className="min-h-[44px] w-full rounded-xl border disabled:opacity-60" onClick={joinFamily}>{isSubmitting ? 'Working...' : 'Join Family'}</button>
        </Card>

        <Card className="space-y-2 p-4">
          <h2 className="font-bold">Members</h2>
          {members.filter((member) => member.status === 'active').map((member) => (
            <div key={member.uid} className="border-t py-2 text-sm">
              <strong>{member.displayName || member.uid}</strong>
              <span className="ml-2 text-xs text-slate-500">{member.role}</span>
              {member.email && <div className="break-all text-xs text-slate-500">{member.email}</div>}
            </div>
          ))}
        </Card>
      </div>
    </main>
  );
}
