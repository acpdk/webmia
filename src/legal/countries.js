// Every source here was read between 2026-12-22 and 2026-12-23.
const guide = (code) => `https://dlapiperdataprotection.com/guide.pdf?c=${code}`;

// The members of the European Data Protection Board.
const EEA_SOURCE = "https://www.edpb.europa.eu/about-edpb/our-members_en";

/** Members of the European Economic Area: one law, and an authority in each. */
const EEA = {
  AT: { names: ["Österreichische Datenschutzbehörde", "DSB"], site: "dsb.gv.at" },
  BE: {
    names: ["Autorité de protection des données", "Gegevensbeschermingsautoriteit"],
    site: "autoriteprotectiondonnees.be",
  },
  BG: { names: ["Commission for Personal Data Protection", "КЗЛД"], site: "cpdp.bg" },
  CY: {
    names: ["Commissioner for Personal Data Protection", "Επίτροπος Προστασίας Δεδομένων"],
    site: "dataprotection.gov.cy",
  },
  CZ: { names: ["Úřad pro ochranu osobních údajů", "ÚOOÚ"], site: "uoou.gov.cz" },
  DE: {
    names: ["Bundesbeauftragte für den Datenschutz und die Informationsfreiheit", "BfDI"],
    site: "bfdi.bund.de",
  },
  DK: { names: ["Datatilsynet"], site: "datatilsynet.dk" },
  EE: { names: ["Andmekaitse Inspektsioon"], site: "aki.ee" },
  ES: { names: ["Agencia Española de Protección de Datos", "AEPD"], site: "aepd.es" },
  FI: { names: ["Tietosuojavaltuutetun toimisto", "Data Protection Ombudsman"], site: "tietosuoja.fi" },
  FR: { names: ["Commission nationale de l'informatique et des libertés", "CNIL"], site: "cnil.fr" },
  GR: { names: ["Hellenic Data Protection Authority", "Αρχή Προστασίας Δεδομένων"], site: "dpa.gr" },
  HR: { names: ["Agencija za zaštitu osobnih podataka", "AZOP"], site: "azop.hr" },
  HU: { names: ["Nemzeti Adatvédelmi és Információszabadság Hatóság", "NAIH"], site: "naih.hu" },
  IE: { names: ["Data Protection Commission"], site: "dataprotection.ie" },
  IS: { names: ["Persónuvernd"], site: "personuvernd.is" },
  IT: { names: ["Garante per la protezione dei dati personali"], site: "garanteprivacy.it" },
  LI: { names: ["Datenschutzstelle"], site: "datenschutzstelle.li" },
  LT: { names: ["Valstybinė duomenų apsaugos inspekcija", "VDAI"], site: "vdai.lrv.lt" },
  LU: { names: ["Commission nationale pour la protection des données", "CNPD"], site: "cnpd.lu" },
  LV: { names: ["Datu valsts inspekcija"], site: "dvi.gov.lv" },
  MT: { names: ["Information and Data Protection Commissioner", "IDPC"], site: "idpc.org.mt" },
  NL: { names: ["Autoriteit Persoonsgegevens"], site: "autoriteitpersoonsgegevens.nl" },
  NO: { names: ["Datatilsynet"], site: "datatilsynet.no" },
  PL: { names: ["Urząd Ochrony Danych Osobowych", "UODO"], site: "uodo.gov.pl" },
  PT: { names: ["Comissão Nacional de Proteção de Dados", "CNPD"], site: "cnpd.pt" },
  RO: {
    names: ["Autoritatea Națională de Supraveghere a Prelucrării Datelor cu Caracter Personal", "ANSPDCP"],
    site: "dataprotection.ro",
  },
  SE: { names: ["Integritetsskyddsmyndigheten", "IMY"], site: "imy.se" },
  SI: { names: ["Informacijski pooblaščenec"], site: "ip-rs.si" },
  SK: { names: ["Úrad na ochranu osobných údajov Slovenskej republiky"], site: "dataprotection.gov.sk" },
};

const IDENTIFY_EUROPE =
  "On the legal notice: name, address, email, trade register and its number, VAT number, and for a regulated profession its body, title and rules";

/**
 * What the general privacy law of each country asks of a small static site. Only what its source says:
 * a deadline that is missing here was not found, which does not mean that there is none.
 */
const OTHERS = {
  AE: {
    law: "Federal Decree-Law 45 of 2021",
    names: ["UAE Data Office"],
    answer: "1 month",
    notes: ["The authority was not working yet when this was read"],
  },
  AR: {
    law: "Law 25.326",
    names: ["Agencia de Acceso a la Información Pública", "AAIP"],
    notes: ["Databases are registered with the authority"],
  },
  AU: {
    law: "Privacy Act 1988",
    names: ["Office of the Australian Information Commissioner", "OAIC"],
    answer: "30 days",
    notes: ["Most businesses with a turnover under 3 million AUD are exempt"],
    also: [
      "https://www.oaic.gov.au/privacy/your-privacy-rights/your-personal-information/access-your-personal-information",
    ],
  },
  BR: {
    law: "Lei 13.709/2018 (LGPD)",
    names: ["Autoridade Nacional de Proteção de Dados", "ANPD"],
    answer: "15 days",
    notes: [
      "The person in charge of data must answer in Portuguese",
      "Selling to consumers online: company name, CNPJ and address in a prominent place (Decreto 7.962/2013)",
    ],
    also: [
      "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm",
      "https://planalto.gov.br/ccivil_03/_Ato2011-2014/2013/Decreto/D7962.htm",
    ],
  },
  CA: {
    law: "PIPEDA, and Quebec's private sector act",
    names: [
      "Office of the Privacy Commissioner of Canada",
      "Commissariat à la protection de la vie privée",
      "Commission d'accès à l'information",
    ],
    answer: "30 days",
    notes: [
      "Publish the title and contact of the person in charge of privacy",
      "Say if data leaves the country, or Quebec",
      "A business that sells in Quebec needs its site in French, at least as good as the other version",
    ],
    also: ["https://educaloi.qc.ca/en/understanding-the-law/language-legislation-does-your-website-comply"],
  },
  CH: {
    law: "Federal Act on Data Protection (2020)",
    names: [
      "Eidgenössischer Datenschutz- und Öffentlichkeitsbeauftragter",
      "EDÖB",
      "FDPIC",
      "PFPDT",
      "IFPDT",
    ],
    site: "edoeb.admin.ch",
    notes: ["Name the countries that receive data"],
  },
  CL: {
    law: "Ley 19.628, as changed by Ley 21.719 from 1 December 2026",
    names: ["Agencia de Protección de Datos Personales"],
  },
  CN: {
    law: "Personal Information Protection Law (2021)",
    names: ["Cyberspace Administration of China", "国家互联网信息办公室", "国家网信办"],
    notes: [
      "A site on a server in the mainland needs an ICP filing, and shows its number on the home page",
      "An operator abroad needs a representative there",
    ],
    also: ["https://developers.cloudflare.com/china-network/concepts/icp/"],
  },
  CO: {
    law: "Ley 1581 de 2012",
    names: ["Superintendencia de Industria y Comercio", "SIC"],
    notes: ["A privacy policy is compulsory", "Large companies register their databases"],
  },
  CR: {
    law: "Ley 8968",
    names: ["Prodhab", "PRODHAB", "Agencia de Protección de Datos de los Habitantes"],
  },
  EC: {
    law: "Ley Orgánica de Protección de Datos Personales (2021)",
    names: ["Superintendencia de Protección de Datos Personales"],
  },
  EG: {
    law: "Law 151 of 2020",
    names: ["Personal Data Protection Centre", "مركز حماية البيانات الشخصية"],
    notes: ["Handling personal data needs a licence or permit"],
  },
  GB: {
    law: "UK GDPR and Data Protection Act 2018",
    names: ["Information Commissioner", "ICO"],
    site: "ico.org.uk",
    answer: "1 month",
    notes: ["An annual fee to the authority, unless exempt", IDENTIFY_EUROPE],
    also: ["https://www.legislation.gov.uk/uksi/2002/2013/regulation/6/made"],
  },
  HK: {
    law: "Personal Data (Privacy) Ordinance, Cap. 486",
    names: ["Privacy Commissioner for Personal Data", "PCPD", "個人資料私隱專員"],
    site: "pcpd.org.hk",
  },
  ID: {
    law: "Law 27 of 2022",
    names: ["Komdigi", "KOMDIGI", "Kementerian Komunikasi dan Digital"],
    notes: ["Operators of electronic systems register with the ministry"],
  },
  IL: {
    law: "Protection of Privacy Law 5741-1981",
    names: ["Privacy Protection Authority", "Israel Privacy Authority", "הרשות להגנת הפרטיות"],
  },
  IN: {
    law: "Information Technology Act 2000 until May 2027, then the Digital Personal Data Protection Act 2023",
    names: ["Data Protection Board of India"],
    notes: ["Under the new act, notices can be asked for in English or 22 other languages"],
  },
  JP: {
    law: "Act on the Protection of Personal Information",
    names: ["Personal Information Protection Commission", "個人情報保護委員会"],
    site: "ppc.go.jp",
    notes: [
      "Selling online: seller, person in charge, address, telephone, full price, payment, delivery and returns (特定商取引法に基づく表記)",
    ],
    also: ["https://stripe.com/resources/more/specified-commercial-transactions-act-japan"],
  },
  KE: {
    law: "Data Protection Act 2019",
    names: ["Office of the Data Protection Commissioner", "ODPC"],
    notes: ["Registration, unless the business is small"],
  },
  KR: {
    law: "Personal Information Protection Act",
    names: ["Personal Information Protection Commission", "개인정보보호위원회"],
    notes: ["Name the chief privacy officer"],
  },
  MA: {
    law: "Loi 09-08",
    names: ["Commission Nationale de contrôle de la protection des Données à caractère Personnel", "CNDP"],
    notes: ["Handling data is declared to the authority beforehand"],
  },
  MX: {
    law: "Ley Federal de Protección de Datos Personales en Posesión de los Particulares (2025)",
    names: ["Secretaría Anticorrupción y Buen Gobierno"],
    notes: [
      "The page is an «aviso de privacidad»: identity and address, data, main and secondary purposes, how to refuse the secondary ones, how to withdraw consent, ARCO rights, transfers and changes",
      "Name the person or department in charge",
    ],
  },
  MY: {
    law: "Personal Data Protection Act 2010",
    names: ["Personal Data Protection Commissioner", "Pesuruhjaya Perlindungan Data Peribadi", "JPDP"],
    notes: ["Publish the contact of the data protection officer, if there is one"],
  },
  NG: {
    law: "Nigeria Data Protection Act 2023",
    names: ["Nigeria Data Protection Commission", "NDPC"],
    notes: ["The policy must be simple and easy to see"],
  },
  NZ: {
    law: "Privacy Act 2020",
    names: ["Privacy Commissioner"],
    site: "privacy.org.nz",
    answer: "20 working days",
    also: ["https://www.privacy.org.nz/your-rights/ask-for-your-information/"],
  },
  PA: {
    law: "Ley 81 de 2019",
    names: ["ANTAI", "Autoridad Nacional de Transparencia y Acceso a la Información"],
  },
  PE: {
    law: "Ley 29733, with its 2025 regulation",
    names: ["Autoridad Nacional de Protección de Datos Personales"],
    notes: ["Databases are registered with the authority"],
  },
  PH: {
    law: "Data Privacy Act of 2012",
    names: ["National Privacy Commission"],
    notes: ["Who is registered shows the seal of the authority on the site"],
  },
  SA: {
    law: "Personal Data Protection Law (2023)",
    names: ["SDAIA", "سدايا", "الهيئة السعودية للبيانات والذكاء الاصطناعي"],
    notes: ["Most of those responsible register with the authority"],
  },
  SG: {
    law: "Personal Data Protection Act 2012",
    names: ["Personal Data Protection Commission", "PDPC"],
    site: "pdpc.gov.sg",
    notes: ["Publish a business contact of the data protection officer, who is compulsory"],
  },
  TH: {
    law: "Personal Data Protection Act",
    names: ["Personal Data Protection Committee", "คณะกรรมการคุ้มครองข้อมูลส่วนบุคคล"],
  },
  TR: {
    law: "Law 6698 (KVKK)",
    names: ["Kişisel Verileri Koruma Kurumu", "KVKK"],
    site: "kvkk.gov.tr",
    notes: ["Registration in VERBİS before handling data, unless exempt"],
  },
  TW: {
    law: "Personal Data Protection Act",
    names: ["Personal Data Protection Commission", "個人資料保護委員會"],
    notes: ["The authority was not working yet when this was read"],
  },
  UA: {
    law: "Law 2297-VI",
    names: ["Commissioner for Human Rights", "Уповноважений Верховної Ради України з прав людини"],
    answer: "30 days",
  },
  US: {
    law: "Laws of more than twenty states, and federal rules for children",
    names: [],
    answer: "45 days",
    notes: [
      "California's law starts at 25 million dollars a year or the data of 100,000 people; other states set other limits",
      "Post the policy where it is easy to see, with its date and how changes are told",
      "Say what is done with the browser's «do not track» signals",
      "Say that data is neither sold nor shared, if it is so",
      "No data from children under 13 without their parents' permission",
    ],
    also: ["https://oag.ca.gov/privacy/ccpa"],
  },
  UY: {
    law: "Ley 18.331",
    names: ["URCDP", "Unidad Reguladora y de Control de Datos Personales"],
    notes: ["Databases are registered with the authority"],
  },
  VN: {
    law: "Law 91/2025/QH15",
    names: ["Ministry of Public Security", "Bộ Công an"],
  },
  ZA: {
    law: "Protection of Personal Information Act 4 of 2013",
    names: ["Information Regulator"],
    notes: ["Register the information officer with the authority"],
  },
};

export const isInEea = (code) => Object.hasOwn(EEA, code);

/** What is known of a country, or undefined when nobody has looked it up yet. */
export function countryRules(code) {
  if (isInEea(code)) {
    return {
      law: "General Data Protection Regulation (EU) 2016/679",
      answer: "1 month",
      notes: [IDENTIFY_EUROPE],
      sources: [EEA_SOURCE],
      ...EEA[code],
    };
  }
  if (!Object.hasOwn(OTHERS, code)) return undefined;
  const { also = [], ...rules } = OTHERS[code];
  return { notes: [], sources: [guide(code), ...also], ...rules };
}
