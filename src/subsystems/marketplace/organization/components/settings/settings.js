import { useState, useEffect } from 'react';
import { toast } from '../../../../../components/toast';
import { useAuth } from '../../../../../hooks/useAuth';
import { emitLiveSync } from '../../../../../lib/liveSync.js';
import { useSellerBrand } from '../../../shared/SellerBrandContext.jsx';
import {
  getSettingsData,
  updateStoreSettings,
  updateSettingField,
  updatePassword,
  uploadLogo,
  uploadFile,
  getErrorMessage,
} from '../../../api';

const SEVEN_DAYS_MS = 7 * 24 * 60 * 60 * 1000;

const DEFAULT_COOLDOWNS = {
  name: 0,
  location: 0,
  bio: 0,
  email: 0,
  contact: 0,
  password: 0,
};

const cooldownStorageKey = (userId) =>
  `bizzy_settings_field_cooldowns_${userId || 'anon'}`;

const getStoredCooldowns = (userId) => {
  try {
    const saved = localStorage.getItem(cooldownStorageKey(userId));
    if (!saved) return { ...DEFAULT_COOLDOWNS };
    const parsed = JSON.parse(saved);
    const now = Date.now();
    const result = { ...DEFAULT_COOLDOWNS };
    Object.keys(DEFAULT_COOLDOWNS).forEach((field) => {
      if (field === 'location' || field === 'bio') {
        result[field] = 0;
        return;
      }
      const val = Number(parsed[field]);
      if (!isNaN(val) && val > now) {
        result[field] = val;
      } else {
        result[field] = 0;
      }
    });
    return result;
  } catch {
    return { ...DEFAULT_COOLDOWNS };
  }
};

const calculateInitialTimeLefts = (cds) => {
  const now = Date.now();
  const result = { ...DEFAULT_COOLDOWNS };
  Object.keys(DEFAULT_COOLDOWNS).forEach((field) => {
    const end = cds[field] || 0;
    const diff = end - now;
    result[field] = diff > 0 ? diff : 0;
  });
  return result;
};

export function useAccountSettings() {
  const { user, refreshUser } = useAuth();
  const userId = user?.id || null;
  const brand = useSellerBrand();
  const [isVerifying, setIsVerifying] = useState(false);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [statusMessage, setStatusMessage] = useState('');
  const [modalError, setModalError] = useState('');

  // Per-field cooldown state (persisted in localStorage, scoped by userId)
  const [cooldowns, setCooldowns] = useState(() => getStoredCooldowns(userId));
  const [timeLefts, setTimeLefts] = useState(() =>
    calculateInitialTimeLefts(getStoredCooldowns(userId))
  );

  // Form States - cleanly initialized without mock data
  const [orgInfo, setOrgInfo] = useState({
    name: '',
    location: '',
    bio: '',
  });
  const [storeStatus, setStoreStatus] = useState({
    approvalStatus: null,
    rejectionReason: null,
  });
  const [isStoreOpen, setIsStoreOpen] = useState(true);

  const [credentials, setCredentials] = useState({
    email: '',
    contact: '',
  });

  // Password States
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Modal States
  const [activeModal, setActiveModal] = useState(null);
  const [modalInput, setModalInput] = useState('');
  const [avatarPreview, setAvatarPreview] = useState(null);
  const [bannerPreview, setBannerPreview] = useState(null);

  useEffect(() => {
    const next = getStoredCooldowns(userId);
    setCooldowns(next);
    setTimeLefts(calculateInitialTimeLefts(next));
  }, [userId]);

  // Per-Field Cooldown Timer Interval Effect
  useEffect(() => {
    const interval = setInterval(() => {
      const now = Date.now();
      setTimeLefts((prev) => {
        let changed = false;
        const next = { ...prev };
        Object.keys(DEFAULT_COOLDOWNS).forEach((field) => {
          const end = cooldowns[field] || 0;
          const diff = end - now;
          const newTime = diff > 0 ? diff : 0;
          if (prev[field] !== newTime) {
            next[field] = newTime;
            changed = true;
          }
        });
        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [cooldowns]);

  // Actual API Call using useEffect and apiClient.get() to fetch real user/organization data
  useEffect(() => {
    let isMounted = true;

    async function fetchSettings() {
      setIsLoading(true);
      setErrorMessage('');

      try {
        const settingsData = await getSettingsData();

        if (!isMounted) return;

        const org = settingsData.store;
        const realName = settingsData.orgInfo.name;
        const realLocation = settingsData.orgInfo.location;
        const realBio = settingsData.orgInfo.bio;
        const realEmail = settingsData.credentials.email;
        const realContact = settingsData.credentials.contact;
        const realLogo = settingsData.avatarPreview;
        const realBanner = settingsData.bannerPreview;
        const realStoreStatus = settingsData.storeStatus || {};

        setOrgInfo({
          name: realName,
          location: realLocation,
          bio: realBio,
        });

        setStoreStatus({
          approvalStatus: realStoreStatus.approvalStatus || null,
          rejectionReason: realStoreStatus.rejectionReason || null,
        });
        setIsStoreOpen(realStoreStatus.isOpen !== false);

        setCredentials({
          email: realEmail,
          contact: realContact,
        });

        if (realLogo) {
          setAvatarPreview(realLogo);
        }
        if (realBanner) {
          setBannerPreview(realBanner);
        }

        // Synchronize server-side cooldown timestamps if returned
        const cooldownsData = settingsData.cooldowns;
        if (cooldownsData) {
          const now = Date.now();
          const serverCooldowns = {};
          for (const key of ['name', 'email', 'contact', 'password']) {
            if (cooldownsData[key]) {
              const expireTime = new Date(cooldownsData[key]).getTime() + SEVEN_DAYS_MS;
              if (expireTime > now) {
                serverCooldowns[key] = expireTime;
              }
            }
          }
          if (Object.keys(serverCooldowns).length > 0) {
            setCooldowns((prev) => {
              const merged = { ...prev, ...serverCooldowns };
              try {
                localStorage.setItem(cooldownStorageKey(userId), JSON.stringify(merged));
              } catch (e) {
                console.error('Failed to save cooldowns:', e);
              }
              return merged;
            });
          }
        }
      } catch (err) {
        console.error('Failed to load settings data from server:', err);
        if (isMounted) {
          setErrorMessage(getErrorMessage(err));
        }
      } finally {
        if (isMounted) {
          setIsLoading(false);
        }
      }
    }

    fetchSettings();
    return () => {
      isMounted = false;
    };
  }, []);

  const formatTime = (ms) => {
    if (!ms || isNaN(ms) || ms <= 0) return '0s';
    const days = Math.floor(ms / (1000 * 60 * 60 * 24));
    const hours = Math.floor((ms % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
    const minutes = Math.floor((ms % (1000 * 60 * 60)) / (1000 * 60));
    const seconds = Math.floor((ms % (1000 * 60)) / 1000);

    if (days > 0) return `${days}d ${hours}h`;
    if (hours > 0) return `${hours}h ${minutes}m`;
    if (minutes > 0) return `${minutes}m ${seconds}s`;
    return `${seconds}s`;
  };

  // Helper to trigger a 7-day cooldown for an individual field
  const applyFieldCooldown = (field) => {
    const end = Date.now() + SEVEN_DAYS_MS;
    setCooldowns((prev) => {
      const updated = { ...prev, [field]: end };
      try {
        localStorage.setItem(cooldownStorageKey(userId), JSON.stringify(updated));
      } catch (e) {
        console.error('Failed to save field cooldowns:', e);
      }
      return updated;
    });
    setTimeLefts((prev) => ({
      ...prev,
      [field]: SEVEN_DAYS_MS,
    }));
  };

  // Password Strength & Match Logic
  const passLength = newPassword.length >= 8;
  const passSymbol = /[^A-Za-z0-9]/.test(newPassword);
  const passNumber = /[0-9]/.test(newPassword);
  const passUpper = /[A-Z]/.test(newPassword);
  const strengthScore = [passLength, passSymbol, passNumber, passUpper].filter(Boolean).length;

  const isMatched = newPassword.length > 0 && confirmPassword.length > 0 && newPassword === confirmPassword;
  const isMismatch = confirmPassword.length > 0 && newPassword !== confirmPassword;

  // Button is clickable only when all 4 rules pass, passwords match, current password is provided, and password is not on cooldown
  const isPasswordValid =
    strengthScore === 4 &&
    isMatched &&
    currentPassword.trim().length > 0 &&
    (timeLefts.password || 0) === 0;

  // Password Update Handler
  const handleUpdatePassword = async () => {
    if (!isPasswordValid || timeLefts.password > 0) return;
    setIsVerifying(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      await updatePassword({
        currentPassword,
        newPassword,
      });

      applyFieldCooldown('password');

      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setStatusMessage('Password updated successfully! 7-day cooldown started for Password.');
      toast.success('Password updated successfully! 7-day cooldown started.');
    } catch (err) {
      console.error('Password update error:', err);
      const msg = getErrorMessage(err);
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsVerifying(false);
    }
  };

  // Contact Number Validation: Digits only, starts with 09, exactly 11 digits
  const validateContact = (val) => {
    const trimmed = (val || '').trim();
    if (!trimmed) {
      return 'Contact number is required.';
    }
    if (!/^\d+$/.test(trimmed)) {
      return 'Only digits are allowed (no letters or symbols).';
    }
    if (!trimmed.startsWith('09')) {
      return 'Contact number must start with 09.';
    }
    if (trimmed.length !== 11) {
      return 'Contact number must be exactly 11 digits long.';
    }
    return '';
  };

  // Modal Handlers
  const handleOpenModal = (type) => {
    if (!['location', 'bio'].includes(type) && timeLefts[type] > 0) return;
    setActiveModal(type);
    setModalError('');
    if (type === 'email' || type === 'contact') {
      setModalInput(credentials[type] || '');
    } else {
      setModalInput(orgInfo[type] || '');
    }
  };

  const handleCloseModal = () => {
    setActiveModal(null);
    setModalInput('');
    setModalError('');
  };

  const handleConfirmChange = async (e) => {
    e.preventDefault();
    if (!activeModal || (!['location', 'bio'].includes(activeModal) && timeLefts[activeModal] > 0)) return;

    const trimmed = modalInput.trim();

    // Field-specific validation
    if (activeModal === 'contact') {
      const contactErr = validateContact(trimmed);
      if (contactErr) {
        setModalError(contactErr);
        return;
      }
    } else if (!trimmed) {
      setModalError('This field cannot be empty.');
      return;
    }

    if (activeModal === 'name' && trimmed.length < 3) {
      setModalError(`${brand.entityNameLabel} must be at least 3 characters.`);
      return;
    }

    if (activeModal === 'bio' && trimmed.length < 10) {
      setModalError('Short bio must be at least 10 characters.');
      return;
    }

    setIsVerifying(true);
    setModalError('');
    setErrorMessage('');
    setStatusMessage('');

    try {
      const res = await updateSettingField(activeModal, trimmed);
      const needsAdminVerify = Boolean(
        res?.requiresAdminVerification || res?.approvalStatus === 'PENDING'
      );

      if (activeModal === 'contact') {
        setCredentials((prev) => ({
          ...prev,
          contact: trimmed,
        }));
        setStatusMessage(
          needsAdminVerify
            ? 'Contact number updated and submitted for administrator verification.'
            : 'Contact number updated successfully.'
        );
      } else if (activeModal === 'email') {
        setCredentials((prev) => ({
          ...prev,
          email: trimmed.toLowerCase(),
        }));
        setStatusMessage(
          needsAdminVerify
            ? 'Institutional email updated and submitted for administrator verification.'
            : 'Institutional email updated successfully.'
        );
      } else {
        setOrgInfo((prev) => ({
          ...prev,
          ...(activeModal === 'name' ? { name: trimmed } : {}),
          ...(activeModal === 'location' ? { location: trimmed } : {}),
          ...(activeModal === 'bio' ? { bio: trimmed } : {}),
        }));
        if (needsAdminVerify || res?.storeApprovalStatus === 'PENDING') {
          setStoreStatus({ approvalStatus: 'PENDING', rejectionReason: null });
          setStatusMessage(
            `${brand.profileUpdatedMsg} Changes are awaiting administrator verification before going live.`
          );
        } else {
          setStatusMessage(brand.profileUpdatedMsg);
        }
      }

      if (needsAdminVerify) {
        toast.info('Changes saved and submitted for administrator verification.');
        emitLiveSync('verifications', { reason: 'seller_info_modified', field: activeModal });
        emitLiveSync('products', { reason: 'seller_info_modified', field: activeModal });
        await refreshUser?.().catch(() => {});
      } else {
        toast.success(
          activeModal === 'contact'
            ? 'Contact number updated.'
            : activeModal === 'email'
              ? 'Email address updated.'
              : 'Settings updated.'
        );
        await refreshUser?.().catch(() => {});
      }

      // Apply 7-day cooldown strictly to this field only!
      if (activeModal !== 'location' && activeModal !== 'bio') {
        applyFieldCooldown(activeModal);
      }
      handleCloseModal();
    } catch (err) {
      console.error('Settings update error:', err);
      const msg = getErrorMessage(err);
      setModalError(msg);
      setErrorMessage(msg);
    } finally {
      setIsVerifying(false);
    }
  };

  // Upload Logo Handler
  const handleFileChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localPreview = URL.createObjectURL(file);
    setAvatarPreview(localPreview);

    setIsVerifying(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const uploadRes = await uploadLogo(file);
      const uploadedUrl = uploadRes?.url;

      if (uploadedUrl) {
        const updatedStore = await updateStoreSettings({ logoUrl: uploadedUrl });
        setAvatarPreview(uploadedUrl);
        setStoreStatus({
          approvalStatus: updatedStore?.approvalStatus || 'PENDING',
          rejectionReason: updatedStore?.rejectionReason || null,
        });
        emitLiveSync('verifications', { reason: 'store_logo_updated' });
        emitLiveSync('products', { reason: 'store_logo_updated' });
        await refreshUser?.().catch(() => {});
        setStatusMessage(
          `${brand.logoUploadedMsg} Your store profile is awaiting administrator verification.`
        );
        toast.info(`${brand.logoUploadedToast} Pending administrator verification.`);
      }
    } catch (err) {
      console.error('Logo upload error:', err);
      const msg = getErrorMessage(err);
      setErrorMessage(msg);
      toast.error(`Logo upload failed: ${msg}`);
    } finally {
      setIsVerifying(false);
    }
  };

  // Upload Store Banner Handler
  const handleBannerChange = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const localPreview = URL.createObjectURL(file);
    setBannerPreview(localPreview);
    setIsVerifying(true);
    setErrorMessage('');
    setStatusMessage('');

    try {
      const uploadRes = await uploadFile(file, 'stores/banners');
      const uploadedUrl = uploadRes?.url;
      if (uploadedUrl) {
        const updatedStore = await updateStoreSettings({ bannerUrl: uploadedUrl });
        setBannerPreview(uploadedUrl);
        setStoreStatus({
          approvalStatus: updatedStore?.approvalStatus || 'PENDING',
          rejectionReason: updatedStore?.rejectionReason || null,
        });
        emitLiveSync('verifications', { reason: 'store_banner_updated' });
        emitLiveSync('products', { reason: 'store_banner_updated' });
        await refreshUser?.().catch(() => {});
        setStatusMessage('Store banner uploaded and submitted for administrator verification.');
        toast.info('Store banner updated. Pending administrator verification.');
      }
    } catch (err) {
      const msg = getErrorMessage(err);
      setErrorMessage(msg);
      toast.error(`Banner upload failed: ${msg}`);
    } finally {
      setIsVerifying(false);
    }
  };

  // Toggle Store Open / Closed Status
  const handleToggleStoreOpen = async () => {
    const nextOpen = !isStoreOpen;
    setIsVerifying(true);
    setErrorMessage('');
    try {
      await updateStoreSettings({ isOpen: nextOpen });
      setIsStoreOpen(nextOpen);
      emitLiveSync('products', { reason: 'store_open_toggled', isOpen: nextOpen });
      toast.success(
        nextOpen
          ? 'Your store is now Open and accepting orders.'
          : 'Your store is temporarily Closed for new orders.'
      );
    } catch (err) {
      const msg = getErrorMessage(err);
      setErrorMessage(msg);
      toast.error(msg);
    } finally {
      setIsVerifying(false);
    }
  };

  return {
    isLoading,
    isVerifying,
    errorMessage,
    statusMessage,
    modalError,
    setModalError,
    timeLefts,
    formatTime,
    orgInfo,
    storeStatus,
    isStoreOpen,
    credentials,
    currentPassword,
    setCurrentPassword,
    newPassword,
    setNewPassword,
    confirmPassword,
    setConfirmPassword,
    activeModal,
    modalInput,
    setModalInput,
    avatarPreview,
    bannerPreview,
    strengthScore,
    passLength,
    passSymbol,
    passNumber,
    passUpper,
    isMatched,
    isMismatch,
    isPasswordValid,
    validateContact,
    handleUpdatePassword,
    handleOpenModal,
    handleCloseModal,
    handleConfirmChange,
    handleFileChange,
    handleBannerChange,
    handleToggleStoreOpen,
  };
}
