import React, { useEffect, useState } from 'react';
import { Phone, MessageSquare } from 'lucide-react';
import { getTranslation } from '../i18n/translations';
import { PHONE_TEL, WHATSAPP_NUMBER } from '../config/contact';

/** Call, write or ask for a price from anywhere on the page. Steps aside at the form, which has all three */
export default function MobileDock({ lang }) {
  const t = getTranslation(lang);
  const [atForm, setAtForm] = useState(false);

  useEffect(() => {
    if (!('IntersectionObserver' in window)) return undefined;
    const inView = new Set();
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => (e.isIntersecting ? inView.add(e.target) : inView.delete(e.target)));
      setAtForm(inView.size > 0);
    }, { rootMargin: '0px 0px -120px 0px' });
    [document.getElementById('inquiry'), document.querySelector('.swiss-footer')].forEach((el) => el && io.observe(el));
    return () => io.disconnect();
  }, []);

  return (
    <aside aria-label={t.footerDeskTitle} className={`mobile-dock-wrapper ${atForm ? 'is-away' : ''}`} inert={atForm}>
      <a href={`tel:${PHONE_TEL}`}>
        <Phone size={18} aria-hidden="true" />
        {t.dockCall}
      </a>
      <a href={`https://wa.me/${WHATSAPP_NUMBER}`} target="_blank" rel="noreferrer">
        <MessageSquare size={18} aria-hidden="true" />
        {t.dockWhatsApp}
      </a>
      <a href="#inquiry" className="dock-price">{t.inquireBtn}</a>
    </aside>
  );
}
