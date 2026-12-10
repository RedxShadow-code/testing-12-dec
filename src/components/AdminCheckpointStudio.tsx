import React, { useEffect, useState } from 'react';
import type { User } from 'firebase/auth';
import { adminFetch } from '../lib/adminAuth';
import {
  decryptMystery,
  encryptMystery,
  type EncryptedMystery,
  type FinalVaultPublicConfig,
  type MysteryFormatType,
  type MysteryPayload,
  type ReelFilterPreset,
} from '../lib/crypto';
import { isVerifiedHostFirebaseUser } from '../lib/firebase';
import {
  saveEncryptedCheckpointToFirestore,
  saveHostCheckpointDraftToFirestore,
  saveHostFinalVaultDraftToFirestore,
  savePublicSiteConfigToFirestore,
  type CheckpointActivityRecord,
  type HostCheckpointDraft,
  type HostFinalVaultDraft,
} from '../lib/firestoreStore';
import { saveHostDraftBackup } from '../lib/hostDraftBackup';
import {
  DEFAULT_COUNTDOWN_MODE,
  formatCheckpointPrefix,
  formatCheckpointShortPrefix,
  type CountdownMode,
} from '../lib/countdown';
import { soundEngine } from '../lib/sound';
import {
  CheckpointExperienceBody,
  getFormatMeta,
} from './CheckpointExperienceFormats';
import { DailyMysteryExperience } from './DailyMysteryExperience';
import { GlobalMediaPickerModal } from './GlobalMediaPickerModal';
import { MoltenWaxSeal } from './MoltenWaxSeal';
import type { GlobalMediaAsset, MediaAssetKind } from '../lib/mediaLibrary';

export interface StoredFinalVaultAdmin {
  enabled: boolean;
  unlockMode: 'all-stamps' | 'riddle-code';
  vaultTitle: string;
  vaultRiddlePrompt: string;
  rewardType: 'letter' | 'photo' | 'reel';
  rewardTitle: string;
  rewardBody: string;
  rewardMediaUrl?: string;
  rewardSignoff?: string;
  encryptedReward?: EncryptedMystery | null;
}

interface AdminCheckpointStudioProps {
  authenticated: boolean;
  hasServerAuth?: boolean;
  firebaseUser?: User | null;
  sessionToken: string | null;
  selectedDay: number;
  onSelectDay: (day: number) => void;
  customizedDays: number[];
  unlockedMap: Record<number, MysteryPayload>;
  checkpointActivity?: Record<number, CheckpointActivityRecord>;
  hostDrafts?: Record<number, HostCheckpointDraft>;
  encryptedMysteries?: EncryptedMystery[];
  initialFinalVault: StoredFinalVaultAdmin | null;
  onClearAdminSession: () => void;
  onCheckpointSaved: (
    day: number,
    encrypted: EncryptedMystery,
    draft: HostCheckpointDraft,
    customizedDays?: number[]
  ) => void;
  onResetSingleCard?: (day: number, mode: 'progress' | 'all') => Promise<void>;
  onFinalVaultSaved: (
    finalVault: StoredFinalVaultAdmin,
    finalVaultPublic: FinalVaultPublicConfig | null
  ) => void;
  onShowBanner: (msg: string) => void;
  onPreviewDayOnSite?: () => void;
  countdownMode?: CountdownMode;
  mediaLibrary?: GlobalMediaAsset[];
  inspectFocusSeq?: number;
}

export async function compressCheckpointImage(file: File): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Choose a PNG, JPG, or WebP image.');
  }
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not decode image file.'));
      el.src = objectUrl;
    });
    const maxDim = 640;
    const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Canvas unavailable.');
    ctx.drawImage(img, 0, 0, w, h);
    let dataUrl = canvas.toDataURL('image/jpeg', 0.8);
    if (dataUrl.length > 260_000) {
      dataUrl = canvas.toDataURL('image/jpeg', 0.62);
    }
    if (dataUrl.length > 320_000) {
      throw new Error('Image is too large even after compression.');
    }
    return dataUrl;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function uploadCheckpointVideo(
  file: File,
  sessionToken: string | null
): Promise<{ mediaUrl: string; sizeBytes: number }> {
  const allowedTypes = ['video/mp4', 'video/webm', 'video/quicktime'];
  const extOk = /\.(mp4|webm|mov)$/i.test(file.name);
  if (!allowedTypes.includes(file.type) && !extOk) {
    throw new Error('Upload an MP4, WebM, or MOV video clip.');
  }
  if (file.size > 25 * 1024 * 1024) {
    throw new Error('Video clip must be 25 MB or smaller.');
  }
  const contentType =
    allowedTypes.includes(file.type) ? file.type : 'video/mp4';
  const res = await adminFetch('/api/admin/media', sessionToken, {
    method: 'POST',
    headers: { 'Content-Type': contentType },
    body: file,
  });
  const data = (await res.json()) as {
    mediaUrl?: string;
    sizeBytes?: number;
    error?: string;
  };
  if (!res.ok || !data.mediaUrl) {
    throw new Error(data.error || 'Video upload failed.');
  }
  return { mediaUrl: data.mediaUrl, sizeBytes: data.sizeBytes ?? file.size };
}

const FORMAT_OPTIONS: MysteryFormatType[] = [
  'letter',
  'quiz',
  'reel',
  'photo',
  'line',
  'trailer',
  'voice',
];

export function AdminCheckpointStudio({
  authenticated,
  hasServerAuth = false,
  firebaseUser = null,
  sessionToken,
  selectedDay,
  onSelectDay,
  customizedDays,
  unlockedMap,
  checkpointActivity = {},
  hostDrafts = {},
  encryptedMysteries = [],
  initialFinalVault,
  onClearAdminSession,
  onCheckpointSaved,
  onResetSingleCard,
  onFinalVaultSaved,
  onShowBanner,
  onPreviewDayOnSite,
  countdownMode = DEFAULT_COUNTDOWN_MODE,
  mediaLibrary = [],
  inspectFocusSeq = 0,
}: AdminCheckpointStudioProps) {
  useEffect(() => {
    if (!inspectFocusSeq) return;
    const t = window.setTimeout(() => {
      const formEl = document.querySelector<HTMLElement>(
        '[data-checkpoint-studio-form="true"]'
      );
      formEl?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 90);
    return () => window.clearTimeout(t);
  }, [inspectFocusSeq, selectedDay]);
  const [cpCode, setCpCode] = useState('');
  const [cpType, setCpType] = useState<MysteryFormatType>('letter');
  const [cpTitle, setCpTitle] = useState('');
  const [cpCaption, setCpCaption] = useState('');
  const [cpMediaUrl, setCpMediaUrl] = useState('');
  const [cpUploadBusy, setCpUploadBusy] = useState(false);
  const [cpUploadError, setCpUploadError] = useState('');
  const [cpSaving, setCpSaving] = useState(false);
  const [pickerTarget, setPickerTarget] = useState<{
    target: 'checkpoint' | 'vault';
    kinds: MediaAssetKind[];
  } | null>(null);
  const [hostCardPreviewOpen, setHostCardPreviewOpen] = useState(false);
  const [previewShowWaxSeal, setPreviewShowWaxSeal] = useState(false);
  const [crackingStudioSeal, setCrackingStudioSeal] = useState(false);
  const [previewQuizSolved, setPreviewQuizSolved] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    status: 'idle' | 'ok' | 'missing' | 'mismatch';
    message: string;
  }>({ status: 'idle', message: '' });
  const [singleResetBusy, setSingleResetBusy] = useState(false);
  const [confirmSingleErase, setConfirmSingleErase] = useState(false);

  // Open-When Wax Letter fields
  const [envelopePrompt, setEnvelopePrompt] = useState('');
  const [letterSalutation, setLetterSalutation] = useState('');
  const [letterBody, setLetterBody] = useState('');
  const [letterSignoff, setLetterSignoff] = useState('');
  const [letterPaperTint, setLetterPaperTint] = useState<'cream' | 'blush' | 'linen'>('cream');

  // Custom Quiz / Memory Riddle fields
  const [quizQuestion, setQuizQuestion] = useState('');
  const [quizOptions, setQuizOptions] = useState<string[]>(['', '', '']);
  const [quizCorrectIndex, setQuizCorrectIndex] = useState(0);
  const [quizHint, setQuizHint] = useState('');
  const [quizSuccessNote, setQuizSuccessNote] = useState('');

  // Video / 9:16 Reel fields
  const [videoAspect, setVideoAspect] = useState<'9:16' | '16:9' | 'auto'>('9:16');
  const [reelFilter, setReelFilter] = useState<ReelFilterPreset>('kodak');

  // Connected Journey fields
  const [requireMiniGame, setRequireMiniGame] = useState(false);
  const [miniGamePromptOverride, setMiniGamePromptOverride] = useState('');
  const [stampLabel, setStampLabel] = useState('');
  const [clueFragment, setClueFragment] = useState('');

  // Hour 0 / Day 0 Final Birthday Vault Configurator
  const [vaultEnabled, setVaultEnabled] = useState(
    initialFinalVault?.enabled ?? false
  );
  const [vaultUnlockMode, setVaultUnlockMode] = useState<'all-stamps' | 'riddle-code'>(
    initialFinalVault?.unlockMode ?? 'riddle-code'
  );
  const [vaultTitle, setVaultTitle] = useState(
    initialFinalVault?.vaultTitle ?? `${formatCheckpointPrefix(countdownMode)} 0 · The Birthday Vault`
  );
  const [vaultRiddlePrompt, setVaultRiddlePrompt] = useState(
    initialFinalVault?.vaultRiddlePrompt ??
      'Piece together all 12 road clues to unlock tonight’s final keepsake.'
  );
  const [vaultSecretAnswer, setVaultSecretAnswer] = useState('');
  const [vaultRewardType, setVaultRewardType] = useState<'letter' | 'photo' | 'reel'>(
    initialFinalVault?.rewardType ?? 'letter'
  );
  const [vaultRewardTitle, setVaultRewardTitle] = useState(
    initialFinalVault?.rewardTitle ?? 'Happy Birthday — Table No. 27 Finale'
  );
  const [vaultRewardBody, setVaultRewardBody] = useState(
    initialFinalVault?.rewardBody ?? ''
  );
  const [vaultRewardSignoff, setVaultRewardSignoff] = useState(
    initialFinalVault?.rewardSignoff ?? '— Forever yours'
  );
  const [vaultRewardMediaUrl, setVaultRewardMediaUrl] = useState(
    initialFinalVault?.rewardMediaUrl ?? ''
  );
  const [vaultUploadBusy, setVaultUploadBusy] = useState(false);
  const [vaultSaving, setVaultSaving] = useState(false);

  useEffect(() => {
    if (!initialFinalVault) return;
    setVaultEnabled(initialFinalVault.enabled);
    setVaultUnlockMode(initialFinalVault.unlockMode);
    setVaultTitle(initialFinalVault.vaultTitle);
    setVaultRiddlePrompt(initialFinalVault.vaultRiddlePrompt);
    setVaultRewardType(initialFinalVault.rewardType);
    setVaultRewardTitle(initialFinalVault.rewardTitle);
    setVaultRewardBody(initialFinalVault.rewardBody);
    setVaultRewardSignoff(initialFinalVault.rewardSignoff ?? '');
    setVaultRewardMediaUrl(initialFinalVault.rewardMediaUrl ?? '');
  }, [initialFinalVault]);

  // Pre-fill editor from Host Cloud/Server draft (or locally unlocked payload)
  useEffect(() => {
    setVerifyResult({ status: 'idle', message: '' });
    setConfirmSingleErase(false);
    setPreviewQuizSolved(false);
    setPreviewShowWaxSeal(false);
    const existingDraft = hostDrafts[selectedDay];
    const existing = existingDraft ?? unlockedMap[selectedDay];
    setCpCode(existingDraft?.unlockCode ?? '');
    if (!existing) {
      setCpTitle('');
      setCpCaption('');
      setCpMediaUrl('');
      setEnvelopePrompt('');
      setLetterSalutation('');
      setLetterBody('');
      setLetterSignoff('');
      setLetterPaperTint('cream');
      setQuizQuestion('');
      setQuizOptions(['', '', '']);
      setQuizCorrectIndex(0);
      setQuizHint('');
      setQuizSuccessNote('');
      setVideoAspect('9:16');
      setReelFilter('kodak');
      setRequireMiniGame(false);
      setMiniGamePromptOverride('');
      setStampLabel('');
      setClueFragment('');
      return;
    }
    setCpType(existing.type);
    setCpTitle(existing.title);
    setCpCaption(existing.caption);
    setCpMediaUrl(existing.mediaUrl ?? '');
    setEnvelopePrompt(existing.envelopePrompt ?? '');
    setLetterSalutation(existing.letterSalutation ?? '');
    setLetterBody(existing.letterBody ?? '');
    setLetterSignoff(existing.letterSignoff ?? '');
    setLetterPaperTint(existing.letterPaperTint ?? 'cream');
    setQuizQuestion(existing.quizQuestion ?? '');
    setQuizOptions(
      Array.isArray(existing.quizOptions) && existing.quizOptions.length >= 2
        ? existing.quizOptions
        : ['', '', '']
    );
    setQuizCorrectIndex(existing.quizCorrectIndex ?? 0);
    setQuizHint(existing.quizHint ?? '');
    setQuizSuccessNote(existing.quizSuccessNote ?? '');
    setVideoAspect(existing.videoAspect ?? '9:16');
    setReelFilter(existing.reelFilter ?? 'kodak');
    setRequireMiniGame(Boolean(existing.requireMiniGame));
    setMiniGamePromptOverride(existing.miniGamePromptOverride ?? '');
    setStampLabel(existing.stampLabel ?? '');
    setClueFragment(existing.clueFragment ?? '');
  }, [selectedDay, hostDrafts, unlockedMap]);

  const buildLivePreviewPayload = (): MysteryPayload => {
    const savedDraft = hostDrafts[selectedDay];
    const cleanedOptions = quizOptions.map((o) => o.trim()).filter(Boolean);
    const effectiveOptions =
      cleanedOptions.length >= 2
        ? cleanedOptions
        : savedDraft?.quizOptions ?? ['Option A', 'Option B'];
    const safeQuizIndex = Math.min(
      Math.max(0, quizCorrectIndex),
      Math.max(0, effectiveOptions.length - 1)
    );
    return {
      day: selectedDay,
      type: cpType,
      label: `${formatCheckpointPrefix(countdownMode)} ${selectedDay}`,
      title:
        cpTitle.trim() || savedDraft?.title || `Checkpoint ${selectedDay}`,
      caption:
        cpCaption.trim() ||
        savedDraft?.caption ||
        (cpType === 'letter'
          ? (letterBody.trim() || savedDraft?.letterBody || '').slice(0, 140)
          : cpType === 'quiz'
          ? quizSuccessNote.trim() || 'Unlocked memory riddle.'
          : `Unlocked memory for checkpoint ${selectedDay}.`),
      ...(cpMediaUrl.trim() ? { mediaUrl: cpMediaUrl.trim() } : {}),
      ...(cpType === 'letter'
        ? {
            envelopePrompt:
              envelopePrompt.trim() || `Open When · ${formatCheckpointPrefix(countdownMode)} ${selectedDay}`,
            letterSalutation: letterSalutation.trim() || 'Dearest,',
            letterBody:
              letterBody.trim() ||
              cpCaption.trim() ||
              savedDraft?.letterBody ||
              'Write your Open-When letter above to see it type out here.',
            letterSignoff: letterSignoff.trim() || '— Always, Table No. 27',
            letterPaperTint,
          }
        : {}),
      ...(cpType === 'quiz'
        ? {
            quizQuestion:
              quizQuestion.trim() ||
              savedDraft?.quizQuestion ||
              'Your memory question appears here…',
            quizOptions: effectiveOptions,
            quizCorrectIndex: safeQuizIndex,
            ...(quizHint.trim() ? { quizHint: quizHint.trim() } : {}),
            ...(quizSuccessNote.trim()
              ? { quizSuccessNote: quizSuccessNote.trim() }
              : {}),
          }
        : {}),
      ...(cpType === 'reel'
        ? {
            videoAspect,
            reelFilter,
          }
        : {}),
      ...(requireMiniGame ? { requireMiniGame: true } : {}),
      ...(miniGamePromptOverride.trim()
        ? { miniGamePromptOverride: miniGamePromptOverride.trim() }
        : {}),
      ...(stampLabel.trim() ? { stampLabel: stampLabel.trim() } : {}),
      ...(clueFragment.trim() ? { clueFragment: clueFragment.trim() } : {}),
    };
  };

  const handleVerifyStoredSave = async () => {
    const encrypted = encryptedMysteries.find((m) => m.day === selectedDay);
    const savedDraft = hostDrafts[selectedDay];
    const codeToTest = (cpCode.trim() || savedDraft?.unlockCode || '').trim();
    if (!encrypted) {
      setVerifyResult({
        status: 'missing',
        message: `No encrypted surprise is saved in the database for ${formatCheckpointPrefix(countdownMode)} ${selectedDay} yet. Enter your code & content and click Save below.`,
      });
      return;
    }
    if (!codeToTest) {
      setVerifyResult({
        status: 'mismatch',
        message: `${formatCheckpointPrefix(countdownMode)} ${selectedDay} has an encrypted record saved, but enter the code in the field above to test unlocking it.`,
      });
      return;
    }
    const decrypted = await decryptMystery(codeToTest, encrypted);
    if (!decrypted) {
      soundEngine.playLockRattle();
      setVerifyResult({
        status: 'mismatch',
        message: `The code "${codeToTest.toUpperCase()}" did NOT match the encrypted data saved for ${formatCheckpointPrefix(countdownMode)} ${selectedDay}. Click Save below to re-seal with this code.`,
      });
      return;
    }
    soundEngine.playUnlockChime();
    setVerifyResult({
      status: 'ok',
      message: `Verified! ${formatCheckpointPrefix(countdownMode)} ${selectedDay} is safely stored & decrypts cleanly with "${codeToTest.toUpperCase()}" (${getFormatMeta(decrypted.type).label}: "${decrypted.title}").`,
    });
  };

  const handleSingleCardResetClick = async (mode: 'progress' | 'all') => {
    if (!onResetSingleCard || singleResetBusy) return;
    setSingleResetBusy(true);
    try {
      await onResetSingleCard(selectedDay, mode);
      setConfirmSingleErase(false);
      setVerifyResult({ status: 'idle', message: '' });
      if (mode === 'all') {
        setHostCardPreviewOpen(false);
      }
    } finally {
      setSingleResetBusy(false);
    }
  };

  const handleSaveCheckpoint = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || cpSaving) return;
    if (!cpCode.trim()) {
      onShowBanner(`Enter the unlock code for ${formatCheckpointPrefix(countdownMode)} ${selectedDay}`);
      return;
    }

    const cleanedOptions = quizOptions.map((o) => o.trim()).filter(Boolean);
    if (cpType === 'quiz' && (!quizQuestion.trim() || cleanedOptions.length < 2)) {
      onShowBanner('Enter a quiz question and at least 2 answer choices.');
      return;
    }
    if (cpType === 'letter' && !letterBody.trim() && !cpCaption.trim()) {
      onShowBanner('Write your Open-When letter message before saving.');
      return;
    }

    setCpSaving(true);
    try {
      const safeQuizIndex = Math.min(
        Math.max(0, quizCorrectIndex),
        Math.max(0, cleanedOptions.length - 1)
      );

      const payload: MysteryPayload = {
        day: selectedDay,
        type: cpType,
        label: `${formatCheckpointPrefix(countdownMode)} ${selectedDay}`,
        title: cpTitle.trim() || `Checkpoint ${selectedDay}`,
        caption:
          cpCaption.trim() ||
          (cpType === 'letter'
            ? letterBody.trim().slice(0, 140)
            : cpType === 'quiz'
            ? quizSuccessNote.trim() || 'Unlocked memory riddle.'
            : `Unlocked memory for checkpoint ${selectedDay}.`),
        ...(cpMediaUrl.trim() ? { mediaUrl: cpMediaUrl.trim() } : {}),
        ...(cpType === 'letter'
          ? {
              envelopePrompt: envelopePrompt.trim() || `Open When · ${formatCheckpointPrefix(countdownMode)} ${selectedDay}`,
              letterSalutation: letterSalutation.trim() || 'Dearest,',
              letterBody: letterBody.trim() || cpCaption.trim(),
              letterSignoff: letterSignoff.trim() || '— Always, Table No. 27',
              letterPaperTint,
            }
          : {}),
        ...(cpType === 'quiz'
          ? {
              quizQuestion: quizQuestion.trim(),
              quizOptions: cleanedOptions,
              quizCorrectIndex: safeQuizIndex,
              ...(quizHint.trim() ? { quizHint: quizHint.trim() } : {}),
              ...(quizSuccessNote.trim()
                ? { quizSuccessNote: quizSuccessNote.trim() }
                : {}),
            }
          : {}),
        ...(cpType === 'reel'
          ? {
              videoAspect,
              reelFilter,
            }
          : {}),
        ...(requireMiniGame ? { requireMiniGame: true } : {}),
        ...(miniGamePromptOverride.trim()
          ? { miniGamePromptOverride: miniGamePromptOverride.trim() }
          : {}),
        ...(stampLabel.trim() ? { stampLabel: stampLabel.trim() } : {}),
        ...(clueFragment.trim() ? { clueFragment: clueFragment.trim() } : {}),
      };

      const encrypted = await encryptMystery(cpCode, payload);
      const draft: HostCheckpointDraft = {
        ...payload,
        draftKind: 'checkpoint',
        mode: 'code',
        unlockCode: cpCode.trim(),
        updatedAt: Date.now(),
      };

      const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);
      let savedToCloud = false;
      let savedToServer = false;
      let nextCustomDays: number[] | undefined;

      if (cloudReady) {
        await saveEncryptedCheckpointToFirestore(firebaseUser, selectedDay, encrypted);
        await saveHostCheckpointDraftToFirestore(firebaseUser, draft);
        if (selectedDay === 12) {
          const showcaseSync: HostCheckpointDraft = {
            ...draft,
            draftKind: 'day12',
          };
          await Promise.all([
            saveHostCheckpointDraftToFirestore(firebaseUser, showcaseSync),
            savePublicSiteConfigToFirestore(firebaseUser, {
              day12Mode: 'code',
              day12Public: null,
            }),
          ]);
        }
        savedToCloud = true;
      }

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch(
          `/api/admin/checkpoints/${selectedDay}`,
          sessionToken,
          {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ encrypted, draft }),
          }
        );

        const data = (await res.json()) as {
          customizedDays?: number[];
          error?: string;
        };
        if (res.ok) {
          savedToServer = true;
          nextCustomDays = data.customizedDays;
        } else if (!savedToCloud) {
          if (res.status === 401) onClearAdminSession();
          onShowBanner(data.error || 'Could not save checkpoint.');
          return;
        }
      }

      if (!savedToCloud && !savedToServer) {
        onShowBanner('Sign in with your Host Google account or passcode first.');
        return;
      }

      saveHostDraftBackup({
        byDay: { [selectedDay]: draft },
        ...(selectedDay === 12
          ? { day12Showcase: { ...draft, draftKind: 'day12' } }
          : {}),
      });

      soundEngine.playUnlockChime();
      onCheckpointSaved(selectedDay, encrypted, draft, nextCustomDays);
      onShowBanner(
        savedToCloud
          ? `Saved ${getFormatMeta(cpType).label} & code for ${formatCheckpointPrefix(countdownMode)} ${selectedDay} to Cloud Database!`
          : `Saved ${getFormatMeta(cpType).label} & code for ${formatCheckpointPrefix(countdownMode)} ${selectedDay} locally — connect Host Gmail above to persist to Cloud DB!`
      );
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : 'Failed to encrypt and save checkpoint.'
      );
    } finally {
      setCpSaving(false);
    }
  };

  const handleSaveFinalVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authenticated || vaultSaving) return;
    if (
      vaultEnabled &&
      vaultUnlockMode === 'riddle-code' &&
      !vaultSecretAnswer.trim() &&
      !initialFinalVault?.encryptedReward
    ) {
      onShowBanner(`Enter a Final Secret Riddle Answer to seal the ${formatCheckpointPrefix(countdownMode)} 0 Vault.`);
      return;
    }

    setVaultSaving(true);
    try {
      let encryptedReward: EncryptedMystery | undefined;
      if (vaultEnabled && vaultUnlockMode === 'riddle-code' && vaultSecretAnswer.trim()) {
        const rewardAsPayload: MysteryPayload = {
          day: 0,
          type: vaultRewardType,
          label: `${formatCheckpointPrefix(countdownMode)} 0`,
          title: vaultRewardTitle.trim() || 'Happy Birthday Finale',
          caption: vaultRewardBody.trim() || 'Every clue led to tonight.',
          letterBody: vaultRewardBody.trim() || 'Every clue led to tonight.',
          ...(vaultRewardSignoff.trim()
            ? { letterSignoff: vaultRewardSignoff.trim() }
            : {}),
          ...(vaultRewardMediaUrl.trim()
            ? { mediaUrl: vaultRewardMediaUrl.trim() }
            : {}),
        };
        encryptedReward = await encryptMystery(vaultSecretAnswer, rewardAsPayload);
      }

      const nextVault: StoredFinalVaultAdmin = {
        enabled: vaultEnabled,
        unlockMode: vaultUnlockMode,
        vaultTitle: vaultTitle.trim() || `${formatCheckpointPrefix(countdownMode)} 0 · The Birthday Vault`,
        vaultRiddlePrompt:
          vaultRiddlePrompt.trim() ||
          'Piece together all 12 road clues to unlock tonight’s final keepsake.',
        rewardType: vaultRewardType,
        rewardTitle:
          vaultRewardTitle.trim() || 'Happy Birthday — Table No. 27 Finale',
        rewardBody:
          vaultRewardBody.trim() ||
          (countdownMode === '12-hour'
            ? 'You solved all twelve hours on the road. Your final gift awaits tonight.'
            : 'You solved all twelve nights on the road. Your final gift awaits tonight.'),
        ...(vaultRewardMediaUrl.trim()
          ? { rewardMediaUrl: vaultRewardMediaUrl.trim() }
          : {}),
        ...(vaultRewardSignoff.trim()
          ? { rewardSignoff: vaultRewardSignoff.trim() }
          : {}),
        encryptedReward:
          encryptedReward ?? initialFinalVault?.encryptedReward ?? null,
      };

      const nextPublic: FinalVaultPublicConfig | null = nextVault.enabled
        ? {
            enabled: true,
            unlockMode: nextVault.unlockMode,
            vaultTitle: nextVault.vaultTitle,
            vaultRiddlePrompt: nextVault.vaultRiddlePrompt,
            encryptedReward:
              nextVault.unlockMode === 'riddle-code'
                ? nextVault.encryptedReward ?? null
                : null,
            directReward:
              nextVault.unlockMode === 'all-stamps'
                ? {
                    rewardType: nextVault.rewardType,
                    title: nextVault.rewardTitle,
                    body: nextVault.rewardBody,
                    ...(nextVault.rewardMediaUrl
                      ? { mediaUrl: nextVault.rewardMediaUrl }
                      : {}),
                    ...(nextVault.rewardSignoff
                      ? { signoff: nextVault.rewardSignoff }
                      : {}),
                  }
                : null,
          }
        : null;

      const cloudReady = isVerifiedHostFirebaseUser(firebaseUser);
      let savedToCloud = false;
      let savedToServer = false;
      let serverVault: StoredFinalVaultAdmin = nextVault;
      let serverPublic: FinalVaultPublicConfig | null = nextPublic;

      if (cloudReady) {
        const vaultDraft: HostFinalVaultDraft = {
          ...nextVault,
          ...(vaultSecretAnswer.trim()
            ? { unlockCode: vaultSecretAnswer.trim() }
            : {}),
        };
        await savePublicSiteConfigToFirestore(firebaseUser, {
          finalVaultPublic: nextPublic,
        });
        await saveHostFinalVaultDraftToFirestore(firebaseUser, vaultDraft);
        savedToCloud = true;
      }

      if (hasServerAuth || !cloudReady) {
        const res = await adminFetch('/api/admin/final-vault', sessionToken, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            enabled: vaultEnabled,
            unlockMode: vaultUnlockMode,
            vaultTitle,
            vaultRiddlePrompt,
            rewardType: vaultRewardType,
            rewardTitle: vaultRewardTitle,
            rewardBody: vaultRewardBody,
            rewardMediaUrl: vaultRewardMediaUrl,
            rewardSignoff: vaultRewardSignoff,
            ...(encryptedReward ? { encryptedReward } : {}),
          }),
        });
        const data = (await res.json()) as {
          finalVault?: StoredFinalVaultAdmin;
          finalVaultPublic?: FinalVaultPublicConfig | null;
          error?: string;
        };
        if (res.ok && data.finalVault) {
          savedToServer = true;
          serverVault = data.finalVault;
          serverPublic = data.finalVaultPublic ?? nextPublic;
        } else if (!savedToCloud) {
          if (res.status === 401) onClearAdminSession();
          onShowBanner(data.error || `Could not save ${formatCheckpointPrefix(countdownMode)} 0 Final Vault.`);
          return;
        }
      }

      if (!savedToCloud && !savedToServer) {
        onShowBanner('Sign in with your Host Google account or passcode first.');
        return;
      }

      const vaultBackupDraft: HostFinalVaultDraft = {
        ...nextVault,
        ...(vaultSecretAnswer.trim()
          ? { unlockCode: vaultSecretAnswer.trim() }
          : {}),
      };
      saveHostDraftBackup({ finalVault: vaultBackupDraft });

      soundEngine.playUnlockChime();
      setVaultSecretAnswer('');
      onFinalVaultSaved(serverVault, serverPublic);
      onShowBanner(
        savedToCloud
          ? `Saved ${formatCheckpointPrefix(countdownMode)} 0 Final Birthday Vault to Cloud Database!`
          : `Saved ${formatCheckpointPrefix(countdownMode)} 0 Final Birthday Vault settings!`
      );
    } catch (err) {
      onShowBanner(
        err instanceof Error ? err.message : `Failed to save ${formatCheckpointPrefix(countdownMode)} 0 Final Vault.`
      );
    } finally {
      setVaultSaving(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* 12-Checkpoint Selector Strip */}
      <div>
        <span className="font-type text-[11px] font-bold uppercase tracking-wider text-[#525252] block mb-2">
          Select Checkpoint ({countdownMode === '12-hour' ? 'Hour 12 → Hour 1' : 'Day 12 → Day 1'})
        </span>
        <div className="grid grid-cols-4 sm:grid-cols-6 gap-2">
          {[12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2, 1].map((d) => {
            const isCustom = customizedDays.includes(d);
            const isDone = Boolean(unlockedMap[d]);
            const act = checkpointActivity[d];
            const isSeen = Boolean(act?.seenByVisitor);
            return (
              <button
                key={d}
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  onSelectDay(d);
                }}
                className={`p-2 border-2 border-[#0a0a0a] font-type text-xs font-bold cursor-pointer flex flex-col items-center justify-center ${
                  selectedDay === d
                    ? 'bg-[#dc2626] text-white shadow-[2px_3px_0_#0a0a0a]'
                    : isSeen
                    ? 'bg-[#dcfce7] text-[#0a0a0a]'
                    : isCustom
                    ? 'bg-[#fef08a] text-[#0a0a0a]'
                    : 'bg-[#fffefa] text-[#0a0a0a]'
                }`}
              >
                <span>{formatCheckpointPrefix(countdownMode)} {d}</span>
                <span className="text-[9px] font-normal opacity-85">
                  {isCustom ? 'Sealed' : 'Unset'}
                  {isSeen ? ' · Seen' : act?.unlockedByCode || isDone ? ' · Code✓' : ''}
                </span>
              </button>
            );
          })}
        </div>
        <p className="font-type text-[10px] text-[#525252] mt-2">
          {customizedDays.length} / 12 checkpoints have custom encrypted codes configured.
        </p>
      </div>

      {/* Multi-Format Checkpoint Builder */}
      <form
        data-checkpoint-studio-form="true"
        onSubmit={handleSaveCheckpoint}
        className={`bg-[#f5f3ed] p-4 space-y-3.5 ${
          inspectFocusSeq > 0
            ? 'border-2 border-[#0a0a0a] ring-4 ring-[#facc15] shadow-[0_0_0_4px_#0a0a0a]'
            : 'border-2 border-[#0a0a0a]'
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-hand font-bold text-3xl leading-none m-0">
            Craft Surprise for {formatCheckpointPrefix(countdownMode)} {selectedDay}
          </h3>
          <span className="font-type text-[10px] uppercase tracking-widest bg-[#0a0a0a] text-[#facc15] px-2 py-0.5">
            {isVerifiedHostFirebaseUser(firebaseUser)
              ? 'Cloud DB + AES-GCM'
              : 'AES-GCM Encrypted'}
          </span>
        </div>

        {(hostDrafts[selectedDay] || checkpointActivity[selectedDay]) && (
          <div className="bg-[#fefce8] border border-[#0a0a0a] px-3 py-2 flex flex-wrap items-center justify-between gap-2 font-type text-[11px]">
            {hostDrafts[selectedDay] ? (
              <div>
                <span className="font-bold text-[#166534]">
                  ✓ Saved for {formatCheckpointPrefix(countdownMode)} {selectedDay}:
                </span>{' '}
                <b>{hostDrafts[selectedDay].title || `${formatCheckpointPrefix(countdownMode)} ${selectedDay}`}</b> (
                {getFormatMeta(hostDrafts[selectedDay].type).shortTag})
                {hostDrafts[selectedDay].unlockCode && (
                  <>
                    {' · '}Code:{' '}
                    <code className="bg-white border border-[#0a0a0a]/40 px-1.5 py-0.5 font-bold">
                      {hostDrafts[selectedDay].unlockCode}
                    </code>
                  </>
                )}
              </div>
            ) : (
              <span className="text-[#525252]">
                {formatCheckpointPrefix(countdownMode)} {selectedDay} Activity
              </span>
            )}
            {(() => {
              const act = checkpointActivity[selectedDay];
              if (act?.seenByVisitor) {
                return (
                  <span className="bg-[#dcfce7] border border-[#166534] text-[#14532d] px-2 py-0.5 text-[10px] font-bold">
                    ● Seen by Visitor ({act.viewCount} {act.viewCount === 1 ? 'view' : 'views'})
                  </span>
                );
              }
              if (act?.unlockedByCode || unlockedMap[selectedDay]) {
                return (
                  <span className="bg-[#e0f2fe] border border-[#0369a1] text-[#0c4a6e] px-2 py-0.5 text-[10px] font-bold">
                    ◐ Code Unlocked · Seal Uncracked
                  </span>
                );
              }
              return null;
            })()}
          </div>
        )}

        {/* Host Tools: No-Code Card Preview, Encrypted Save Verification & Per-Card Reset */}
        <div className="bg-white border-2 border-[#0a0a0a] p-2.5 space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                soundEngine.playPaperTap();
                setHostCardPreviewOpen((v) => !v);
              }}
              className={`border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase px-2.5 py-1.5 cursor-pointer ${
                hostCardPreviewOpen
                  ? 'bg-[#0a0a0a] text-[#facc15]'
                  : 'bg-[#fef08a] hover:bg-[#facc15] text-[#0a0a0a]'
              }`}
            >
              {hostCardPreviewOpen
                ? `✕ Hide ${formatCheckpointPrefix(countdownMode)} ${selectedDay} Card Preview`
                : `👁 Preview ${formatCheckpointPrefix(countdownMode)} ${selectedDay} Card (No Code)`}
            </button>

            <button
              type="button"
              onClick={() => {
                void handleVerifyStoredSave();
              }}
              className="bg-[#fffefa] hover:bg-[#fefce8] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
            >
              ✓ Verify Stored Save
            </button>

            {onResetSingleCard && (
              <>
                <button
                  type="button"
                  disabled={singleResetBusy}
                  onClick={() => handleSingleCardResetClick('progress')}
                  title="Clear visitor unlock for this single door while keeping your saved code and content"
                  className="bg-[#f5f3ed] hover:bg-[#fef08a] text-[#0a0a0a] border-2 border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase px-2.5 py-1.5 cursor-pointer disabled:opacity-50"
                >
                  {singleResetBusy
                    ? 'Resetting…'
                    : `↻ Re-lock ${formatCheckpointPrefix(countdownMode)} ${selectedDay} (Keep Code)`}
                </button>

                {!confirmSingleErase ? (
                  <button
                    type="button"
                    disabled={singleResetBusy}
                    onClick={() => setConfirmSingleErase(true)}
                    className="bg-[#fef2f2] hover:bg-[#fee2e2] text-[#991b1b] border-2 border-[#991b1b] font-type text-[10.5px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                  >
                    Erase {formatCheckpointPrefix(countdownMode)} {selectedDay}
                  </button>
                ) : (
                  <span className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={singleResetBusy}
                      onClick={() => handleSingleCardResetClick('all')}
                      className="bg-[#dc2626] text-white border-2 border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2 py-1.5 cursor-pointer"
                    >
                      Confirm Erase {formatCheckpointPrefix(countdownMode)} {selectedDay}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmSingleErase(false)}
                      className="bg-white text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10px] px-2 py-1.5 cursor-pointer"
                    >
                      Cancel
                    </button>
                  </span>
                )}
              </>
            )}
          </div>

          {verifyResult.status !== 'idle' && (
            <div
              className={`border px-2.5 py-2 font-type text-[11px] ${
                verifyResult.status === 'ok'
                  ? 'bg-[#dcfce7] border-[#166534] text-[#14532d]'
                  : verifyResult.status === 'missing'
                  ? 'bg-[#fefce8] border-[#a16207] text-[#713f12]'
                  : 'bg-[#fef2f2] border-[#991b1b] text-[#7f1d1d]'
              }`}
            >
              {verifyResult.message}
            </div>
          )}

          {hostCardPreviewOpen && (() => {
            const previewPayload = buildLivePreviewPayload();
            return (
              <div className="bg-[#fffefa] border-2 border-[#0a0a0a] p-4 shadow-[4px_5px_0_#0a0a0a] space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-dashed border-[#0a0a0a]/30 pb-2">
                  <span className="font-type text-[10px] font-bold uppercase tracking-[0.14em] text-[#991b1b]">
                    ✦ Host View (No Code) · {formatCheckpointPrefix(countdownMode)} {selectedDay} Preview (Does Not Unlock For Visitors)
                  </span>
                  <button
                    type="button"
                    onClick={() => setPreviewShowWaxSeal((v) => !v)}
                    className="bg-[#f5f3ed] hover:bg-[#fef08a] border border-[#0a0a0a] font-type text-[9.5px] font-bold uppercase px-2 py-1 cursor-pointer"
                  >
                    {previewShowWaxSeal ? 'Show Opened Card →' : 'Preview Wax Envelope'}
                  </button>
                </div>

                {previewShowWaxSeal ? (
                  <div className="bg-[#f7f1e1] border-2 border-[#0a0a0a] p-5 text-center space-y-2">
                    <span className="inline-block border border-[#991b1b] text-[#991b1b] font-type font-bold text-[10px] uppercase tracking-[0.18em] px-2 py-0.5">
                      Wax-Sealed Mystery · {formatCheckpointPrefix(countdownMode)} {selectedDay}
                    </span>
                    <div className="flex justify-center py-2">
                      <MoltenWaxSeal
                        text={`${formatCheckpointShortPrefix(countdownMode)}${selectedDay}`}
                        subText={crackingStudioSeal ? 'CRACK' : 'BREAK'}
                        variant="crimson"
                        size="lg"
                        pouring={!crackingStudioSeal}
                        cracking={crackingStudioSeal}
                        interactive
                        onClick={() => {
                          if (crackingStudioSeal) return;
                          soundEngine.playWaxCrack(selectedDay);
                          setCrackingStudioSeal(true);
                          window.setTimeout(() => {
                            setCrackingStudioSeal(false);
                            setPreviewShowWaxSeal(false);
                          }, 540);
                        }}
                      />
                    </div>
                    <p className="font-type text-[10.5px] text-[#525252] m-0">
                      {crackingStudioSeal
                        ? 'Breaking the wax seal…'
                        : 'Click the wax seal to preview opening the card.'}
                    </p>
                  </div>
                ) : (
                  <div className="max-w-md mx-auto text-center">
                    <CheckpointExperienceBody
                      payload={previewPayload}
                      quizSolved={previewQuizSolved}
                      onQuizSolved={() => setPreviewQuizSolved(true)}
                    />
                    <DailyMysteryExperience
                      day={selectedDay}
                      customPrompt={previewPayload.miniGamePromptOverride}
                      completed={false}
                      onComplete={() => {}}
                    />
                  </div>
                )}
              </div>
            );
          })()}
        </div>

        {/* Visual Format Picker */}
        <div>
          <span className="font-type text-[10.5px] font-bold uppercase tracking-wider text-[#525252] block mb-1.5">
            1. Choose Today’s Special Format
          </span>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {FORMAT_OPTIONS.map((fmtType) => {
              const meta = getFormatMeta(fmtType);
              const active = cpType === fmtType;
              return (
                <button
                  key={fmtType}
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setCpType(fmtType);
                  }}
                  className={`p-2 border-2 text-left cursor-pointer transition-colors ${
                    active
                      ? 'bg-[#0a0a0a] text-[#facc15] border-[#0a0a0a] shadow-[2px_3px_0_#dc2626]'
                      : 'bg-white text-[#0a0a0a] border-[#0a0a0a]/60 hover:bg-[#fefce8]'
                  }`}
                >
                  <span className="block font-type text-xs font-bold">
                    {meta.icon} {meta.shortTag}
                  </span>
                  <span className="block font-type text-[9px] opacity-80 truncate">
                    {meta.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Unlock Code & Title */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block font-type text-xs font-bold">
            {formatCheckpointPrefix(countdownMode)} {selectedDay} Unlock Code *
            <input
              type="text"
              value={cpCode}
              onChange={(e) => setCpCode(e.target.value)}
              placeholder="e.g. CHAMBERS27"
              required
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2 uppercase tracking-wider"
            />
          </label>
          <label className="block font-type text-xs font-bold">
            Headline Title
            <input
              type="text"
              value={cpTitle}
              onChange={(e) => setCpTitle(e.target.value)}
              placeholder={`${formatCheckpointPrefix(countdownMode)} ${selectedDay} · Our Special Moment`}
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
            />
          </label>
        </div>

        {/* FORMAT: OPEN-WHEN WAX LETTER */}
        {cpType === 'letter' && (
          <div className="bg-[#fffefa] border-2 border-dashed border-[#991b1b] p-3 space-y-3">
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              ✉ Open-When Wax Letter with Live Typewriter Reveal
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              <label className="sm:col-span-2 block font-type text-xs font-bold">
                Envelope Prompt (“Open When…”)
                <input
                  type="text"
                  value={envelopePrompt}
                  onChange={(e) => setEnvelopePrompt(e.target.value)}
                  placeholder="Open When You Need a Reminder of How You Shine"
                  maxLength={120}
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
              <label className="block font-type text-xs font-bold">
                Stationery Tint
                <select
                  value={letterPaperTint}
                  onChange={(e) =>
                    setLetterPaperTint(
                      e.target.value as 'cream' | 'blush' | 'linen'
                    )
                  }
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2 py-1.5"
                >
                  <option value="cream">Warm Cream</option>
                  <option value="blush">Rose Blush</option>
                  <option value="linen">Vintage Linen</option>
                </select>
              </label>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block font-type text-xs font-bold">
                Salutation
                <input
                  type="text"
                  value={letterSalutation}
                  onChange={(e) => setLetterSalutation(e.target.value)}
                  placeholder="Dearest,"
                  maxLength={100}
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
              <label className="block font-type text-xs font-bold">
                Handwritten Sign-Off
                <input
                  type="text"
                  value={letterSignoff}
                  onChange={(e) => setLetterSignoff(e.target.value)}
                  placeholder="— Always yours, Table No. 27"
                  maxLength={100}
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
            </div>
            <label className="block font-type text-xs font-bold">
              Full Letter Message (types out character-by-character) *
              <textarea
                rows={4}
                value={letterBody}
                onChange={(e) => setLetterBody(e.target.value)}
                placeholder="Write a heartfelt note, a favorite memory, or something you’ve been saving to say..."
                maxLength={6000}
                className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-2"
              />
            </label>
          </div>
        )}

        {/* FORMAT: CUSTOM QUIZ / MEMORY RIDDLE */}
        {cpType === 'quiz' && (
          <div className="bg-[#fefce8] border-2 border-[#0a0a0a] p-3 space-y-3">
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
              ✦ Personal Memory Quiz / Riddle
            </span>
            <label className="block font-type text-xs font-bold">
              Question or Riddle *
              <input
                type="text"
                value={quizQuestion}
                onChange={(e) => setQuizQuestion(e.target.value)}
                placeholder="e.g. Which song was playing when we caught the late train?"
                maxLength={240}
                className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
              />
            </label>
            <div className="space-y-1.5">
              <span className="block font-type text-xs font-bold">
                Answer Choices (mark the correct answer)
              </span>
              {quizOptions.map((opt, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="radio"
                    name={`cp-quiz-correct-${selectedDay}`}
                    checked={quizCorrectIndex === idx}
                    onChange={() => setQuizCorrectIndex(idx)}
                    aria-label={`Mark choice ${idx + 1} as correct`}
                    className="w-4 h-4 accent-[#dc2626] cursor-pointer"
                  />
                  <input
                    type="text"
                    value={opt}
                    onChange={(e) => {
                      const next = [...quizOptions];
                      next[idx] = e.target.value;
                      setQuizOptions(next);
                    }}
                    placeholder={`Choice ${String.fromCharCode(65 + idx)}`}
                    maxLength={120}
                    className="flex-1 bg-white border border-[#0a0a0a] px-2.5 py-1 font-type text-xs"
                  />
                  {quizOptions.length > 2 && (
                    <button
                      type="button"
                      onClick={() => {
                        const next = quizOptions.filter((_, i) => i !== idx);
                        setQuizOptions(next);
                        if (quizCorrectIndex >= next.length) {
                          setQuizCorrectIndex(Math.max(0, next.length - 1));
                        }
                      }}
                      className="text-xs font-type font-bold text-[#991b1b] px-1.5 py-1 border border-[#0a0a0a]/40 bg-white cursor-pointer"
                    >
                      ✕
                    </button>
                  )}
                </div>
              ))}
              {quizOptions.length < 4 && (
                <button
                  type="button"
                  onClick={() => setQuizOptions([...quizOptions, ''])}
                  className="font-type text-[10px] font-bold uppercase bg-white border border-[#0a0a0a] px-2.5 py-1 cursor-pointer hover:bg-[#fef08a]"
                >
                  + Add Choice
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block font-type text-xs font-bold">
                Wrong-Guess Hint
                <input
                  type="text"
                  value={quizHint}
                  onChange={(e) => setQuizHint(e.target.value)}
                  placeholder="Think back to that rainy Friday!"
                  maxLength={200}
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
              <label className="block font-type text-xs font-bold">
                Solved Reward Message
                <input
                  type="text"
                  value={quizSuccessNote}
                  onChange={(e) => setQuizSuccessNote(e.target.value)}
                  placeholder="You never forget a single moment!"
                  maxLength={600}
                  className="mt-1 w-full bg-white border border-[#0a0a0a] px-2.5 py-1.5"
                />
              </label>
            </div>
          </div>
        )}

        {/* FORMAT: VIDEO / 9:16 REEL SETTINGS */}
        {cpType === 'reel' && (
          <div className="bg-[#0a0a0a] text-white border-2 border-[#facc15] p-3 space-y-2.5">
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
              🎞 Short Video Clip / 9:16 Vertical Reel Settings
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <label className="block font-type text-xs font-bold text-white">
                Frame Aspect
                <select
                  value={videoAspect}
                  onChange={(e) =>
                    setVideoAspect(e.target.value as '9:16' | '16:9' | 'auto')
                  }
                  className="mt-1 w-full bg-[#171717] text-white border border-[#facc15]/60 px-2.5 py-1.5"
                >
                  <option value="9:16">9:16 Vertical Reel</option>
                  <option value="16:9">16:9 Wide Clip</option>
                  <option value="auto">4:5 Classic Frame</option>
                </select>
              </label>
              <label className="block font-type text-xs font-bold text-white">
                Analog Film Grade
                <select
                  value={reelFilter}
                  onChange={(e) =>
                    setReelFilter(e.target.value as ReelFilterPreset)
                  }
                  className="mt-1 w-full bg-[#171717] text-white border border-[#facc15]/60 px-2.5 py-1.5"
                >
                  <option value="kodak">Kodak 400 Warm</option>
                  <option value="super8">Super 8 Nostalgic</option>
                  <option value="noir">Noir 35mm</option>
                  <option value="sunlit">Sunlit Fade</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {/* MEDIA UPLOAD (PHOTO OR VIDEO CLIP) */}
        <div className="space-y-2.5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
            <label className="block font-type text-xs font-bold">
              {cpType === 'reel'
                ? 'Video Clip URL (or upload below)'
                : 'Photo / Bonus Media URL (optional)'}
              <input
                type="text"
                value={cpMediaUrl}
                onChange={(e) => setCpMediaUrl(e.target.value)}
                placeholder="/api/media/... or https://..."
                className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
              />
            </label>

            {cpType === 'reel' ? (
              <label className="block font-type text-xs font-bold">
                Upload Short Video (Passcode Session, max 25 MB)
                <input
                  type="file"
                  accept="video/mp4,video/webm,video/quicktime"
                  disabled={cpUploadBusy || !hasServerAuth}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (!hasServerAuth) {
                      setCpUploadError(
                        'Video file upload needs Passcode login, or paste a public HTTPS .mp4 link for Shared App links.'
                      );
                      return;
                    }
                    setCpUploadError('');
                    setCpUploadBusy(true);
                    try {
                      const res = await uploadCheckpointVideo(f, sessionToken);
                      setCpMediaUrl(res.mediaUrl);
                      soundEngine.playUnlockChime();
                      onShowBanner(
                        `Uploaded video clip (${(res.sizeBytes / (1024 * 1024)).toFixed(1)} MB)!`
                      );
                    } catch (err) {
                      setCpUploadError(
                        err instanceof Error ? err.message : 'Video upload failed.'
                      );
                    } finally {
                      setCpUploadBusy(false);
                    }
                  }}
                  className="mt-1 block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-1.5 cursor-pointer disabled:opacity-50"
                />
              </label>
            ) : (
              <label className="block font-type text-xs font-bold">
                Or Upload Photo Directly for {formatCheckpointPrefix(countdownMode)} {selectedDay}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    setCpUploadError('');
                    try {
                      const dataUrl = await compressCheckpointImage(f);
                      setCpMediaUrl(dataUrl);
                    } catch (err) {
                      setCpUploadError(
                        err instanceof Error ? err.message : 'Could not read image.'
                      );
                    }
                  }}
                  className="mt-1 block w-full font-type text-xs bg-white border-2 border-[#0a0a0a] p-1.5 cursor-pointer"
                />
              </label>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f5f3ed] border border-[#0a0a0a]/40 p-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setPickerTarget({
                    target: 'checkpoint',
                    kinds: cpType === 'reel' ? ['video'] : ['photo', 'video'],
                  });
                }}
                className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer"
              >
                ⊞ Pick from Media Library ({mediaLibrary.length})
              </button>
              {cpMediaUrl.trim() && (
                <button
                  type="button"
                  onClick={() => {
                    soundEngine.playPaperTap();
                    setCpMediaUrl('');
                  }}
                  className="bg-white hover:bg-[#fee2e2] text-[#991b1b] border border-[#0a0a0a] font-type text-[10px] font-bold uppercase px-2.5 py-1.5 cursor-pointer"
                >
                  Clear Media
                </button>
              )}
            </div>
            {cpMediaUrl.trim() && (
              <div className="flex items-center gap-2">
                {cpType === 'reel' || /\.(mp4|webm|mov)(\?|$)/i.test(cpMediaUrl) ? (
                  <video
                    src={cpMediaUrl.trim()}
                    muted
                    playsInline
                    className="w-16 h-12 object-cover border border-[#0a0a0a] bg-black"
                  />
                ) : (
                  <img
                    src={cpMediaUrl.trim()}
                    alt="Checkpoint media preview"
                    referrerPolicy="no-referrer"
                    className="w-16 h-12 object-cover border border-[#0a0a0a]"
                  />
                )}
              </div>
            )}
          </div>
        </div>

        {cpType === 'reel' && (
          <p className="font-type text-[10.5px] leading-relaxed text-[#525252] bg-[#fefce8] border border-[#0a0a0a]/40 px-2.5 py-1.5 m-0">
            <b>Shared Link tip:</b> For video reels on your Shared App link, paste a public <code className="bg-white px-1">https://...mp4</code> URL above (uploaded video files live on the current server only; photos/letters/quizzes sync directly to Cloud DB).
          </p>
        )}

        {cpUploadBusy && (
          <p className="font-type text-xs font-bold text-[#991b1b] m-0">
            Uploading video clip to server media vault…
          </p>
        )}
        {cpUploadError && (
          <p className="font-type text-xs font-bold text-[#dc2626] m-0">
            {cpUploadError}
          </p>
        )}

        {cpType !== 'letter' && (
          <label className="block font-type text-xs font-bold">
            Message / Caption inside Checkpoint
            <textarea
              rows={2}
              value={cpCaption}
              onChange={(e) => setCpCaption(e.target.value)}
              placeholder="Write what appears once she unlocks this checkpoint..."
              className="mt-1 w-full bg-white border-2 border-[#0a0a0a] px-2.5 py-2"
            />
          </label>
        )}

        {/* CONNECTED 12-CHECKPOINT ARC: MINI-GAME GATE + PASSPORT STAMP + CLUE FRAGMENT */}
        <div className="bg-white border-2 border-dashed border-[#0a0a0a]/60 p-3 space-y-2.5">
          <span className="block font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#991b1b]">
            ✦ Connected {countdownMode === '12-hour' ? '12-Hour' : '12-Day'} Arc (Stamp, Clue &amp; Mini-Game)
          </span>
          <label className="flex items-center gap-2 font-type text-xs font-bold cursor-pointer">
            <input
              type="checkbox"
              checked={requireMiniGame}
              onChange={(e) => setRequireMiniGame(e.target.checked)}
              className="w-4 h-4 accent-[#dc2626] cursor-pointer"
            />
            Require {formatCheckpointPrefix(countdownMode)} {selectedDay}’s Tactile Mini-Game before revealing this surprise
          </label>
          {requireMiniGame && (
            <input
              type="text"
              value={miniGamePromptOverride}
              onChange={(e) => setMiniGamePromptOverride(e.target.value)}
              placeholder={`Optional custom mini-game prompt for ${formatCheckpointPrefix(countdownMode)} ${selectedDay}...`}
              maxLength={160}
              className="w-full bg-[#fefce8] border border-[#0a0a0a] px-2.5 py-1.5 font-type text-xs"
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <label className="block font-type text-xs font-bold">
              Passport Stamp Label
              <input
                type="text"
                value={stampLabel}
                onChange={(e) => setStampLabel(e.target.value)}
                placeholder={`e.g. ${countdownMode === '12-hour' ? 'Hour' : 'Night'} ${13 - selectedDay} · First Lantern`}
                maxLength={40}
                className="mt-1 w-full bg-[#fefce8] border border-[#0a0a0a] px-2.5 py-1.5"
              />
            </label>
            <label className="block font-type text-xs font-bold">
              Clue Fragment #{13 - selectedDay}/12 (for Final Vault)
              <input
                type="text"
                value={clueFragment}
                onChange={(e) => setClueFragment(e.target.value)}
                placeholder="e.g. Clue word or memory hint..."
                maxLength={160}
                className="mt-1 w-full bg-[#fefce8] border border-[#0a0a0a] px-2.5 py-1.5"
              />
            </label>
          </div>
        </div>

        <div className="flex flex-wrap gap-2">
          <button
            type="submit"
            disabled={cpSaving || cpUploadBusy}
            className="flex-1 bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 px-4 cursor-pointer min-h-[42px]"
          >
            {cpSaving
              ? 'Encrypting & Saving...'
              : `Save Code & Format for ${formatCheckpointPrefix(countdownMode)} ${selectedDay} →`}
          </button>
          {onPreviewDayOnSite && (
            <button
              type="button"
              onClick={onPreviewDayOnSite}
              className="bg-[#0a0a0a] hover:bg-[#262626] text-[#facc15] border-2 border-[#0a0a0a] font-type text-[11px] font-bold uppercase tracking-wider py-2.5 px-4 cursor-pointer min-h-[42px]"
            >
              Preview Road Unlocked →
            </button>
          )}
        </div>
      </form>

      {/* DAY 0 FINAL BIRTHDAY VAULT CONFIGURATOR */}
      <form
        onSubmit={handleSaveFinalVault}
        className="bg-[#11100f] text-[#fffefa] border-2 border-[#0a0a0a] p-4 space-y-3 shadow-[4px_5px_0_#991b1b]"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/15 pb-2">
          <div>
            <span className="block font-type text-[10px] font-bold uppercase tracking-[0.16em] text-[#facc15]">
              ★ {formatCheckpointPrefix(countdownMode)} 0 Grand Finale Vault (12 Stamps &amp; 12 Clues)
            </span>
            <h4 className="font-hand font-bold text-2xl leading-none text-white mt-0.5 m-0">
              Passport Finale &amp; Secret Cipher Chest
            </h4>
          </div>
          <label className="inline-flex items-center gap-2 font-type text-xs font-bold cursor-pointer bg-white/10 px-2.5 py-1.5 border border-[#facc15]/60">
            <input
              type="checkbox"
              checked={vaultEnabled}
              onChange={(e) => setVaultEnabled(e.target.checked)}
              className="w-4 h-4 accent-[#facc15]"
            />
            Enable {formatCheckpointPrefix(countdownMode)} 0 Vault
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block font-type text-xs font-bold">
            Vault Title
            <input
              type="text"
              value={vaultTitle}
              onChange={(e) => setVaultTitle(e.target.value)}
              maxLength={90}
              className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
            />
          </label>
          <label className="block font-type text-xs font-bold">
            How Does She Open the Vault?
            <select
              value={vaultUnlockMode}
              onChange={(e) =>
                setVaultUnlockMode(
                  e.target.value as 'all-stamps' | 'riddle-code'
                )
              }
              className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
            >
              <option value="riddle-code">
                Enter Final Secret Answer (from 12 Clues)
              </option>
              <option value="all-stamps">
                Auto-Open Once All 12 Stamps Are Collected
              </option>
            </select>
          </label>
        </div>

        <label className="block font-type text-xs font-bold">
          Final Riddle Prompt Shown Above Clue Board
          <textarea
            rows={2}
            value={vaultRiddlePrompt}
            onChange={(e) => setVaultRiddlePrompt(e.target.value)}
            maxLength={400}
            className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
          />
        </label>

        {vaultUnlockMode === 'riddle-code' && (
          <label className="block font-type text-xs font-bold text-[#fef08a]">
            Final Secret Answer{' '}
            {initialFinalVault?.encryptedReward
              ? '(leave blank to keep existing cipher answer)'
              : '*'}
            <input
              type="text"
              value={vaultSecretAnswer}
              onChange={(e) => setVaultSecretAnswer(e.target.value)}
              placeholder="e.g. TABLE27MIDNIGHT"
              className="mt-1 w-full bg-white text-[#0a0a0a] border-2 border-[#facc15] px-2.5 py-1.5 uppercase tracking-wider"
            />
          </label>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <label className="block font-type text-xs font-bold">
            Vault Reward Type
            <select
              value={vaultRewardType}
              onChange={(e) =>
                setVaultRewardType(e.target.value as 'letter' | 'photo' | 'reel')
              }
              className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
            >
              <option value="letter">Grand Finale Letter / Gift Reveal</option>
              <option value="photo">Special Photo + Note</option>
              <option value="reel">Celebration Video Clip</option>
            </select>
          </label>
          <label className="block font-type text-xs font-bold">
            Vault Reward Title
            <input
              type="text"
              value={vaultRewardTitle}
              onChange={(e) => setVaultRewardTitle(e.target.value)}
              maxLength={100}
              className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
            />
          </label>
        </div>

        <label className="block font-type text-xs font-bold">
          Final Gift / Birthday Letter Message
          <textarea
            rows={3}
            value={vaultRewardBody}
            onChange={(e) => setVaultRewardBody(e.target.value)}
            placeholder="Reveal your final birthday surprise, gift voucher, trip hint, or closing letter..."
            maxLength={6000}
            className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
          />
        </label>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 items-end">
          <label className="block font-type text-xs font-bold">
            Sign-Off
            <input
              type="text"
              value={vaultRewardSignoff}
              onChange={(e) => setVaultRewardSignoff(e.target.value)}
              maxLength={100}
              className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
            />
          </label>
          {vaultRewardType !== 'letter' && (
            <div className="space-y-2">
              <label className="block font-type text-xs font-bold">
                Finale Media URL (or upload / pick below)
                <input
                  type="text"
                  value={vaultRewardMediaUrl}
                  onChange={(e) => setVaultRewardMediaUrl(e.target.value)}
                  placeholder="https://... or /api/media/..."
                  className="mt-1 w-full bg-white text-[#0a0a0a] border border-[#facc15] px-2.5 py-1.5"
                />
              </label>
              <label className="block font-type text-xs font-bold">
                {vaultRewardType === 'reel'
                  ? 'Upload Finale Video (MP4/WebM/MOV)'
                  : 'Upload Finale Photo'}
                <input
                  type="file"
                  accept={
                    vaultRewardType === 'reel'
                      ? 'video/mp4,video/webm,video/quicktime'
                      : 'image/png,image/jpeg,image/webp'
                  }
                  disabled={vaultUploadBusy || (vaultRewardType === 'reel' && !hasServerAuth)}
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    if (!f) return;
                    if (vaultRewardType === 'reel' && !hasServerAuth) {
                      onShowBanner(
                        'Finale video upload needs Passcode login; paste an HTTPS .mp4 link or upload a Finale Photo instead.'
                      );
                      return;
                    }
                    setVaultUploadBusy(true);
                    try {
                      if (vaultRewardType === 'reel') {
                        const res = await uploadCheckpointVideo(f, sessionToken);
                        setVaultRewardMediaUrl(res.mediaUrl);
                      } else {
                        const dataUrl = await compressCheckpointImage(f);
                        setVaultRewardMediaUrl(dataUrl);
                      }
                      soundEngine.playUnlockChime();
                    } catch (err) {
                      onShowBanner(
                        err instanceof Error ? err.message : 'Upload failed.'
                      );
                    } finally {
                      setVaultUploadBusy(false);
                    }
                  }}
                  className="mt-1 block w-full font-type text-xs bg-white text-[#0a0a0a] border border-[#facc15] p-1 cursor-pointer"
                />
              </label>
              <button
                type="button"
                onClick={() => {
                  soundEngine.playPaperTap();
                  setPickerTarget({
                    target: 'vault',
                    kinds: vaultRewardType === 'reel' ? ['video'] : ['photo'],
                  });
                }}
                className="bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border border-[#0a0a0a] font-type text-[10.5px] font-bold uppercase tracking-wider px-3 py-1.5 cursor-pointer"
              >
                ⊞ Pick Finale Asset from Library ({mediaLibrary.length})
              </button>
            </div>
          )}
        </div>

        <button
          type="submit"
          disabled={vaultSaving || vaultUploadBusy}
          className="w-full bg-[#facc15] hover:bg-[#fde047] text-[#0a0a0a] border-2 border-[#0a0a0a] font-ui font-extrabold text-xs uppercase tracking-wider py-2.5 cursor-pointer"
        >
          {vaultSaving
            ? `Saving ${formatCheckpointPrefix(countdownMode)} 0 Vault…`
            : `Save ${formatCheckpointPrefix(countdownMode)} 0 Final Vault Settings →`}
        </button>
      </form>

      <GlobalMediaPickerModal
        open={pickerTarget !== null}
        onClose={() => setPickerTarget(null)}
        assets={mediaLibrary}
        allowedKinds={pickerTarget?.kinds}
        defaultUsageFilter="Road Day"
        heading={
          pickerTarget?.target === 'vault'
            ? `Select Final Vault ${vaultRewardType === 'reel' ? 'Video' : 'Photo'}`
            : `Select Media for ${formatCheckpointPrefix(countdownMode)} ${selectedDay}`
        }
        onSelectAsset={(asset) => {
          if (pickerTarget?.target === 'vault') {
            setVaultRewardMediaUrl(asset.mediaUrl);
            onShowBanner(`Selected "${asset.title}" for Final Vault!`);
          } else {
            setCpMediaUrl(asset.mediaUrl);
            setCpUploadError('');
            onShowBanner(
              `Selected "${asset.title}" for ${formatCheckpointPrefix(countdownMode)} ${selectedDay}!`
            );
          }
        }}
      />
    </div>
  );
}
