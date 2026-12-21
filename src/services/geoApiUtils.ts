import { geoApiClient } from './leaderAuthUtils';

export interface ImageResult {
  url: string;
  coord: {
    lat: number;
    lon: number;
  };
  contributor?: string | null;
}

export interface CountryInfo {
  country: string;
  countryCode: string;
  displayName: string;
}

export type PrefetchedRound = {
  image: ImageResult;
  countryInfo: CountryInfo | null;
};

interface ApiResponse {
  imageUrl: string;
  coordinates: {
    lat: number;
    lon: number;
  };
  countryName: string;
  countryCode?: string;
  contributor?: string | null;
}

async function getImageWithCountry(): Promise<PrefetchedRound | null> {
  try {
    const data = (await geoApiClient.getImage()) as ApiResponse;
    if (!data || !data.imageUrl || !data.coordinates) {
      throw new Error('Invalid API response');
    }

    const image: ImageResult = {
      url: data.imageUrl,
      coord: {
        lat: data.coordinates.lat,
        lon: data.coordinates.lon,
      },
      contributor: data.contributor,
    };

    const normalizedCountryName = data.countryName
      ? normalizeCountry(data.countryName)
      : '';
    const normalizedCountryCode = data.countryCode
      ? data.countryCode.trim().toUpperCase()
      : '';
    const displayName =
      (data.countryName && data.countryName.trim()) ||
      normalizedCountryCode ||
      'Unknown';

    const hasCountry = Boolean(normalizedCountryName || normalizedCountryCode);

    const countryInfo: CountryInfo | null = hasCountry
      ? {
          country: normalizedCountryName || normalizedCountryCode.toLowerCase(),
          countryCode: normalizedCountryCode,
          displayName,
        }
      : null;

    return {
      image,
      countryInfo,
    };
  } catch (error) {
    console.error('Error fetching image with country:', error);
    return null;
  }
}

function normalizeCountry(text: string): string {
  const normalized = (text || '')
    .trim()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();
  return normalized
    .replace(/[^a-z\s]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchGuess(
  guess: string,
  country: string | null,
  code: string | null,
): boolean {
  if (!guess) return false;
  if (code && (guess === code || guess === code.toLowerCase())) return true;
  if (!country) return false;
  const aliases = countryAliases(country, code);
  return aliases.some((alias: string) => guess === alias);
}

function countryAliases(country: string | null, code: string | null): string[] {
  const base = new Set<string>();
  const c = (country || '').toLowerCase();
  const cc = (code || '').toLowerCase();

  if (c) base.add(c);
  if (cc) base.add(cc);

  // Common country aliases
  if (c.includes('united states')) {
    base.add('usa');
    base.add('us');
    base.add('united states of america');
    base.add('america');
  }
  if (c.includes('united kingdom')) {
    base.add('uk');
    base.add('great britain');
    base.add('britain');
    base.add('england');
  }
  if (c.includes('russia')) {
    base.add('russian federation');
  }
  if (c.includes('south korea')) {
    base.add('korea');
    base.add('republic of korea');
  }
  if (c.includes('north korea')) {
    base.add('dprk');
    base.add('democratic peoples republic of korea');
  }
  if (c.includes('united arab emirates') || c === 'uae') {
    base.add('united arab emirates');
    base.add('uae');
  }
  if (c.includes('czechia')) {
    base.add('czech republic');
  }
  if (c.includes('eswatini')) {
    base.add('swaziland');
  }
  if (c.includes('east timor')) {
    base.add('timor leste');
  }
  if (
    c.includes('ivory coast') ||
    c.includes("côte d'ivoire") ||
    c.includes('cote divoire')
  ) {
    base.add('cote divoire');
    base.add("cote d'ivoire");
    base.add('ivory coast');
  }

  return Array.from(base);
}

export { getImageWithCountry, normalizeCountry, matchGuess, countryAliases };
