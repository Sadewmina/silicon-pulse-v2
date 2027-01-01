import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Loader2,
  Lock,
} from 'lucide-react';
import {
  MEMBER_COUNT_OPTIONS,
  universitiesList,
  useRegistrationStatus,
} from '../data/registrationData.js';
import {
  formatSriLankaLocalDisplay,
  normalizeSriLankaWhatsAppE164,
  sendConfirmationEmails,
  submitRegistrationToDB,
  validateSriLankaWhatsApp,
} from '../services/registrationService.js';

const STRICT_EMAIL_REGEX = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/;
const STRICT_NAME_REGEX = /^[A-Za-z\u00C0-\u024F][A-Za-z\u00C0-\u024F\s.'-]{1,79}$/;
const STRICT_IEEE_REGEX = /^\d{6,10}$/;

const createEmptyPerson = () => ({
  name: '',
  whatsapp: '',
  email: '',
  ieeeNumber: '',
});

const INITIAL_TEAM_STATE = {
  teamName: '',
  memberCount: 3,
  university: '',
  sameUniversityConfirmed: false,
};

export default function RegistrationSection() {
  const regStatus = useRegistrationStatus();
  const [modalOpen, setModalOpen] = useState(false);

  // Active tab index: 0 = Team, 1 = Team Leader, 2..N = Member 2..Member N
  const [activeTabIndex, setActiveTabIndex] = useState(0);
  const [teamData, setTeamData] = useState(INITIAL_TEAM_STATE);
  const [leaderData, setLeaderData] = useState(createEmptyPerson);
  // Pre-allocate 4 additional member slots (Member 2..Member 5) so switching count 5 -> 3 -> 5 preserves typed work
  const [extraMembers, setExtraMembers] = useState(() => [
    createEmptyPerson(), // Member 2
    createEmptyPerson(), // Member 3
    createEmptyPerson(), // Member 4
    createEmptyPerson(), // Member 5
  ]);

  // Real-time field & tab interaction state
  const [revealedErrorTabs, setRevealedErrorTabs] = useState({});
  const [touchedFields, setTouchedFields] = useState({});
  const [submitAttempted, setSubmitAttempted] = useState(false);
  const [serverConflicts, setServerConflicts] = useState({
    duplicateTeamName: '',
    duplicateEmails: [],
    duplicatePhones: [],
    generalError: '',
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmedTeamName, setConfirmedTeamName] = useState('');

  const openTriggerRef = useRef(null);
  const dialogRef = useRef(null);
  const closeBtnRef = useRef(null);

  // Close modal automatically if registration window closes while open (unless viewing confirmation receipt)
  useEffect(() => {
    if (!regStatus.isOpen && modalOpen && !confirmedTeamName && !isSubmitting) {
      setModalOpen(false);
    }
  }, [confirmedTeamName, isSubmitting, modalOpen, regStatus.isOpen]);

  // Dynamically construct tabs based on selected Member Count (min 3, max 5)
  const tabs = useMemo(() => {
    const count = Math.min(5, Math.max(3, Number(teamData.memberCount) || 3));
    const list = [
      { key: 'team', label: 'Team', heading: 'Team Details' },
      { key: 'leader', label: 'Team Leader', heading: 'Team Leader' },
    ];
    for (let slot = 2; slot <= count; slot += 1) {
      list.push({
        key: `member-${slot}`,
        label: `Member ${slot}`,
        heading: `Team Member ${slot}`,
        memberIdx: slot - 2,
        slotNumber: slot,
      });
    }
    return list;
  }, [teamData.memberCount]);

  // Clamp activeTabIndex cleanly if Member Count shrinks while viewing Member 4 or Member 5
  useEffect(() => {
    if (activeTabIndex >= tabs.length) {
      setActiveTabIndex(tabs.length - 1);
    }
  }, [activeTabIndex, tabs.length]);

  // Strict real-time validation across all active tabs (per-field + cross-tab duplicates + DB conflicts)
  const validationByTab = useMemo(() => {
    const allErrors = {};
    const liveFieldErrors = {};
    const fieldErrorMap = {};
    const immediateConflict = {};

    tabs.forEach((t) => {
      allErrors[t.key] = [];
      liveFieldErrors[t.key] = [];
      immediateConflict[t.key] = false;
    });

    const recordError = (tabKey, fieldKey, msg, forceImmediate = false) => {
      allErrors[tabKey].push(msg);
      const fullKey = `${tabKey}.${fieldKey}`;
      if (!fieldErrorMap[fullKey]) {
        fieldErrorMap[fullKey] = msg;
      }
      if (
        forceImmediate ||
        submitAttempted ||
        revealedErrorTabs[tabKey] ||
        touchedFields[fullKey]
      ) {
        liveFieldErrors[tabKey].push(msg);
      }
      if (forceImmediate) {
        immediateConflict[tabKey] = true;
      }
    };

    // 1. Tab 1: Team strict real-time validation
    const trimmedTeam = teamData.teamName.trim();
    if (!trimmedTeam) {
      recordError('team', 'teamName', 'Team Name is required.');
    } else if (trimmedTeam.length < 2) {
      recordError('team', 'teamName', 'Team Name must be at least 2 characters.');
    } else if (trimmedTeam.length > 60) {
      recordError('team', 'teamName', 'Team Name must be 60 characters or fewer.');
    } else if (
      serverConflicts.duplicateTeamName &&
      trimmedTeam.toLowerCase() === serverConflicts.duplicateTeamName
    ) {
      recordError('team', 'teamName', 'Team Name is already registered.', true);
    }

    if (!MEMBER_COUNT_OPTIONS.includes(Number(teamData.memberCount))) {
      recordError('team', 'memberCount', 'Member Count must be 3, 4, or 5.', true);
    }

    if (!teamData.university) {
      recordError('team', 'university', 'Team University is required.');
    }

    if (!teamData.sameUniversityConfirmed) {
      recordError(
        'team',
        'sameUniversityConfirmed',
        'Please confirm that every member in this team belongs to the same university.'
      );
    }

    // Collect normalized emails & +94 WhatsApp numbers across active person tabs for real-time duplicate checks
    const emailOwners = new Map();
    const phoneOwners = new Map();
    const personSlots = [
      { key: 'leader', label: 'Team Leader', data: leaderData },
      ...tabs
        .slice(2)
        .map((t) => ({ key: t.key, label: t.label, data: extraMembers[t.memberIdx] })),
    ];

    personSlots.forEach((slot) => {
      const normalizedEmail = (slot.data?.email || '').trim().toLowerCase();
      if (normalizedEmail && STRICT_EMAIL_REGEX.test(normalizedEmail)) {
        if (!emailOwners.has(normalizedEmail)) {
          emailOwners.set(normalizedEmail, []);
        }
        emailOwners.get(normalizedEmail).push(slot);
      }

      const phoneErr = validateSriLankaWhatsApp(slot.data?.whatsapp || '');
      const e164Phone = normalizeSriLankaWhatsAppE164(slot.data?.whatsapp || '');
      if (!phoneErr && e164Phone) {
        if (!phoneOwners.has(e164Phone)) {
          phoneOwners.set(e164Phone, []);
        }
        phoneOwners.get(e164Phone).push(slot);
      }
    });

    // 2. Person tabs strict real-time validation (Team Leader + Member 2..N)
    personSlots.forEach((slot) => {
      const person = slot.data || createEmptyPerson();

      // Full Name
      const trimmedName = person.name.trim();
      if (!trimmedName) {
        recordError(slot.key, 'name', 'Name is required.');
      } else if (!STRICT_NAME_REGEX.test(trimmedName)) {
        recordError(
          slot.key,
          'name',
          'Enter a valid full name (letters only, at least 2 characters).'
        );
      }

      // Sri Lankan +94 WhatsApp Number
      const whatsAppErr = validateSriLankaWhatsApp(person.whatsapp);
      const e164Phone = normalizeSriLankaWhatsAppE164(person.whatsapp);
      if (whatsAppErr) {
        recordError(slot.key, 'whatsapp', whatsAppErr);
      } else {
        const pOwners = phoneOwners.get(e164Phone) || [];
        if (pOwners.length > 1) {
          const otherPhoneLabels = pOwners
            .filter((o) => o.key !== slot.key)
            .map((o) => o.label)
            .join(', ');
          recordError(
            slot.key,
            'whatsapp',
            `Duplicate WhatsApp Number within squad (also entered under ${otherPhoneLabels}).`,
            true
          );
        } else if (serverConflicts.duplicatePhones.includes(e164Phone)) {
          recordError(
            slot.key,
            'whatsapp',
            'WhatsApp Number is already registered in another team.',
            true
          );
        }
      }

      // Email Address
      const rawEmail = person.email.trim();
      const normalizedEmail = rawEmail.toLowerCase();
      if (!rawEmail) {
        recordError(slot.key, 'email', 'Email is required.');
      } else if (!STRICT_EMAIL_REGEX.test(rawEmail)) {
        recordError(
          slot.key,
          'email',
          'Enter a valid Email address (e.g. student@university.ac.lk).'
        );
      } else {
        const owners = emailOwners.get(normalizedEmail) || [];
        if (owners.length > 1) {
          const otherLabels = owners
            .filter((o) => o.key !== slot.key)
            .map((o) => o.label)
            .join(', ');
          recordError(
            slot.key,
            'email',
            `Duplicate email within squad (also entered under ${otherLabels}). Each member must use a unique email.`,
            true
          );
        } else if (serverConflicts.duplicateEmails.includes(normalizedEmail)) {
          recordError(
            slot.key,
            'email',
            'Email is already registered in another team.',
            true
          );
        }
      }

      // Optional IEEE Membership Number (validated strictly if filled)
      const trimmedIeee = person.ieeeNumber.trim();
      if (trimmedIeee && !STRICT_IEEE_REGEX.test(trimmedIeee)) {
        recordError(
          slot.key,
          'ieeeNumber',
          'IEEE Membership Number must be 6–10 digits (or leave blank).'
        );
      }
    });

    return { allErrors, liveFieldErrors, fieldErrorMap, immediateConflict };
  }, [
    extraMembers,
    leaderData,
    revealedErrorTabs,
    serverConflicts,
    submitAttempted,
    tabs,
    teamData,
    touchedFields,
  ]);

  // Background scroll lock, Escape dismissal, & Focus trapping while modal is open
  useEffect(() => {
    if (!modalOpen) return undefined;

    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const focusRaf = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus();
    });

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && !isSubmitting) {
        e.preventDefault();
        setModalOpen(false);
        return;
      }

      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        if (focusable.length === 0) return;
        const firstEl = focusable[0];
        const lastEl = focusable[focusable.length - 1];

        if (e.shiftKey && document.activeElement === firstEl) {
          e.preventDefault();
          lastEl.focus();
        } else if (!e.shiftKey && document.activeElement === lastEl) {
          e.preventDefault();
          firstEl.focus();
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.cancelAnimationFrame(focusRaf);
      window.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = prevOverflow;
      openTriggerRef.current?.focus();
    };
  }, [isSubmitting, modalOpen]);

  const resetFormState = useCallback(() => {
    setActiveTabIndex(0);
    setTeamData(INITIAL_TEAM_STATE);
    setLeaderData(createEmptyPerson());
    setExtraMembers([
      createEmptyPerson(),
      createEmptyPerson(),
      createEmptyPerson(),
      createEmptyPerson(),
    ]);
    setRevealedErrorTabs({});
    setTouchedFields({});
    setSubmitAttempted(false);
    setServerConflicts({
      duplicateTeamName: '',
      duplicateEmails: [],
      duplicatePhones: [],
      generalError: '',
    });
    setConfirmedTeamName('');
  }, []);

  const handleOpenModal = () => {
    if (!regStatus.isOpen) return;
    if (confirmedTeamName) {
      resetFormState();
    }
    setModalOpen(true);
  };

  const handleCloseModal = () => {
    if (isSubmitting) return;
    setModalOpen(false);
    if (confirmedTeamName) {
      resetFormState();
    }
  };

  const markFieldTouched = (fieldPath) => {
    setTouchedFields((prev) => (prev[fieldPath] ? prev : { ...prev, [fieldPath]: true }));
  };

  const getInlineFieldError = (tabKey, fieldName) => {
    const fullKey = `${tabKey}.${fieldName}`;
    const err = validationByTab.fieldErrorMap[fullKey];
    if (!err) return '';
    if (
      submitAttempted ||
      revealedErrorTabs[tabKey] ||
      touchedFields[fullKey] ||
      validationByTab.immediateConflict[tabKey]
    ) {
      return err;
    }
    return '';
  };

  const currentTab = tabs[activeTabIndex] || tabs[0];
  const currentTabAllErrors = validationByTab.allErrors[currentTab.key] || [];
  const isCurrentSectionComplete = currentTabAllErrors.length === 0;
  const allTabsZeroErrors = tabs.every(
    (t) => (validationByTab.allErrors[t.key] || []).length === 0
  );

  // Sequential unlock ceiling: tab (i + 1) unlocks only when tabs 0..i all have 0 errors
  const highestUnlockedIndex = useMemo(() => {
    let unlocked = 0;
    for (let i = 0; i < tabs.length - 1; i += 1) {
      if ((validationByTab.allErrors[tabs[i].key] || []).length === 0) {
        unlocked = i + 1;
      } else {
        break;
      }
    }
    return unlocked;
  }, [tabs, validationByTab.allErrors]);

  // Lock next tabs just like the Next button until completing the current tab with 0 errors
  const handleTabClick = (targetIdx) => {
    if (targetIdx === activeTabIndex) return;
    if (!isCurrentSectionComplete || targetIdx > highestUnlockedIndex) {
      setRevealedErrorTabs((prev) => ({ ...prev, [currentTab.key]: true }));
      return;
    }
    setActiveTabIndex(targetIdx);
  };

  const handleNextSection = () => {
    if (!isCurrentSectionComplete) {
      setRevealedErrorTabs((prev) => ({ ...prev, [currentTab.key]: true }));
      return;
    }
    if (activeTabIndex < tabs.length - 1) {
      setActiveTabIndex(activeTabIndex + 1);
    }
  };

  const updatePersonField = (tabKey, memberIdx, field, rawValue) => {
    const value =
      field === 'whatsapp' ? formatSriLankaLocalDisplay(rawValue) : rawValue;

    markFieldTouched(`${tabKey}.${field}`);

    if (serverConflicts.generalError) {
      setServerConflicts((prev) => ({ ...prev, generalError: '' }));
    }

    if (tabKey === 'leader') {
      setLeaderData((prev) => ({ ...prev, [field]: value }));
    } else {
      setExtraMembers((prev) =>
        prev.map((item, idx) => (idx === memberIdx ? { ...item, [field]: value } : item))
      );
    }
  };

  const handleSubmitRegistration = async (e) => {
    e.preventDefault();
    if (isSubmitting || !regStatus.isOpen) return;

    setSubmitAttempted(true);
    const allRevealed = Object.fromEntries(tabs.map((t) => [t.key, true]));
    setRevealedErrorTabs(allRevealed);

    // Strictly require 0 errors across all active tabs before invoking atomic RPC
    const firstErrIdx = tabs.findIndex(
      (t) => (validationByTab.allErrors[t.key] || []).length > 0
    );
    if (firstErrIdx !== -1) {
      setActiveTabIndex(firstErrIdx);
      return;
    }

    const activeCount = Math.min(5, Math.max(3, Number(teamData.memberCount) || 3));
    const payload = {
      teamName: teamData.teamName.trim(),
      memberCount: activeCount,
      university: teamData.university,
      sameUniversityConfirmed: teamData.sameUniversityConfirmed,
      leader: {
        name: leaderData.name.trim(),
        whatsapp: normalizeSriLankaWhatsAppE164(leaderData.whatsapp),
        email: leaderData.email.trim().toLowerCase(),
        ieeeNumber: leaderData.ieeeNumber.trim(),
      },
      members: extraMembers.slice(0, activeCount - 1).map((m, idx) => ({
        slotNumber: idx + 2,
        name: m.name.trim(),
        whatsapp: normalizeSriLankaWhatsAppE164(m.whatsapp),
        email: m.email.trim().toLowerCase(),
        ieeeNumber: m.ieeeNumber.trim(),
      })),
    };

    setIsSubmitting(true);
    setServerConflicts((prev) => ({ ...prev, generalError: '' }));

    try {
      const dbResult = await submitRegistrationToDB(payload);

      if (!dbResult.ok) {
        const dupTeam = dbResult.duplicateTeamName
          ? payload.teamName.toLowerCase()
          : '';
        const dupEmails = (dbResult.duplicateEmails || []).map((em) =>
          em.trim().toLowerCase()
        );
        const dupPhones = dbResult.duplicatePhones || [];

        setServerConflicts({
          duplicateTeamName: dupTeam,
          duplicateEmails: dupEmails,
          duplicatePhones: dupPhones,
          generalError: dbResult.errorMessage || '',
        });

        if (dupTeam) {
          setActiveTabIndex(0);
        } else if (dupEmails.length > 0) {
          if (dupEmails.includes(payload.leader.email.toLowerCase())) {
            setActiveTabIndex(1);
          } else {
            const memberHitIdx = payload.members.findIndex((m) =>
              dupEmails.includes(m.email.toLowerCase())
            );
            setActiveTabIndex(memberHitIdx !== -1 ? memberHitIdx + 2 : 1);
          }
        } else if (dupPhones.length > 0) {
          if (dupPhones.includes(payload.leader.whatsapp)) {
            setActiveTabIndex(1);
          } else {
            const phoneHitIdx = payload.members.findIndex((m) =>
              dupPhones.includes(m.whatsapp)
            );
            setActiveTabIndex(phoneHitIdx !== -1 ? phoneHitIdx + 2 : 1);
          }
        }
        return;
      }

      await sendConfirmationEmails(payload);
      setConfirmedTeamName(payload.teamName);
    } catch {
      setServerConflicts((prev) => ({
        ...prev,
        generalError:
          'Unable to complete registration transmission right now. Please try again.',
      }));
    } finally {
      setIsSubmitting(false);
    }
  };

  // Errors to display in the top-of-dialog banner for the active tab (plus any other incomplete tabs)
  const activeBannerErrors = validationByTab.liveFieldErrors[currentTab.key] || [];
  const isFinalTab = activeTabIndex === tabs.length - 1;

  const otherIncompleteTabs = tabs.filter(
    (t, idx) =>
      idx !== activeTabIndex &&
      (isFinalTab ||
        submitAttempted ||
        revealedErrorTabs[t.key] ||
        validationByTab.immediateConflict[t.key]) &&
      (validationByTab.allErrors[t.key] || []).length > 0
  );

  const selectedUniversityLabel = teamData.university || 'Selected University';
  const currentPerson =
    currentTab.key === 'leader'
      ? leaderData
      : currentTab.memberIdx !== undefined
      ? extraMembers[currentTab.memberIdx]
      : null;

  const teamNameErr = getInlineFieldError('team', 'teamName');
  const teamUniErr = getInlineFieldError('team', 'university');
  const sameUniErr = getInlineFieldError('team', 'sameUniversityConfirmed');

  const personNameErr = currentPerson ? getInlineFieldError(currentTab.key, 'name') : '';
  const personPhoneErr = currentPerson
    ? getInlineFieldError(currentTab.key, 'whatsapp')
    : '';
  const personEmailErr = currentPerson
    ? getInlineFieldError(currentTab.key, 'email')
    : '';
  const personIeeeErr = currentPerson
    ? getInlineFieldError(currentTab.key, 'ieeeNumber')
    : '';

  return (
    <>
      {/* Minimal Big-Type Editorial Registration Anchor (Synced Live With Supabase Milestone 01) */}
      <div className="register-monograph-stage">
        <h2
          id="register-heading"
          className={`register-big-headline ${regStatus.isOpen ? '' : 'is-muted'}`}
        >
          {regStatus.headlinePrefix} <span>{regStatus.headlineAccent}</span>
        </h2>

        <div className="register-cta-wrap">
          {regStatus.isOpen ? (
            <button
              type="button"
              ref={openTriggerRef}
              className="btn-amber-solid register-hero-cta"
              onClick={handleOpenModal}
            >
              <span>{regStatus.buttonLabel}</span>
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          ) : (
            <button
              type="button"
              className="register-disabled-pill"
              disabled
              aria-disabled="true"
            >
              <Clock size={15} aria-hidden="true" />
              <span>{regStatus.buttonLabel}</span>
            </button>
          )}
        </div>
      </div>

      {/* Interactive Multi-Tab Squad Registration Modal Dialog (Portaled to document.body above all sections) */}
      {modalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            className="reg-modal-backdrop"
            role="presentation"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !isSubmitting) {
                handleCloseModal();
              }
            }}
          >
            <div
              ref={dialogRef}
              className="reg-modal-dialog"
              role="dialog"
              aria-modal="true"
              aria-labelledby="reg-modal-title"
            >
              {/* Modal Top Header */}
              <div className="reg-modal-header">
                <div>
                  <div className="reg-modal-eyebrow">
                    SQUAD ENROLLMENT <span className="spec-eyebrow-slash">//</span> SILICON PULSE
                    V2.0
                  </div>
                  <h3 id="reg-modal-title" className="reg-modal-title">
                    {confirmedTeamName ? 'REGISTRATION CONFIRMED' : 'REGISTER YOUR SQUAD'}
                  </h3>
                </div>

                <button
                  type="button"
                  ref={closeBtnRef}
                  className="privacy-modal-close-x"
                  aria-label="Close squad registration dialog"
                  disabled={isSubmitting}
                  onClick={handleCloseModal}
                >
                  &times;
                </button>
              </div>

              {confirmedTeamName ? (
                /* Confirmation State (Success Screen inside Modal) */
                <div className="reg-confirmation-screen" role="status" aria-live="polite">
                  <div className="reg-confirm-icon" aria-hidden="true">
                    <CheckCircle2 size={34} />
                  </div>

                  <p className="reg-confirm-message">
                    thank you for registering Silicon Pulse V 2.0 and you are successfully
                    registered as <strong>{confirmedTeamName}</strong>
                  </p>

                  <button
                    type="button"
                    className="btn-amber-solid reg-confirm-done-btn"
                    onClick={handleCloseModal}
                  >
                    Done
                  </button>
                </div>
              ) : (
                /* Multi-Tab Form Flow */
                <form className="reg-modal-form" onSubmit={handleSubmitRegistration} noValidate>
                  {/* Pinned Top-of-Dialog Real-Time Validation Banner */}
                  {(activeBannerErrors.length > 0 ||
                    otherIncompleteTabs.length > 0 ||
                    serverConflicts.generalError) && (
                    <div className="reg-top-dialog-error-bar" role="alert">
                      <div className="reg-error-banner-head">
                        <AlertCircle size={15} aria-hidden="true" />
                        <span>
                          {activeBannerErrors.length > 0
                            ? `Resolve ${currentTab.label} validation issues:`
                            : 'Complete remaining tabs with 0 errors to unlock Submit:'}
                        </span>
                      </div>
                      <ul className="reg-error-list">
                        {serverConflicts.generalError && (
                          <li>{serverConflicts.generalError}</li>
                        )}
                        {activeBannerErrors.map((errText) => (
                          <li key={errText}>{errText}</li>
                        ))}
                        {activeBannerErrors.length === 0 &&
                          otherIncompleteTabs.map((incTab) => (
                            <li key={incTab.key}>
                              <strong>{incTab.label}:</strong>{' '}
                              {(validationByTab.allErrors[incTab.key] || [])[0]}
                            </li>
                          ))}
                      </ul>
                    </div>
                  )}

                  {/* Dynamic Section Tab Bar — Next tabs locked until current tab has 0 errors */}
                  <div
                    className="reg-tablist"
                    role="tablist"
                    aria-label="Squad registration sections"
                  >
                    {tabs.map((tab, idx) => {
                      const isSelected = idx === activeTabIndex;
                      const isTabLocked =
                        !isSelected &&
                        (!isCurrentSectionComplete || idx > highestUnlockedIndex);
                      const tabErrList = validationByTab.allErrors[tab.key] || [];
                      const tabLiveErrList = validationByTab.liveFieldErrors[tab.key] || [];
                      const tabHasVisibleErrors =
                        tabLiveErrList.length > 0 ||
                        ((isFinalTab ||
                          submitAttempted ||
                          revealedErrorTabs[tab.key] ||
                          validationByTab.immediateConflict[tab.key]) &&
                          tabErrList.length > 0);

                      return (
                        <button
                          key={tab.key}
                          type="button"
                          role="tab"
                          id={`reg-tab-${tab.key}`}
                          disabled={isTabLocked}
                          aria-selected={isSelected}
                          aria-disabled={isTabLocked}
                          aria-controls={`reg-panel-${tab.key}`}
                          title={
                            isTabLocked
                              ? 'Complete the current tab (0 errors) to unlock'
                              : `Switch to ${tab.label}`
                          }
                          className={`reg-tab-btn ${isSelected ? 'is-active' : ''} ${
                            isTabLocked ? 'is-locked' : ''
                          } ${tabHasVisibleErrors ? 'has-error' : ''}`}
                          onClick={() => handleTabClick(idx)}
                        >
                          <span>{tab.label}</span>
                          {isTabLocked ? (
                            <Lock size={11} className="reg-tab-lock-icon" aria-hidden="true" />
                          ) : (
                            tabHasVisibleErrors && (
                              <span
                                className="reg-tab-error-dot"
                                title="This section has validation issues"
                                aria-label="(has validation errors)"
                              />
                            )
                          )}
                        </button>
                      );
                    })}
                  </div>

                  {/* Scrollable Tab Panel Body with Side Techie Scrollbar */}
                  <div
                    id={`reg-panel-${currentTab.key}`}
                    role="tabpanel"
                    aria-labelledby={`reg-tab-${currentTab.key}`}
                    className="reg-modal-body techie-dialog-scroll"
                  >
                    {currentTab.key === 'team' ? (
                      /* TAB 1: TEAM */
                      <div className="reg-fields-stack">
                        <div className="reg-field">
                          <label htmlFor="reg-team-name" className="reg-label">
                            TEAM NAME <span className="reg-req">*</span>
                          </label>
                          <input
                            id="reg-team-name"
                            type="text"
                            maxLength={60}
                            aria-invalid={Boolean(teamNameErr)}
                            className={`reg-input ${teamNameErr ? 'is-invalid' : ''}`}
                            placeholder="e.g. Salvage Voltron"
                            autoComplete="off"
                            value={teamData.teamName}
                            onBlur={() => markFieldTouched('team.teamName')}
                            onChange={(e) => {
                              markFieldTouched('team.teamName');
                              setTeamData((prev) => ({
                                ...prev,
                                teamName: e.target.value,
                              }));
                            }}
                          />
                          {teamNameErr && (
                            <span className="reg-field-error">{teamNameErr}</span>
                          )}
                        </div>

                        <div className="reg-field">
                          <span id="reg-member-count-label" className="reg-label">
                            MEMBER COUNT <span className="reg-req">*</span>
                          </span>
                          <div
                            className="reg-count-stepper"
                            role="group"
                            aria-labelledby="reg-member-count-label"
                          >
                            {MEMBER_COUNT_OPTIONS.map((countOpt) => {
                              const isSelectedCount =
                                Number(teamData.memberCount) === countOpt;
                              return (
                                <button
                                  key={countOpt}
                                  type="button"
                                  aria-pressed={isSelectedCount}
                                  className={`reg-stepper-btn ${
                                    isSelectedCount ? 'is-selected' : ''
                                  }`}
                                  onClick={() =>
                                    setTeamData((prev) => ({
                                      ...prev,
                                      memberCount: countOpt,
                                    }))
                                  }
                                >
                                  {countOpt} Members
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <div className="reg-field">
                          <label htmlFor="reg-team-university" className="reg-label">
                            TEAM UNIVERSITY <span className="reg-req">*</span>
                          </label>
                          <select
                            id="reg-team-university"
                            aria-invalid={Boolean(teamUniErr)}
                            className={`reg-select ${teamUniErr ? 'is-invalid' : ''}`}
                            value={teamData.university}
                            onBlur={() => markFieldTouched('team.university')}
                            onChange={(e) => {
                              markFieldTouched('team.university');
                              setTeamData((prev) => ({
                                ...prev,
                                university: e.target.value,
                              }));
                            }}
                          >
                            <option value="">Select University...</option>
                            {universitiesList.map((uni) => (
                              <option key={uni} value={uni}>
                                {uni}
                              </option>
                            ))}
                          </select>
                          {teamUniErr && (
                            <span className="reg-field-error">{teamUniErr}</span>
                          )}
                        </div>

                        <div>
                          <label
                            className={`reg-checkbox-row ${sameUniErr ? 'is-invalid' : ''}`}
                            htmlFor="reg-same-uni-confirm"
                          >
                            <input
                              id="reg-same-uni-confirm"
                              type="checkbox"
                              aria-invalid={Boolean(sameUniErr)}
                              className="reg-checkbox-input"
                              checked={teamData.sameUniversityConfirmed}
                              onChange={(e) => {
                                markFieldTouched('team.sameUniversityConfirmed');
                                setTeamData((prev) => ({
                                  ...prev,
                                  sameUniversityConfirmed: e.target.checked,
                                }));
                              }}
                            />
                            <span className="reg-checkbox-text">
                              I confirm that every member in this team belongs to the same
                              university.
                            </span>
                          </label>
                          {sameUniErr && (
                            <span className="reg-field-error">{sameUniErr}</span>
                          )}
                        </div>
                      </div>
                    ) : (
                      /* TAB 2 (TEAM LEADER) & TABS 3..N (TEAM MEMBER {N}) */
                      <div className="reg-fields-stack">
                        <div className="reg-person-subheader">
                          <div className="reg-person-role-tag">{currentTab.heading}</div>
                          <div className="reg-person-uni-line">
                            Student from <span>{selectedUniversityLabel}</span>
                          </div>
                        </div>

                        <div className="reg-field">
                          <label
                            htmlFor={`reg-${currentTab.key}-name`}
                            className="reg-label"
                          >
                            NAME <span className="reg-req">*</span>
                          </label>
                          <input
                            id={`reg-${currentTab.key}-name`}
                            type="text"
                            maxLength={80}
                            aria-invalid={Boolean(personNameErr)}
                            className={`reg-input ${personNameErr ? 'is-invalid' : ''}`}
                            placeholder="Full name"
                            value={currentPerson?.name || ''}
                            onBlur={() => markFieldTouched(`${currentTab.key}.name`)}
                            onChange={(e) =>
                              updatePersonField(
                                currentTab.key,
                                currentTab.memberIdx,
                                'name',
                                e.target.value
                              )
                            }
                          />
                          {personNameErr && (
                            <span className="reg-field-error">{personNameErr}</span>
                          )}
                        </div>

                        <div className="reg-two-col-fields">
                          <div className="reg-field">
                            <label
                              htmlFor={`reg-${currentTab.key}-whatsapp`}
                              className="reg-label"
                            >
                              WHATSAPP NUMBER <span className="reg-req">*</span>
                            </label>
                            <div
                              className={`reg-phone-group ${
                                personPhoneErr ? 'is-invalid' : ''
                              }`}
                            >
                              <span className="reg-phone-prefix" aria-hidden="true">
                                +94
                              </span>
                              <input
                                id={`reg-${currentTab.key}-whatsapp`}
                                type="tel"
                                inputMode="numeric"
                                aria-invalid={Boolean(personPhoneErr)}
                                className="reg-phone-input"
                                placeholder="77 123 4567"
                                value={currentPerson?.whatsapp || ''}
                                onBlur={() =>
                                  markFieldTouched(`${currentTab.key}.whatsapp`)
                                }
                                onChange={(e) =>
                                  updatePersonField(
                                    currentTab.key,
                                    currentTab.memberIdx,
                                    'whatsapp',
                                    e.target.value
                                  )
                                }
                              />
                            </div>
                            {personPhoneErr && (
                              <span className="reg-field-error">{personPhoneErr}</span>
                            )}
                          </div>

                          <div className="reg-field">
                            <label
                              htmlFor={`reg-${currentTab.key}-ieee`}
                              className="reg-label"
                            >
                              IEEE MEMBERSHIP NUMBER{' '}
                              <span className="reg-opt">(OPTIONAL)</span>
                            </label>
                            <input
                              id={`reg-${currentTab.key}-ieee`}
                              type="text"
                              inputMode="numeric"
                              maxLength={10}
                              aria-invalid={Boolean(personIeeeErr)}
                              className={`reg-input ${personIeeeErr ? 'is-invalid' : ''}`}
                              placeholder="e.g. 98765432"
                              value={currentPerson?.ieeeNumber || ''}
                              onBlur={() =>
                                markFieldTouched(`${currentTab.key}.ieeeNumber`)
                              }
                              onChange={(e) =>
                                updatePersonField(
                                  currentTab.key,
                                  currentTab.memberIdx,
                                  'ieeeNumber',
                                  e.target.value
                                )
                              }
                            />
                            {personIeeeErr && (
                              <span className="reg-field-error">{personIeeeErr}</span>
                            )}
                          </div>
                        </div>

                        <div className="reg-field">
                          <label
                            htmlFor={`reg-${currentTab.key}-email`}
                            className="reg-label"
                          >
                            EMAIL <span className="reg-req">*</span>
                          </label>
                          <input
                            id={`reg-${currentTab.key}-email`}
                            type="email"
                            aria-invalid={Boolean(personEmailErr)}
                            className={`reg-input ${personEmailErr ? 'is-invalid' : ''}`}
                            placeholder="student@university.ac.lk"
                            value={currentPerson?.email || ''}
                            onBlur={() => markFieldTouched(`${currentTab.key}.email`)}
                            onChange={(e) =>
                              updatePersonField(
                                currentTab.key,
                                currentTab.memberIdx,
                                'email',
                                e.target.value
                              )
                            }
                          />
                          {personEmailErr && (
                            <span className="reg-field-error">{personEmailErr}</span>
                          )}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Modal Bottom Navigation — Next locked until current tab has 0 errors; Submit locked until ALL tabs have 0 errors */}
                  <div className="reg-modal-footer">
                    <div className="reg-footer-left">
                      {activeTabIndex > 0 ? (
                        <button
                          type="button"
                          className="reg-nav-secondary-btn"
                          disabled={isSubmitting}
                          onClick={() => setActiveTabIndex(activeTabIndex - 1)}
                        >
                          <ArrowLeft size={14} aria-hidden="true" />
                          <span>Previous</span>
                        </button>
                      ) : (
                        <span className="reg-step-counter">
                          TAB {String(activeTabIndex + 1).padStart(2, '0')} /{' '}
                          {String(tabs.length).padStart(2, '0')}
                        </span>
                      )}
                    </div>

                    <div className="reg-footer-right">
                      {!isFinalTab ? (
                        <button
                          type="button"
                          disabled={!isCurrentSectionComplete}
                          aria-disabled={!isCurrentSectionComplete}
                          title={
                            isCurrentSectionComplete
                              ? 'Proceed to next section'
                              : 'Complete all required fields in this tab (0 errors) to unlock Next'
                          }
                          className={`reg-next-btn ${
                            isCurrentSectionComplete ? 'is-ready' : 'is-locked'
                          }`}
                          onClick={handleNextSection}
                        >
                          {!isCurrentSectionComplete && (
                            <Lock size={13} aria-hidden="true" />
                          )}
                          <span>Next</span>
                          <ArrowRight size={14} aria-hidden="true" />
                        </button>
                      ) : (
                        <button
                          type="submit"
                          disabled={isSubmitting || !allTabsZeroErrors}
                          aria-disabled={isSubmitting || !allTabsZeroErrors}
                          title={
                            allTabsZeroErrors
                              ? 'Submit squad registration'
                              : 'Resolve all errors across every tab (0 errors) to unlock Submit Registration'
                          }
                          className={`reg-submit-btn ${
                            allTabsZeroErrors ? 'is-ready' : 'is-locked'
                          }`}
                        >
                          {isSubmitting ? (
                            <>
                              <Loader2
                                size={15}
                                className="reg-spin-icon"
                                aria-hidden="true"
                              />
                              <span>Submitting...</span>
                            </>
                          ) : (
                            <>
                              {!allTabsZeroErrors && (
                                <Lock size={13} aria-hidden="true" />
                              )}
                              <span>Submit Registration</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>
                </form>
              )}
            </div>
          </div>,
          document.body
        )}
    </>
  );
}
