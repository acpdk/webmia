import { labels } from "./labels.ts";
import { absolute, isExample, shareImage, site } from "./site.ts";

const { business } = site;
const { title, description, language, owner } = site.site;
const ownerId = absolute("/#owner");

// What search engines are told about the business: only what site.yaml confirms and the pages show.
const about = {
  "@type": business?.type ?? "Organization",
  "@id": ownerId,
  name: title,
  legalName: owner.name,
  description: isExample ? labels.example : description,
  url: absolute("/"),
  email: owner.email,
  telephone: owner.phone,
  logo: absolute("/favicon.svg"),
  image: shareImage && absolute(shareImage),
  address: business?.address && {
    "@type": "PostalAddress",
    streetAddress: business.address.street,
    addressLocality: business.address.locality,
    addressRegion: business.address.region,
    postalCode: business.address.postal_code,
    addressCountry: business.address.country,
  },
  areaServed: business?.serves,
  openingHoursSpecification: business?.hours?.map(({ days, opens, closes }) => ({
    "@type": "OpeningHoursSpecification",
    dayOfWeek: days,
    opens,
    closes,
  })),
  sameAs: business?.profiles,
};

const webSite = {
  "@type": "WebSite",
  "@id": absolute("/#site"),
  name: title,
  url: absolute("/"),
  inLanguage: language,
  publisher: { "@id": ownerId },
};

// "<" is escaped so that no text can close the script element.
export const searchData = JSON.stringify({
  "@context": "https://schema.org",
  "@graph": [webSite, about],
}).replaceAll("<", "\\u003c");
