import { z } from 'zod';
import { LIMITS } from '../limits.js';

const TYPE_A_CITY = 'Type a city, like "Austin, TX, US"';

/** Letters in any language, spaces, and the punctuation real place names use: "St. John's, NL, CA". */
const CITY_PATTERN = /^[\p{L}\p{M} .,'’-]+$/u;

/** PUT /api/weather/location. Extra spaces are squeezed out before the checks. */
export const citySchema = z.object({
  city: z
    .string(TYPE_A_CITY)
    .transform((text) => text.trim().replace(/\s+/g, ' '))
    .pipe(
      z
        .string()
        .min(1, TYPE_A_CITY)
        .max(LIMITS.cityMax, `City must be ${LIMITS.cityMax} characters or fewer`)
        .regex(CITY_PATTERN, 'City can only contain letters, spaces, commas, periods, hyphens and apostrophes'),
    ),
});
export type CityInput = z.input<typeof citySchema>;
