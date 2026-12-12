export const SITE = 'https://maxostapenko.com';
export const PERSON_ID = `${SITE}/#person`;
export const WEBSITE_ID = `${SITE}/#website`;

const CONTEXT = 'https://schema.org';

export function personSchema() {
  return {
    '@context': CONTEXT,
    '@type': 'Person',
    '@id': PERSON_ID,
    name: 'Max Ostapenko',
    url: `${SITE}/about/`,
    image: `${SITE}/static/images/profile.jpg`,
    jobTitle: 'Data Product Leader',
    sameAs: [
      'https://www.linkedin.com/in/max-ostapenko/',
      'https://github.com/max-ostapenko',
      'https://x.com/themax_o/',
    ],
    knowsAbout: [
      'BigQuery',
      'Data Products',
      'AdTech',
      'AI Agents',
      'Data Engineering',
    ],
  };
}

export function websiteSchema() {
  return {
    '@context': CONTEXT,
    '@type': 'WebSite',
    '@id': WEBSITE_ID,
    name: 'Max Ostapenko',
    url: `${SITE}/`,
    publisher: { '@id': PERSON_ID },
  };
}

export function profilePageSchema(url: string) {
  return {
    '@context': CONTEXT,
    '@type': 'ProfilePage',
    url,
    mainEntity: { '@id': PERSON_ID },
  };
}

export function contactPageSchema(url: string) {
  return {
    '@context': CONTEXT,
    '@type': 'ContactPage',
    url,
    mainEntity: { '@id': PERSON_ID },
  };
}

export function collectionPageSchema({
  name,
  description,
  url,
}: {
  name: string;
  description: string;
  url: string;
}) {
  return {
    '@context': CONTEXT,
    '@type': 'CollectionPage',
    name,
    description,
    url,
    isPartOf: { '@id': WEBSITE_ID },
  };
}

export function blogPostingSchema({
  title,
  description,
  url,
  datePublished,
  image,
  keywords,
}: {
  title: string;
  description?: string;
  url: string;
  datePublished?: string;
  image?: string;
  keywords?: string[];
}) {
  return {
    '@context': CONTEXT,
    '@type': 'BlogPosting',
    headline: title,
    ...(description ? { description } : {}),
    url,
    ...(datePublished ? { datePublished } : {}),
    ...(image ? { image } : {}),
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    author: { '@id': PERSON_ID },
    publisher: { '@id': PERSON_ID },
    mainEntityOfPage: url,
  };
}

export function datasetSchema({
  name,
  description,
  url,
  accessUrl,
  keywords,
}: {
  name: string;
  description?: string;
  url: string;
  accessUrl?: string;
  keywords?: string[];
}) {
  return {
    '@context': CONTEXT,
    '@type': 'Dataset',
    name,
    ...(description ? { description } : {}),
    url,
    creator: { '@id': PERSON_ID },
    isAccessibleForFree: true,
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
    ...(accessUrl
      ? {
          distribution: [
            {
              '@type': 'DataDownload',
              encodingFormat: 'BigQuery',
              contentUrl: accessUrl,
            },
          ],
        }
      : {}),
  };
}

export function softwareApplicationSchema({
  name,
  description,
  url,
}: {
  name: string;
  description?: string;
  url: string;
}) {
  return {
    '@context': CONTEXT,
    '@type': 'SoftwareApplication',
    name,
    ...(description ? { description } : {}),
    url,
    applicationCategory: 'DeveloperApplication',
    operatingSystem: 'Web',
    author: { '@id': PERSON_ID },
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'USD',
    },
  };
}

export function techArticleSchema({
  headline,
  description,
  url,
  keywords,
}: {
  headline: string;
  description?: string;
  url: string;
  keywords?: string[];
}) {
  return {
    '@context': CONTEXT,
    '@type': 'TechArticle',
    headline,
    ...(description ? { description } : {}),
    url,
    author: { '@id': PERSON_ID },
    publisher: { '@id': PERSON_ID },
    ...(keywords && keywords.length > 0 ? { keywords } : {}),
  };
}

export function breadcrumbSchema(items: { name: string; url: string }[]) {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: item.url,
    })),
  };
}
