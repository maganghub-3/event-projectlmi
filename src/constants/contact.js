const EO_WA_MESSAGE = encodeURIComponent(
  "Halo Admin LMI Event, saya ingin berkonsultasi untuk membuat event sebagai penyelenggara."
);
const EO_EMAIL_SUBJECT = encodeURIComponent(
  "Pengajuan Pembuatan Event (Penyelenggara)"
);

export const CONTACT = {
  whatsappDisplay: "0812-3456-7890",
  whatsappLink: "https://wa.me/6281234567890",
  eoWhatsappLink: `https://wa.me/6281234567890?text=${EO_WA_MESSAGE}`,
  eoEmail: "halo@lmi.id",
  eoEmailLink: `mailto:halo@lmi.id?subject=${EO_EMAIL_SUBJECT}`,
  serviceHours: "08.00 - 23.00 WIB",
};

export default CONTACT;
