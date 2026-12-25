import React, { useState, useEffect, useRef } from 'react';
import { Phone, MessageSquare, Mail, MapPin, Clock, Paperclip, X, CheckCircle2, ChevronDown, ExternalLink } from 'lucide-react';
import { translations, getTranslation, formatSpec, formatWaMessage, mediumLabel, MEDIUMS } from '../i18n/translations';
import { sendInquiryNotification } from '../services/telegram';
import { shrinkPhoto } from '../utils/shrinkPhoto';
import { PHONE_DISPLAY, PHONE_TEL, WHATSAPP_NUMBER, EMAIL, MAPS_URL } from '../config/contact';

const DRAFT_KEY = 'vector_hub_inquiry_draft';

// An untouched city field holds some language's default — show it in the current language instead
const DEFAULT_CITIES = Object.values(translations).map(l => l.defaultCity);

// Must match MAX_FILE_BASE64_LENGTH and ALLOWED_FILE_EXTENSIONS in api/inquiry.js
const MAX_FILE_BYTES = 3 * 1024 * 1024;
const FILE_EXTENSIONS = ['.ai', '.dxf', '.pdf', '.eps', '.dwg', '.png', '.jpg', '.jpeg', '.svg', '.zip'];

// File + visualizer preview together must stay under Vercel's 4.5 MB request body cap
const MAX_ATTACHMENTS_BASE64_LENGTH = 4_400_000;

// spec: the sign the client set up on the site, { brandText, … }; it travels beside their own words, not in them
const emptyForm = (t) => ({ name: '', company: '', email: '', phone: '', city: t.defaultCity, medium: '', notes: '', spec: null });

function readDraft() {
  try {
    return JSON.parse(localStorage.getItem(DRAFT_KEY));
  } catch {
    return null;
  }
}

function saveDraft(form) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(form));
  } catch {
    // storage full or blocked: the form still works, only the draft is lost
  }
}

// Returns the first problem per field as a translation key; an empty object means the form can go out
function validateInquiry({ name, phone, email }) {
  const errors = {};
  if (!name?.trim()) errors.name = 'errName';
  if ((phone || '').replace(/\D/g, '').length < 6) errors.phone = 'errPhone';
  if (email?.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) errors.email = 'errEmail';
  return errors;
}

export default function SpecInquiry({ lang, transferredSpec, requestedMedium, onShowToast }) {
  const t = getTranslation(lang);

  const [formData, setFormData] = useState(() => ({ ...emptyForm(t), ...readDraft() }));
  const localizedForm = DEFAULT_CITIES.includes(formData.city) ? { ...formData, city: t.defaultCity } : formData;
  const [moreOpen, setMoreOpen] = useState(() => Boolean(formData.company || formData.email));
  const [attachedFile, setAttachedFile] = useState(null);
  const [isDragOver, setIsDragOver] = useState(false);
  // Render of the 3D visualizer that came with the spec (kept in memory only — too big for the draft)
  const [visualPreview, setVisualPreview] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [errors, setErrors] = useState({}); // field name → translation key; "file" and "send" are not fields
  const successRef = useRef(null);

  const updateForm = (change) => setFormData((prev) => {
    const updated = { ...prev, ...(typeof change === 'function' ? change(prev) : change) };
    saveDraft(updated);
    return updated;
  });
  const setError = (key, message) => setErrors(({ [key]: _old, ...rest }) => (message ? { ...rest, [key]: message } : rest));

  // "Get a price" on a service, on a sample, or in the hero with the brand name typed there
  useEffect(() => {
    if (!requestedMedium?.medium) return undefined;
    const timer = setTimeout(() => {
      const { medium, brand, preview, sample } = requestedMedium;
      setSubmitted(false);
      if (brand) setVisualPreview(preview ? { ...preview, name: 'vector-hub-sign.jpg' } : null);
      if (sample) updateForm((prev) => ({ medium, spec: { ...prev.spec, sample } })); // the sign already set up stays
      else updateForm(brand ? { medium, spec: { brandText: brand } } : { medium });
    }, 0);
    return () => clearTimeout(timer);
  }, [requestedMedium]);

  // A finished spec from the visualizer or the CAD generator
  useEffect(() => {
    if (!transferredSpec) return undefined;
    const timer = setTimeout(() => {
      const { previewImage, ...spec } = transferredSpec;
      setSubmitted(false);
      setVisualPreview(previewImage || null);
      updateForm({ medium: spec.productType || '', spec });
    }, 0);
    return () => clearTimeout(timer);
  }, [transferredSpec]);

  // The confirmation replaces a form the client has scrolled through: bring it into view and announce it
  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    updateForm({ [name]: value });
    if (errors[name]) setError(name, null);
  };

  const processFile = async (picked) => {
    if (!picked) return;
    setError('file', null);
    let file = picked;
    try {
      file = await shrinkPhoto(picked, MAX_FILE_BYTES);
    } catch {
      // unreadable as a picture: the checks below decide
    }
    const extension = file.name.slice(file.name.lastIndexOf('.')).toLowerCase();
    if (!FILE_EXTENSIONS.includes(extension)) {
      setError('file', 'errFileType');
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      setError('file', 'fileTooLarge');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => setAttachedFile({
      name: file.name,
      type: file.type || 'application/octet-stream',
      size: file.size,
      base64: reader.result
    });
    reader.onerror = () => setError('file', 'fileReadError');
    reader.readAsDataURL(file);
  };

  const handleFileUpload = (e) => {
    processFile(e.target.files?.[0]);
    e.target.value = ''; // picking the same file again must fire a change
  };

  const handleFileDrop = (e) => {
    e.preventDefault();
    setIsDragOver(false);
    processFile(e.dataTransfer?.files?.[0]);
  };

  const removeSpec = () => {
    setVisualPreview(null);
    updateForm({ spec: null });
  };

  // What the client wrote comes first, the parameters from the site after it
  const fullNotes = [formData.notes.trim(), formatSpec(lang, formData.spec)].filter(Boolean).join('\n\n');

  const handleSubmit = async (e) => {
    e.preventDefault();
    const found = validateInquiry(localizedForm);
    setErrors(found);
    const firstInvalid = ['name', 'phone', 'email'].find((f) => found[f]);
    if (firstInvalid) {
      const input = document.getElementById(`inquiry-${firstInvalid}`);
      const folded = input?.closest('details');
      if (folded) folded.open = true;
      input?.focus();
      return;
    }
    setIsSubmitting(true);

    try {
      // A near-limit file takes priority over the preview; the notes still describe the sign
      const fileLength = attachedFile ? attachedFile.base64.length : 0;
      const sendPreview = visualPreview && fileLength + visualPreview.dataUrl.length <= MAX_ATTACHMENTS_BASE64_LENGTH;
      const { spec: _spec, ...fields } = localizedForm;
      const result = await sendInquiryNotification({
        ...fields,
        notes: fullNotes,
        fileAttached: attachedFile ? attachedFile.name : null,
        fileName: attachedFile ? attachedFile.name : null,
        fileType: attachedFile ? attachedFile.type : null,
        fileData: attachedFile ? attachedFile.base64 : null,
        previewName: sendPreview ? visualPreview.name : null,
        previewData: sendPreview ? visualPreview.dataUrl : null
      });

      if (result.success) {
        if (result.simulated) onShowToast(t.toastOrderSimulated);
        setFormData(emptyForm(t));
        setMoreOpen(false);
        setAttachedFile(null);
        setVisualPreview(null);
        setSubmitted(true);
        try {
          localStorage.removeItem(DRAFT_KEY);
        } catch {
          // ignore
        }
      } else {
        // Keep the draft intact so the client can resend or switch to WhatsApp without retyping
        setError('send', result.code === 'file_too_large' ? 'fileTooLarge' : 'telegramError');
      }
    } catch (err) {
      console.error('Error submitting inquiry:', err);
      setError('send', 'telegramError');
    } finally {
      setIsSubmitting(false);
    }
  };

  const sampleName = t.samples[formData.spec?.sample]?.name;
  const waMessage = formatWaMessage(lang, { ...localizedForm, notes: fullNotes });
  const waLink = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(waMessage)}`;

  // Messages follow the site's language, unlike the browser's own validation bubbles
  const errorProps = (field) => (errors[field]
    ? { 'aria-invalid': true, 'aria-describedby': `inquiry-${field}-error` }
    : {});
  const errorText = (field, role) => errors[field] && (
    <p className="form-error" id={`inquiry-${field}-error`} role={role}>{t[errors[field]]}</p>
  );
  const textField = (name, label, props) => (
    <div className="form-field">
      <label htmlFor={`inquiry-${name}`}>{label}</label>
      <input
        id={`inquiry-${name}`}
        type="text"
        name={name}
        className="swiss-input"
        value={localizedForm[name]}
        onChange={handleChange}
        {...props}
        {...errorProps(name)}
      />
      {errorText(name)}
    </div>
  );

  return (
    <section className="section-block" id="inquiry">
      <div className="container inquiry-grid">
        <div className="inquiry-main">
          <h2 className="section-title">{t.inquiryTitle}</h2>
          <p className="inquiry-sub">{t.inquirySub}</p>

          {submitted ? (
            <div className="inquiry-success" role="status" ref={successRef} tabIndex={-1}>
              <CheckCircle2 size={32} aria-hidden="true" />
              <h3>{t.inquirySuccessTitle}</h3>
              <p>{t.inquirySuccessDesc}</p>
              <button type="button" className="form-text-btn" onClick={() => setSubmitted(false)}>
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

              {formData.spec && (
                <div className="inquiry-sign">
                  {visualPreview && <img src={visualPreview.dataUrl} alt="" />}
                  <div className="inquiry-sign-info">
                    <p className="inquiry-sign-label">{t.formSign}</p>
                    <p className="inquiry-sign-name">{formData.spec.title || formData.spec.brandText || sampleName}</p>
                    {formData.spec.brandText && sampleName && <p>{t.sampleLabel}: {sampleName}</p>}
                  </div>
                  <button type="button" className="form-icon-btn" onClick={removeSpec} aria-label={t.formSignRemove} title={t.formSignRemove}>
                    <X size={18} />
                  </button>
                  {formData.spec.dimensions && (
                    <details>
                      <summary>
                        <span>{t.formSignDetails}</span>
                        <ChevronDown size={16} aria-hidden="true" />
                      </summary>
                      <pre>{formatSpec(lang, formData.spec)}</pre>
                    </details>
                  )}
                </div>
              )}

              <div className="form-field">
                <label htmlFor="inquiry-medium">{t.formMedium}</label>
                <select id="inquiry-medium" name="medium" className="swiss-input" value={formData.medium} onChange={handleChange}>
                  <option value="">{t.optionUnsure}</option>
                  {MEDIUMS.map((m) => <option key={m} value={m}>{mediumLabel(lang, m)}</option>)}
                </select>
              </div>

              <div className="form-pair">
                {textField('name', t.formName, { required: true, autoComplete: 'name' })}
                {textField('phone', t.formPhone, { required: true, type: 'tel', autoComplete: 'tel', placeholder: '+995 599 00 00 00' })}
              </div>

              <div className="form-field">
                <label htmlFor="inquiry-notes">{t.formNotes} <span className="form-optional">({t.optionalTag})</span></label>
                <textarea
                  id="inquiry-notes"
                  name="notes"
                  rows="3"
                  className="swiss-input"
                  placeholder={t.placeholderNotes}
                  value={formData.notes}
                  onChange={handleChange}
                ></textarea>
              </div>

              <div className="form-field">
                {attachedFile ? (
                  <div className="form-file-attached">
                    <Paperclip size={18} aria-hidden="true" />
                    <span>{attachedFile.name}</span>
                    <button type="button" className="form-icon-btn" onClick={() => setAttachedFile(null)} aria-label={t.removeFileBtn} title={t.removeFileBtn}>
                      <X size={18} />
                    </button>
                  </div>
                ) : (
                  <label
                    className={`form-file ${isDragOver ? 'drag-over' : ''}`}
                    onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                    onDragLeave={() => setIsDragOver(false)}
                    onDrop={handleFileDrop}
                  >
                    <input type="file" accept={[...FILE_EXTENSIONS, 'image/jpeg', 'image/png'].join(',')} onChange={handleFileUpload} />
                    <Paperclip size={18} aria-hidden="true" />
                    <span>
                      <span className="form-file-title">{t.formFile}</span>
                      <span className="form-file-hint">{t.formFileHint}</span>
                    </span>
                  </label>
                )}
                {errorText('file', 'alert')}
              </div>

              <details className="form-more" open={moreOpen} onToggle={(e) => setMoreOpen(e.currentTarget.open)}>
                <summary>
                  <span>{t.formMore}</span>
                  <ChevronDown size={16} aria-hidden="true" />
                </summary>
                <div className="form-more-fields">
                  <div className="form-pair">
                    {textField('company', t.formCompany, { autoComplete: 'organization' })}
                    {textField('email', t.formEmail, { type: 'email', autoComplete: 'email' })}
                  </div>
                  {textField('city', t.formCity)}
                </div>
              </details>

              {errorText('send', 'alert')}

              <div className="form-actions">
                <button type="submit" className="form-submit" disabled={isSubmitting}>
                  {isSubmitting ? t.submittingBtn : t.submitBtn}
                </button>
                <a className="form-text-btn" href={waLink} target="_blank" rel="noopener noreferrer">
                  <MessageSquare size={18} aria-hidden="true" />
                  <span>{t.whatsappBtn}</span>
                </a>
              </div>
            </form>
          )}
        </div>

        <aside className="desk">
          <h3 className="desk-title">{t.deskTitle}</h3>
          <ul>
            <li><Phone size={18} aria-hidden="true" /><a href={`tel:${PHONE_TEL}`}>{PHONE_DISPLAY}</a></li>
            <li><MessageSquare size={18} aria-hidden="true" /><a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">WhatsApp</a></li>
            <li><Mail size={18} aria-hidden="true" /><a href={`mailto:${EMAIL}`}>{EMAIL}</a></li>
            <li><Clock size={18} aria-hidden="true" /><span>{t.hoursVal}</span></li>
            <li>
              <MapPin size={18} aria-hidden="true" />
              <span>
                {t.addressVal}
                <a href={MAPS_URL} target="_blank" rel="noopener noreferrer" className="desk-map">
                  <span>{t.openInMaps}</span>
                  <ExternalLink size={14} aria-hidden="true" />
                </a>
              </span>
            </li>
          </ul>
        </aside>
      </div>
    </section>
  );
}
