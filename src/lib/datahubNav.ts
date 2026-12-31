export type DatahubNavItem = {
  title: string;
  href: string;
};

export const DATAHUB_NAV_ITEMS: DatahubNavItem[] = [
  { title: 'Ad Experience Report', href: '/projects/datahub/ad_experience_report/' },
  { title: 'Abusive Experience Report', href: '/projects/datahub/abusive_experience_report/' },
  { title: 'Safe Browsing', href: '/projects/datahub/safe_browsing/' },
  { title: 'Google Consent Registries', href: '/projects/datahub/google_consent_registries/' },
  { title: 'Google RTB Dictionaries', href: '/projects/datahub/google_rtb_dictionaries/' },
  { title: 'Google Service Status', href: '/projects/datahub/google_status/' },
  { title: 'Google IP Ranges', href: '/projects/datahub/google_ip_ranges/' },
  { title: 'Chrome Web Security', href: '/projects/datahub/chrome_security/' },
  { title: 'Chrome Platform', href: '/projects/datahub/chrome_platform/' },
  { title: 'GCP Region Carbon Data', href: '/projects/datahub/gcp_region_carbon/' },
];
