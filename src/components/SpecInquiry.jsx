import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Phone, MessageSquare, Mail, MapPin, Send, X, CheckCircle2, ExternalLink } from 'lucide-react';
import { translations, getTranslation, formatTransferredNotes, formatWaMessage } from '../i18n/translations';
import { sendInquiryNotification } from '../services/telegram';
import { PHONE_DISPLAY, PHONE_TEL, WHATSAPP_NUMBER, EMAIL, MAPS_URL } from '../config/contact';

// An untouched city field holds some language's default — show it in the current language instead
const DEFAULT_CITIES = Object.values(translations).map(l => l.defaultCity);

// File + visualizer preview together must stay under Vercel's 4.5 MB request body cap
const MAX_ATTACHMENTS_BASE64_LENGTH = 4_400_000;

// Returns the first problem per field as a translation key; an empty object means the form can go out
function validateInquiry({ name, phone, email, city }) {
  const errors = {};
  if (!name?.trim()) errors.name = 'errName';
  if ((phone || '').replace(/\D/g, '').length < 6) errors.phone = 'errPhone';
  if (email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'errEmail';
  if (!city?.trim()) errors.city = 'errCity';
  return errors;
}

export default function SpecInquiry({ lang, transferredSpec, requestedMedium, onShowToast }) {
  const t = getTranslation(lang);

  const [formData, setFormData] = useState(() => {
    try {
      const saved = typeof window !== 'undefined' ? localStorage.getItem('vector_hub_inquiry_draft') : null;
      if (saved) {
        return JSON.parse(saved);
      }
    } catch {
      // ignore JSON parse error
    }
    return {
      name: '',
      company: '',
      email: '',
      phone: '',
      city: t.defaultCity,
      medium: 'letters',
      notes: ''
    };
  });
  const fileInputRef = useRef(null);
  const notesRef = useRef(null);
  const langRef = useRef(lang);
  useEffect(() => {
    langRef.current = lang;
  }, [lang]);
  const localizedForm = DEFAULT_CITIES.includes(formData.city) ? { ...formData, city: t.defaultCity } : formData;
  const [attachedFile, setAttachedFile] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  // Render of the 3D visualizer that came with the spec (kept in memory only — too big for the draft)
  const [visualPreview, setVisualPreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({}); // field name → translation key

  // Sync state when a Discipline card requests a quote for a specific medium
  useEffect(() => {
    if (!requestedMedium?.medium) return;
    const timer = setTimeout(() => {
      setSubmitted(false);
      if (requestedMedium.preview) setVisualPreview({ ...requestedMedium.preview, name: 'vector-hub-sign.jpg' });
      setFormData((prev) => {
        const updated = { ...prev, medium: requestedMedium.medium };
        if (requestedMedium.brand) {
          // One sign-text line on top of whatever the client already wrote; a new name replaces the old line
          const labels = Object.values(translations).map((l) => `${l.signTextLabel}: `);
          const rest = (prev.notes || '').split('\n').filter((line) => !labels.some((l) => line.startsWith(l)));
          updated.notes = [`${translations[langRef.current].signTextLabel}: ${requestedMedium.brand}`, ...rest].join('\n').trimEnd();
        }
        try {
          localStorage.setItem('vector_hub_inquiry_draft', JSON.stringify(updated));
        } catch {
          // ignore storage error
        }
        return updated;
      });
    }, 0);
    return () => clearTimeout(timer);
  }, [requestedMedium]);

  // Sync state only when a new transferredSpec arrives — switching language must not overwrite user edits
  useEffect(() => {
    if (!transferredSpec) return;

    const timer = setTimeout(() => {
      setSubmitted(false);
      setVisualPreview(transferredSpec.previewImage || null);
      setFormData(prev => {
        const updated = {
          ...prev,
          medium: transferredSpec.productType || prev.medium,
          notes: formatTransferredNotes(langRef.current, transferredSpec)
        };
        try {
          localStorage.setItem('vector_hub_inquiry_draft', JSON.stringify(updated));
        } catch {
          // ignore storage error
        }
        return updated;
      });
    }, 0);

    return () => clearTimeout(timer);
  }, [transferredSpec]);

  // Grow the notes field to fit its text (the transferred 3D spec runs to a dozen lines); rows=4 stays the minimum
  useLayoutEffect(() => {
    const el = notesRef.current;
    if (!el) return;
    el.style.height = 'auto';
    if (el.scrollHeight > el.clientHeight) el.style.height = `${el.scrollHeight + 2}px`;
  }, [formData.notes]);

  const handleChange = (e) => {
    const { name } = e.target;
    const updated = { ...formData, [name]: e.target.value };
    setFormData(updated);
    if (errors[name]) setErrors(({ [name]: _fixed, ...rest }) => rest);
    try {
      localStorage.setItem('vector_hub_inquiry_draft', JSON.stringify(updated));
    } catch {
      // ignore storage error
    }
  };

  const processFile = (file) => {
    if (!file) return;

    // Must match MAX_FILE_BASE64_LENGTH in api/inquiry.js (Vercel 4.5 MB body cap)
    const MAX_SIZE_MB = 3;
    if (file.size > MAX_SIZE_MB * 1024 * 1024) {
      onShowToast(`⚠️ ${t.fileTooLarge}`);
      if (fileInputRef.current) fileInputRef.current.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const fileInfo = {
        name: file.name,
        type: file.type || 'application/octet-stream',
        size: file.size,
        base64: reader.result
      };
      setAttachedFile(fileInfo);
      onShowToast(t('toastFileAttached', { name: file.name }));
    };
    reader.onerror = () => {
      onShowToast(`⚠️ ${t.fileReadError}`);
    };
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (e) => {
    const file = e.target.files && e.target.files[0];
    processFile(file);
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    processFile(file);
  };

  const handleClearFile = (e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setAttachedFile(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateInquiry(localizedForm);
    setErrors(found);
    const firstInvalid = ['name', 'email', 'phone', 'city'].find((f) => found[f]);
    if (firstInvalid) {
      document.getElementById(`inquiry-${firstInvalid}`)?.focus();
      return;
    }
    setIsSubmitting(true);

    try {
      // A near-limit blueprint takes priority over the preview; the notes still describe the sign
      const fileLength = attachedFile ? attachedFile.base64.length : 0;
      const sendPreview = visualPreview && fileLength + visualPreview.dataUrl.length <= MAX_ATTACHMENTS_BASE64_LENGTH;
      const payload = {
        ...localizedForm,
        fileAttached: attachedFile ? attachedFile.name : null,
        fileName: attachedFile ? attachedFile.name : null,
        fileType: attachedFile ? attachedFile.type : null,
        fileData: attachedFile ? attachedFile.base64 : null,
        previewName: sendPreview ? visualPreview.name : null,
        previewData: sendPreview ? visualPreview.dataUrl : null
      };

      const result = await sendInquiryNotification(payload);

      if (result.success) {
        if (result.simulated) {
          onShowToast(t.toastOrderSimulated);
        } else {
          onShowToast(t.telegramSuccess || '⚡ შეკვეთა გადაეცა Vector Hub-ის საინჟინრო განყოფილებას თბილისში.');
        }

        const resetForm = {
          name: '',
          company: '',
          email: '',
          phone: '',
          city: t.defaultCity,
          medium: 'letters',
          notes: ''
        };
        setFormData(resetForm);
        setAttachedFile(null);
        setVisualPreview(null);
        setSubmitted(true);
        if (fileInputRef.current) fileInputRef.current.value = '';
        try {
          localStorage.removeItem('vector_hub_inquiry_draft');
        } catch {
          // ignore
        }
      } else {
        // Keep the draft intact so the client can resend or switch to WhatsApp without retyping
        onShowToast(result.code === 'file_too_large' ? `⚠️ ${t.fileTooLarge}` : t.telegramError);
      }
    } catch (err) {
      console.error('Error submitting inquiry:', err);
      onShowToast(t.telegramError);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleWhatsAppSend = () => {
    const message = formatWaMessage(lang, localizedForm);

    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer');
    onShowToast(t.toastWaOpened);
  };

  // Messages follow the site's language, unlike the browser's own validation bubbles
  const errorProps = (field) => (errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `inquiry-${field}-error` }
    : {});
  const errorText = (field) => errors[field] && (
    <p className="form-error" id={`inquiry-${field}-error`}>{t[errors[field]]}</p>
  );

  return (
    <section className="section-block" id="inquiry">
      <div className="container">
        {/* Section Header */}
        <div className="section-header-editorial">
          <div className="editorial-tag">{t.inquiryTag}</div>
          <div>
            <h2 className="editorial-headline">
              {t.inquiryTitle}
            </h2>
            <p className="editorial-sub">
              {t.inquirySub}
            </p>
          </div>
        </div>

        {/* Layout */}
        <div className="inquiry-grid">
          {/* Left: Swiss Inquiry Form or Confirmation */}
          {submitted ? (
            <div className="hairline-box inquiry-success-card" role="status" aria-live="polite">
              <CheckCircle2 size={32} className="inquiry-success-icon" />
              <h3 className="inquiry-success-title">{t.inquirySuccessTitle}</h3>
              <p className="inquiry-success-desc">{t.inquirySuccessDesc}</p>
              <button
                type="button"
                className="btn-swiss btn-swiss-solid"
                onClick={() => setSubmitted(false)}
              >
                {t.inquiryNewBtn}
              </button>
            </div>
          ) : (
          <form className="inquiry-form" onSubmit={handleSubmit} noValidate>
            {/* Honeypot — invisible to people, bots fill it and the API discards the request */}
            <input
              type="text"
              name="website"
              className="form-honeypot"
              tabIndex={-1}
              autoComplete="off"
              aria-hidden="true"
              value={formData.website || ''}
              onChange={handleChange}
            />
            <div className="form-row-2">
              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-name">{t.formName}</label>
                <input
                  id="inquiry-name"
                  type="text"
                  name="name"
                  className="swiss-input"
                  required
                  placeholder={t.placeholderName}
                  autoComplete="name"
                  value={formData.name}
                  onChange={handleChange}
                  {...errorProps('name')}
                />
                {errorText('name')}
              </div>
              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-company">
                  {t.formCompany} <span className="form-optional-tag">({t.optionalTag})</span>
                </label>
                <input
                  id="inquiry-company"
                  type="text"
                  name="company"
                  className="swiss-input"
                  placeholder={t.placeholderCompany}
                  autoComplete="organization"
                  value={formData.company}
                  onChange={handleChange}
                />
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-email">
                  {t.formEmail} <span className="form-optional-tag">({t.optionalTag})</span>
                </label>
                <input
                  id="inquiry-email"
                  type="email"
                  name="email"
                  className="swiss-input"
                  placeholder="info@company.ge"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  {...errorProps('email')}
                />
                {errorText('email')}
              </div>
              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-phone">{t.formPhone}</label>
                <input
                  id="inquiry-phone"
                  type="tel"
                  name="phone"
                  className="swiss-input"
                  required
                  placeholder="+995 599 00 00 00"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  {...errorProps('phone')}
                />
                {errorText('phone')}
              </div>
            </div>

            <div className="form-row-2">
              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-medium">{t.formMedium}</label>
                <select
                  id="inquiry-medium"
                  name="medium"
                  className="swiss-input"
                  value={formData.medium}
                  onChange={handleChange}
                >
                  <option value="letters">{t.d1Title}</option>
                  <option value="lightbox">{t.d2Title}</option>
                  <option value="billboard">{t.d4Title}</option>
                  <option value="print">{t.d3Title}</option>
                  <option value="turnkey">{t.optionTurnkey}</option>
                </select>
              </div>

              <div className="form-group-block">
                <label className="form-label-mono" htmlFor="inquiry-city">{t.formCity}</label>
                <input
                  id="inquiry-city"
                  type="text"
                  name="city"
                  className="swiss-input"
                  required
                  placeholder={t.placeholderCity}
                  value={localizedForm.city}
                  onChange={handleChange}
                  {...errorProps('city')}
                />
                {errorText('city')}
              </div>
            </div>

            {/* Vector Blueprint File Attachment */}
            <div className="form-group-block">
              <span className="form-label-mono">{t.formFiles}</span>
              <label
                className={`file-dropzone-minimal ${isDragOver ? 'drag-over' : ''}`}
                data-cursor-text="UPLOAD FILE"
                htmlFor="inquiry-file-upload"
                onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={handleFileDrop}
              >
                <input
                  id="inquiry-file-upload"
                  ref={fileInputRef}
                  type="file"
                  accept=".ai,.dxf,.pdf,.eps,.dwg,.png,.jpg,.jpeg,.svg,.zip"
                  hidden
                  onChange={handleFileUpload}
                />
                {attachedFile ? (
                  <div className="file-attached-pill">
                    <span className="file-attached-name">
                      {t.fileAttachedBadge} {attachedFile.name} ({(attachedFile.size / 1024).toFixed(0)} KB)
                    </span>
                    <button
                      type="button"
                      className="file-clear-btn"
                      onClick={handleClearFile}
                      title={t.removeFileBtn || 'Remove file'}
                      data-cursor-text="REMOVE"
                    >
                      <X size={13} />
                    </button>
                  </div>
                ) : (
                  <span>{t.dropzoneText}<span className="dropzone-span">{t.dropzoneBrowse}</span></span>
                )}
              </label>
            </div>

            {visualPreview && (
              <div className="form-group-block">
                <span className="form-label-mono">{t.formVisualPreview}</span>
                <div className="visual-preview-pill">
                  <img src={visualPreview.dataUrl} alt={t.formVisualPreview} className="visual-preview-thumb" />
                  <span className="file-attached-name">{t.visualPreviewHint}</span>
                  <button
                    type="button"
                    className="file-clear-btn"
                    onClick={() => setVisualPreview(null)}
                    title={t.removeVisualPreviewBtn}
                    aria-label={t.removeVisualPreviewBtn}
                    data-cursor-text="REMOVE"
                  >
                    <X size={13} />
                  </button>
                </div>
              </div>
            )}

            <div className="form-group-block">
              <label className="form-label-mono" htmlFor="inquiry-notes">{t.formNotes}</label>
              <textarea
                id="inquiry-notes"
                ref={notesRef}
                name="notes"
                rows="4"
                className="swiss-input"
                placeholder={t.placeholderNotes}
                value={formData.notes}
                onChange={handleChange}
              ></textarea>
            </div>

            {/* Dual CTA: Official CAD Dispatch + Direct Instant WhatsApp */}
            <div className="form-cta-row">
              <button
                type="submit"
                className="btn-swiss btn-swiss-solid"
                disabled={isSubmitting}
                data-cursor-text="SEND SPEC"
              >
                <Send size={15} />
                <span>{isSubmitting ? t.submittingBtn : t.submitBtn}</span>
              </button>

              <button
                type="button"
                className="btn-swiss whatsapp-cta-btn"
                onClick={handleWhatsAppSend}
              >
                <MessageSquare size={15} />
                <span>{t.whatsappBtn}</span>
              </button>
            </div>
          </form>
          )}

          {/* Right: Direct Studio Desk & Tbilisi Hub */}
          <div className="desk-column">
            <div className="hairline-box">
              <div className="desk-eyebrow">
                {t.directCommTitle}
              </div>
              <h3 className="desk-title">
                {t.deskTitle}
              </h3>
              <p className="desk-desc">
                {t.deskDesc}
              </p>

              <div className="desk-contacts">
                <div className="desk-contact-row">
                  <Phone size={16} />
                  <span>{t.hotlineLbl}: <a href={`tel:${PHONE_TEL}`} className="desk-link">{PHONE_DISPLAY}</a></span>
                </div>
                <div className="desk-contact-row">
                  <MessageSquare size={16} />
                  <span>{t.whatsappLbl}: <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer" className="desk-link">{PHONE_DISPLAY}</a></span>
                </div>
                <div className="desk-contact-row">
                  <Mail size={16} />
                  <span>{t.emailLbl}: <a href={`mailto:${EMAIL}`} className="desk-link">{EMAIL}</a></span>
                </div>
              </div>
            </div>

            <div className="hairline-box desk-address-box">
              <div className="desk-address-label">
                {t.addressLbl}
              </div>
              <div className="desk-address">
                <MapPin size={18} className="desk-address-icon" />
                <span>
                  <strong>VECTOR HUB GEORGIA</strong><br />
                  {t.addressVal}<br />
                  <a
                    href={MAPS_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="desk-map-link"
                  >
                    <span>{t.openInMaps}</span>
                    <ExternalLink size={12} />
                  </a>
                </span>
              </div>
              <div className="desk-hours">
                {t.hoursVal}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
