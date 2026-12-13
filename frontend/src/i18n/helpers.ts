import type { TFunction } from 'i18next';
import i18n from './index';

/**
 * Picks the right word form for a number, e.g. 1 перегляд / 3 перегляди / 5 переглядів.
 * `key` points at an object with one/few/many/other forms in the translation files.
 * Our Ukrainian code is "ua", but the standard locale code is "uk".
 */
export function plural(t: TFunction, key: string, count: number): string {
  const locale = i18n.language === 'ua' ? 'uk' : i18n.language;
  const form = new Intl.PluralRules(locale).select(count);
  return t(`${key}.${form}`, { defaultValue: t(`${key}.other`) });
}

// The backend answers in English; map its messages to translation keys.
const SERVER_ERRORS: Record<string, string> = {
  'Something went wrong. Please try again.': 'errors.generic',
  'Service temporarily unavailable': 'errors.unavailable',
  'Not authenticated': 'errors.sessionExpired',
  'Invalid or expired token': 'errors.sessionExpired',
  'User not found': 'errors.sessionExpired',
  'Email, username and password are required': 'errors.fillAll',
  'Email and password are required': 'errors.fillAll',
  'Please enter a valid email': 'errors.invalidEmail',
  'Username must be 3–30 characters: letters, numbers, _ or .': 'errors.invalidUsername',
  'Password must be at least 8 characters': 'auth.passwordTooShort',
  'Email already in use': 'errors.emailInUse',
  'Username already taken': 'errors.usernameTaken',
  'Invalid email or password': 'errors.invalidLogin',
  'This title is already in your collection': 'errors.alreadyInCollection',
  'Rating must be between 1 and 10': 'modal.ratingError',
  'Entry not found': 'errors.entryNotFound',
  'Review is too long (max 5000 characters)': 'errors.reviewTooLong',
};

/** Turns an axios error into a message in the current language. */
export function apiErrorMessage(err: unknown, t: TFunction): string {
  const e = err as { response?: { data?: { error?: string } } };
  if (!e?.response) return t('errors.network'); // no answer: offline or server asleep
  const message = e.response.data?.error;
  if (message && SERVER_ERRORS[message]) return t(SERVER_ERRORS[message]);
  return t('errors.generic');
}
